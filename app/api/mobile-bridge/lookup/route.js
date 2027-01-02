import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const userIdsParam = searchParams.get('userIds') || '';
    if (userIdsParam) {
      const ids = userIdsParam
        .split(',')
        .map((x) => parseInt(x.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0);
      if (ids.length === 0) return NextResponse.json({ users: {} });
      const [uRows] = await pool.query(
        `SELECT user_id, user_name, mobile FROM user_master WHERE user_id IN (${ids.map(() => '?').join(',')})`,
        ids
      );
      const users = {};
      for (const r of uRows) {
        const digits = String(r.mobile || '').replace(/\D/g, '');
        const cleanMob = digits.length >= 10 ? digits.slice(-10) : '';
        users[String(r.user_id)] = { name: r.user_name || '', mobile: cleanMob };
      }
      return NextResponse.json({ users });
    }

    const rawNumber = searchParams.get('number') || '';
    const clean = rawNumber.replace(/\D/g, '').slice(-10);
    if (clean.length < 7) {
      return NextResponse.json({ found: false });
    }

    const [enquiries] = await pool.query(
      'SELECT enquiry_id, name, contact_person, mobile_number FROM enquiries WHERE mobile_number LIKE ? ORDER BY enquiry_id DESC LIMIT 1',
      [`%${clean}%`]
    );
    if (enquiries.length > 0) {
      const e = enquiries[0];
      const label = [e.name, e.contact_person].filter(Boolean).join(' • ');
      return NextResponse.json({
        found: true,
        sourceType: 'LEAD',
        sourceId: e.enquiry_id,
        callerName: label || 'Enquiry Lead',
      });
    }

    const [contacts] = await pool.query(
      'SELECT id, title, phone FROM ai_contacts WHERE phone LIKE ? ORDER BY id DESC LIMIT 1',
      [`%${clean}%`]
    );
    if (contacts.length > 0) {
      return NextResponse.json({
        found: true,
        sourceType: 'CONTACT',
        sourceId: contacts[0].id,
        callerName: contacts[0].title || 'Contact',
      });
    }

    return NextResponse.json({ found: false });
  } catch (error) {
    console.error('Caller lookup error:', error);
    return NextResponse.json({ found: false });
  }
}

