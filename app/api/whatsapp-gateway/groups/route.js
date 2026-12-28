import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');

export async function POST(req) {
  try {
    let userId = null;
    const token = req.cookies.get('token')?.value;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        userId = payload.userId || null;
      } catch {}
    }

    const body = await req.json();
    const { accountId } = await getGatewayConfig();
    const subject = String(body?.subject || '').trim();
    const participants = Array.isArray(body?.participants) ? body.participants : [];

    if (!subject) {
      return NextResponse.json(
        { error: 'Group name is required' },
        { status: 400 }
      );
    }

    if (participants.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one participant' },
        { status: 400 }
      );
    }

    const result = await gatewayFetch('/api/v1/public/groups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        account_id: accountId || undefined,
        subject,
        participants,
      }),
    });

    if (result.status >= 200 && result.status < 300) {
      const groupJid =
        result.payload?.data?.group_jid ||
        result.payload?.data?.chat_jid ||
        result.payload?.data?.jid ||
        result.payload?.group_jid ||
        result.payload?.chat_jid ||
        result.payload?.jid ||
        result.payload?.id ||
        null;

      if (groupJid) {
        try {
          await pool.query(
            `INSERT INTO whatsapp_gateway_groups (group_jid, subject, created_by)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE subject = VALUES(subject), created_by = COALESCE(created_by, VALUES(created_by))`,
            [String(groupJid), subject, userId]
          );
        } catch (dbErr) {
          console.error('Failed to record whatsapp group creator:', dbErr);
        }
      }
    }

    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || 'Failed to create group' },
      { status: 500 }
    );
  }
}

