import { NextResponse } from 'next/server';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');

export async function GET(req) {
  const { accountId } = await getGatewayConfig();
  const query = accountId ? `?account_id=${encodeURIComponent(accountId)}` : '';
  const result = await gatewayFetch(`/api/v1/public/chats${query}`);

  try {
    const token = req.cookies.get('token')?.value;
    if (token && result.payload?.success && Array.isArray(result.payload?.data)) {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      const userId = payload.userId;
      const role = String(payload.role || '').toLowerCase().replace(/\s+/g, '_');
      const isAdmin = role === 'admin' || role === 'super_admin';

      if (!isAdmin && userId) {
        const [rows] = await pool.query(
          'SELECT group_jid FROM whatsapp_gateway_groups WHERE created_by = ?',
          [userId]
        );
        const allowedGroups = new Set((rows || []).map((r) => r.group_jid));

        result.payload = {
          ...result.payload,
          data: result.payload.data.filter((gc) => {
            const jid = String(gc?.chat_jid || gc?.jid || '');
            if (jid.endsWith('@g.us')) {
              return allowedGroups.has(jid);
            }
            return true;
          }),
        };
      }
    }
  } catch (err) {
    console.error('WhatsApp group role filter error:', err);
  }

  return NextResponse.json(result.payload, { status: result.status });
}
