import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';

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
    const isAdmin = role === 'admin' || role === 'super_admin';

    let whereSql = "WHERE p.status = 'Pending' AND DATE(p.scheduled_date) = CURDATE()";
    const params = [];

    if (!isAdmin) {
      whereSql += ' AND (p.assigned_to = ? OR p.created_by = ? OR e.assigned_to = ? OR e.added_by = ? OR o.assigned_to = ? OR o.added_by = ?)';
      params.push(userId, userId, userId, userId, userId, userId);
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

