import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');

export async function POST(req) {
  try {
    const data = await req.json();
    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ error: 'Invalid data format' }, { status: 400 });
    }

    // Get user info from token
    const token = req.cookies.get('token')?.value;
    let userId = null;
    let userRole = '';
    if (token) {
      try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        userId = payload.userId;
        userRole = payload.role || '';
      } catch (e) {
        console.error('Token verification failed in bulk POST:', e);
      }
    }

    const connection = await pool.getConnection();
    try {
      if (userId) {
        const [uRows] = await connection.query(
          'SELECT role FROM user_master WHERE user_id = ? LIMIT 1',
          [userId]
        );
        if (uRows?.[0]?.role) {
          userRole = uRows[0].role;
        }
      }

      const normRole = String(userRole || '').toLowerCase().trim().replace(/\s+/g, '_');
      const isPrivileged = ['admin', 'super_admin', 'manager'].includes(normRole);

      const salesMap = new Map();
      if (isPrivileged) {
        const [salesRows] = await connection.query(
          `SELECT user_id, user_name, email
           FROM user_master
           WHERE LOWER(REPLACE(TRIM(COALESCE(role, '')), ' ', '_')) = 'sales'`
        );
        for (const s of salesRows || []) {
          if (s.user_name) salesMap.set(String(s.user_name).trim().toLowerCase(), s.user_id);
          if (s.email) salesMap.set(String(s.email).trim().toLowerCase(), s.user_id);
          salesMap.set(String(s.user_id), s.user_id);
        }
      }

      await connection.beginTransaction();

      const sql = `
        INSERT INTO enquiries (name, contact_person, mobile_number, email, address, comment, type, lead_source, msg_sent, status, added_by, assigned_to)
        VALUES ?
      `;
      
      const normalizeMobileNumber = (raw) => {
        const digits = String(raw || '').replace(/\D/g, '');
        if (!digits) return '';
        if (digits.length === 10) return `91${digits}`;
        if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
        if (digits.startsWith('91') && digits.length >= 12) return digits;
        return digits.length > 10 ? `91${digits.slice(-10)}` : digits;
      };

      const values = data.map(item => {
        let assignedTo = null;
        if (isPrivileged) {
          const spKey = String(item.sales_person || item.salesperson || '').trim().toLowerCase();
          if (spKey && salesMap.has(spKey)) {
            assignedTo = salesMap.get(spKey);
          }
        } else {
          assignedTo = userId;
        }

        return [
          item.name,
          item.contact_person || '',
          normalizeMobileNumber(item.mobile || item.mobile_number),
          item.email || '',
          item.address || '',
          item.comment || '',
          item.type || 'Other',
          item.lead_source || 'Direct',
          (item.msg_sent === true || item.msg_sent === 'Yes') ? 'Yes' : 'No',
          item.status || 'Pending',
          userId,
          assignedTo
        ];
      });

      await connection.query(sql, [values]);
      await connection.commit();

      return NextResponse.json({ message: `${data.length} enquiries imported successfully` });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
