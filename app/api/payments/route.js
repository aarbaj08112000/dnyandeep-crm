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
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const courseId = searchParams.get('courseId') || '';
    const customer = (searchParams.get('customer') || '').trim();
    const mode = searchParams.get('mode') || '';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const offset = (page - 1) * limit;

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

    if (startDate && endDate) {
      whereSql += ' AND f.payment_date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    } else if (startDate) {
      whereSql += ' AND f.payment_date >= ?';
      params.push(startDate);
    } else if (endDate) {
      whereSql += ' AND f.payment_date <= ?';
      params.push(endDate);
    }

    if (courseId) {
      whereSql += ' AND o.course_id = ?';
      params.push(courseId);
    }

    if (customer) {
      whereSql += ' AND (o.name LIKE ? OR o.contact_person LIKE ? OR o.mobile_number LIKE ?)';
      params.push(`%${customer}%`, `%${customer}%`, `%${customer}%`);
    }

    if (mode) {
      whereSql += ' AND f.payment_mode = ?';
      params.push(mode);
    }

    const [summaryRows] = await pool.query(
      `SELECT COUNT(*) AS total, COALESCE(SUM(f.amount), 0) AS total_amount
       FROM opportunity_fees f
       INNER JOIN opportunities o ON f.opportunity_id = o.opportunity_id
       ${whereSql}`,
      params
    );

    const total = summaryRows[0]?.total || 0;
    const totalAmount = Number(summaryRows[0]?.total_amount || 0);

    const [payments] = await pool.query(
      `SELECT f.*,
              o.name AS customer_name,
              o.contact_person,
              o.mobile_number,
              o.added_date AS opportunity_added_date,
              c.course_name,
              c.batch AS course_batch,
              u.user_name AS added_by_name
       FROM opportunity_fees f
       INNER JOIN opportunities o ON f.opportunity_id = o.opportunity_id
       LEFT JOIN courses c ON o.course_id = c.course_id
       LEFT JOIN user_master u ON f.added_by = u.user_id
       ${whereSql}
       ORDER BY f.payment_date DESC, f.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return NextResponse.json({
      payments: payments || [],
      total,
      totalAmount,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error('GET /api/payments error:', error);
    return NextResponse.json({ payments: [], total: 0, totalAmount: 0, error: error.message }, { status: 500 });
  }
}

