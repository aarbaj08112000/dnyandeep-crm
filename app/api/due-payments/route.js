import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';
import { getUpcomingInstallmentRows } from '@/lib/installmentReminder';
import { getVisibleUserIds } from '@/lib/visibility';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId;
    const { isAdmin, userIds } = await getVisibleUserIds(userId, payload.role);

    let days = 4;
    try {
      const [cfgRows] = await pool.query(
        "SELECT value FROM config_setting WHERE name = 'installment_reminder_days' LIMIT 1"
      );
      if (cfgRows?.[0]?.value) {
        const parsed = parseInt(cfgRows[0].value, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 60) days = parsed;
      }
    } catch {}

    let items = await getUpcomingInstallmentRows(days);
    if (!isAdmin) {
      if (userIds.length > 0) {
        const ph = userIds.map(() => '?').join(',');
        const [oppIds] = await pool.query(
          `SELECT opportunity_id FROM opportunities WHERE assigned_to IN (${ph}) OR added_by IN (${ph})`,
          [...userIds, ...userIds]
        );
        const allowedSet = new Set((oppIds || []).map((r) => r.opportunity_id));
        items = items.filter((item) => allowedSet.has(item.opportunity_id));
      } else {
        items = [];
      }
    }

    const totalRemaining = items.reduce((sum, r) => sum + Number(r.remaining_fee || 0), 0);

    return NextResponse.json({
      items,
      count: items.length,
      days,
      totalRemaining,
    });
  } catch (error) {
    console.error('GET /api/due-payments error:', error);
    return NextResponse.json({ items: [], count: 0, days: 4, totalRemaining: 0, error: error.message }, { status: 500 });
  }
}

