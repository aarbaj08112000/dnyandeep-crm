import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';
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
    const role = String(payload.role || '').toLowerCase().replace(/\s+/g, '_');

    const { searchParams } = new URL(req.url);
    const courseId = searchParams.get('courseId') || '';
    const customer = (searchParams.get('customer') || '').trim();

    let whereSql = 'WHERE 1=1';
    const params = [];

    const { isAdmin, userIds } = await getVisibleUserIds(userId, role);
    if (!isAdmin) {
      if (userIds.length > 0) {
        const ph = userIds.map(() => '?').join(',');
        whereSql += ` AND (o.assigned_to IN (${ph}) OR o.added_by IN (${ph}))`;
        params.push(...userIds, ...userIds);
      } else {
        whereSql += ' AND 1=0';
      }
    }

    if (courseId) {
      whereSql += ' AND o.course_id = ?';
      params.push(courseId);
    }

    if (customer) {
      whereSql += ' AND (o.name LIKE ? OR o.contact_person LIKE ? OR o.mobile_number LIKE ?)';
      params.push(`%${customer}%`, `%${customer}%`, `%${customer}%`);
    }

    const [rows] = await pool.query(
      `SELECT * FROM (
         SELECT o.opportunity_id,
                o.name AS customer_name,
                o.contact_person,
                o.mobile_number,
                o.email,
                o.status,
                o.added_date,
                c.course_id,
                c.course_name,
                c.batch AS course_batch,
                u.user_name AS assignee_name,
                GREATEST(0, COALESCE(o.course_fee, c.fees, 0) - COALESCE(o.fee_discount, 0)) AS assigned_fee,
                COALESCE((SELECT SUM(f.amount) FROM opportunity_fees f WHERE f.opportunity_id = o.opportunity_id), 0) AS total_paid,
                (
                  SELECT f2.next_installment_date
                  FROM opportunity_fees f2
                  WHERE f2.opportunity_id = o.opportunity_id AND f2.next_installment_date IS NOT NULL
                  ORDER BY f2.id DESC
                  LIMIT 1
                ) AS next_installment_date
         FROM opportunities o
         LEFT JOIN courses c ON o.course_id = c.course_id
         LEFT JOIN user_master u ON o.assigned_to = u.user_id
         ${whereSql}
       ) t
       WHERE (t.assigned_fee - t.total_paid) > 0
       ORDER BY (t.assigned_fee - t.total_paid) DESC, t.opportunity_id DESC`,
      params
    );

    const items = (rows || []).map((r) => {
      const assignedFee = Number(r.assigned_fee || 0);
      const totalPaid = Number(r.total_paid || 0);
      const pendingAmount = Math.max(0, assignedFee - totalPaid);
      return {
        ...r,
        assigned_fee: assignedFee,
        total_paid: totalPaid,
        pending_amount: pendingAmount,
      };
    });

    const totals = items.reduce(
      (acc, r) => {
        acc.totalAssigned += r.assigned_fee;
        acc.totalPaid += r.total_paid;
        acc.totalPending += r.pending_amount;
        return acc;
      },
      { totalAssigned: 0, totalPaid: 0, totalPending: 0 }
    );

    return NextResponse.json({
      items,
      total: items.length,
      ...totals,
    });
  } catch (error) {
    console.error('GET /api/reports/pending-fees error:', error);
    return NextResponse.json({ items: [], total: 0, error: error.message }, { status: 500 });
  }
}

