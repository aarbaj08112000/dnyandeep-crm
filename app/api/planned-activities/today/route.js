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
    const { isAdmin, userIds } = await getVisibleUserIds(userId, payload.role);

    let whereSql = "WHERE p.status = 'Pending' AND DATE(p.scheduled_date) = CURDATE()";
    const params = [];

    if (!isAdmin) {
      if (userIds.length > 0) {
        const ph = userIds.map(() => '?').join(',');
        whereSql += ` AND (p.assigned_to IN (${ph}) OR p.created_by IN (${ph}) OR e.assigned_to IN (${ph}) OR e.added_by IN (${ph}) OR o.assigned_to IN (${ph}) OR o.added_by IN (${ph}))`;
        params.push(...userIds, ...userIds, ...userIds, ...userIds, ...userIds, ...userIds);
      } else {
        whereSql += ' AND 1=0';
      }
    }

    const [rows] = await pool.query(
      `SELECT p.*,
              u.user_name AS assigned_name,
              e.name AS enquiry_name,
              e.mobile_number AS enquiry_mobile,
              e.added_date AS enquiry_added_date,
              o.name AS opportunity_name,
              o.mobile_number AS opportunity_mobile,
              o.added_date AS opportunity_added_date
       FROM planned_activities p
       LEFT JOIN user_master u ON p.assigned_to = u.user_id
       LEFT JOIN enquiries e ON p.enquiry_id = e.enquiry_id
       LEFT JOIN opportunities o ON p.opportunity_id = o.opportunity_id
       ${whereSql}
       ORDER BY p.scheduled_time ASC, p.id DESC`,
      params
    );

    const activities = (rows || []).map((r) => {
      const isOpportunity = Boolean(r.opportunity_id);
      return {
        ...r,
        record_type: isOpportunity ? 'Opportunity' : 'Enquiry',
        record_id: isOpportunity ? r.opportunity_id : r.enquiry_id,
        record_name: isOpportunity ? (r.opportunity_name || '-') : (r.enquiry_name || '-'),
        record_mobile: isOpportunity ? (r.opportunity_mobile || '') : (r.enquiry_mobile || ''),
        record_added_date: isOpportunity ? r.opportunity_added_date : r.enquiry_added_date,
      };
    });

    return NextResponse.json({ activities, count: activities.length });
  } catch (error) {
    console.error('GET /api/planned-activities/today error:', error);
    return NextResponse.json({ activities: [], count: 0, error: error.message }, { status: 500 });
  }
}

