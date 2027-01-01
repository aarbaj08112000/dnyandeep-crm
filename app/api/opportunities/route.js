import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';
import { logActivity } from '@/lib/activity';
import { formatLeadCode, formatOpportunityCode } from '@/lib/utils';
import { getVisibleUserIds } from '@/lib/visibility';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const type = searchParams.get('type') || '';
    const status = searchParams.get('status') || '';
    const courseId = searchParams.get('course_id') || '';
    const assignedTo = searchParams.get('assignedTo') || '';
    const period = searchParams.get('period') || 'Total';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '10', 10);
    const offset = (page - 1) * limit;

    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { payload } = await jwtVerify(token, JWT_SECRET);
    const userId = payload.userId;
    const role = (payload.role || '').toString().toLowerCase().replace(/\s+/g, '_');

    let whereSql = 'WHERE (o.name LIKE ? OR o.mobile_number LIKE ?)';
    const params = [`%${search}%`, `%${search}%`];

    const { isAdmin, userIds } = await getVisibleUserIds(userId, role);

    if (isAdmin) {
      if (assignedTo === 'only_assigned') {
        whereSql += ' AND o.assigned_to IS NOT NULL';
      } else if (assignedTo === 'unassigned') {
        whereSql += ' AND (o.assigned_to IS NULL OR o.assigned_to = 0)';
      } else if (assignedTo) {
        whereSql += ' AND o.assigned_to = ?';
        params.push(assignedTo);
      }
    } else if (userIds.length > 0) {
      if (assignedTo && userIds.includes(Number(assignedTo))) {
        whereSql += ' AND o.assigned_to = ?';
        params.push(Number(assignedTo));
      } else {
        const ph = userIds.map(() => '?').join(',');
        whereSql += ` AND (o.assigned_to IN (${ph}) OR o.added_by IN (${ph}))`;
        params.push(...userIds, ...userIds);
      }
    } else {
      whereSql += ' AND 1=0';
    }

    if (type) {
      whereSql += ' AND o.type LIKE ?';
      params.push(`%${type}%`);
    }

    if (status) {
      whereSql += ' AND o.status = ?';
      params.push(status);
    }

    if (courseId) {
      whereSql += ' AND o.course_id = ?';
      params.push(courseId);
    }

    if (period === 'Today') {
      whereSql += ' AND DATE(o.added_date) = CURDATE()';
    } else if (period === 'Yesterday') {
      whereSql += ' AND DATE(o.added_date) = CURDATE() - INTERVAL 1 DAY';
    } else if (period === 'Week') {
      whereSql += ' AND YEARWEEK(o.added_date, 1) = YEARWEEK(CURDATE(), 1)';
    } else if (period === 'Month') {
      whereSql += ' AND MONTH(o.added_date) = MONTH(CURDATE()) AND YEAR(o.added_date) = YEAR(CURDATE())';
    } else if (period === 'Year') {
      whereSql += ' AND YEAR(o.added_date) = YEAR(CURDATE())';
    }

    const sql = `
      SELECT o.*,
             u.user_name AS assignee_name,
             c.course_name,
             c.batch AS course_batch,
             c.fees AS course_fees,
             c.start_date AS course_start_date,
             c.end_date AS course_end_date,
             e.added_date AS enquiry_added_date,
             e.name AS enquiry_name,
             e.contact_person AS enquiry_contact_person,
             e.mobile_number AS enquiry_mobile,
             e.email AS enquiry_email,
             e.address AS enquiry_address,
             e.comment AS enquiry_comment,
             e.type AS enquiry_type,
             e.status AS enquiry_status
      FROM opportunities o
      LEFT JOIN user_master u ON o.assigned_to = u.user_id
      LEFT JOIN courses c ON o.course_id = c.course_id
      LEFT JOIN enquiries e ON o.enquiry_id = e.enquiry_id
      ${whereSql}
      ORDER BY o.added_date DESC, o.opportunity_id DESC
      LIMIT ? OFFSET ?
    `;

    const [opportunities] = await pool.query(sql, [...params, limit, offset]);

    const countSql = `SELECT COUNT(*) as total FROM opportunities o ${whereSql}`;
    const [countResult] = await pool.query(countSql, params);
    const total = countResult[0]?.total || 0;

    return NextResponse.json({
      opportunities: opportunities || [],
      total,
      page,
      limit,
    });
  } catch (error) {
    console.error('GET /api/opportunities error:', error);
    return NextResponse.json({ opportunities: [], total: 0, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const data = await req.json();
    const {
      enquiry_id = null,
      course_id,
      name,
      contact_person,
      mobile,
      mobile_number,
      email,
      address,
      comment,
      type,
      lead_source,
      msg_sent,
      status,
      assigned_to,
      fee_type = 'installment',
      fee_discount = 0,
      fee_note = null,
    } = data;

    if (!course_id) {
      return NextResponse.json({ error: 'Course is required' }, { status: 400 });
    }

    const token = req.cookies.get('token')?.value;
    let userId = null;
    if (token) {
      try {
        const { payload } = await jwtVerify(token, JWT_SECRET);
        userId = payload.userId;
      } catch (e) {
        console.error('Token verification failed in POST /api/opportunities:', e);
      }
    }

    const phone = mobile || mobile_number || '';
    const assignee = assigned_to || userId;

    const normalizedFeeType = fee_type === 'one_time' ? 'one_time' : 'installment';
    let initialCourseFee = null;
    try {
      const [courseRows] = await pool.query('SELECT fees, one_time_fee, installment_fee FROM courses WHERE course_id = ? LIMIT 1', [parseInt(course_id, 10)]);
      if (courseRows?.length > 0) {
        const cr = courseRows[0];
        const rawFee = normalizedFeeType === 'one_time'
          ? (cr.one_time_fee ?? cr.fees)
          : (cr.installment_fee ?? cr.fees);
        if (rawFee !== null && rawFee !== undefined) {
          initialCourseFee = Number(rawFee);
        }
      }
    } catch (_e) {}

    const numericDiscount = Math.max(0, Number(fee_discount || 0) || 0);
    if (initialCourseFee !== null && numericDiscount > initialCourseFee) {
      return NextResponse.json({ error: 'Discount cannot exceed the course fee' }, { status: 400 });
    }

    const [result] = await pool.query(
      `INSERT INTO opportunities
        (enquiry_id, course_id, course_fee, fee_type, fee_discount, fee_note, name, contact_person, mobile_number, email, address, comment, type, lead_source, msg_sent, status, added_by, assigned_to, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        enquiry_id || null,
        parseInt(course_id, 10),
        initialCourseFee,
        normalizedFeeType,
        numericDiscount,
        fee_note ? String(fee_note).trim() : null,
        name || '',
        contact_person || '',
        phone,
        email || '',
        address || '',
        comment || '',
        type || 'Other',
        lead_source || 'Direct',
        msg_sent || 'No',
        status || 'Pending',
        userId,
        assignee,
        userId,
      ]
    );

    let enqAddedDate = null;
    if (enquiry_id) {
      try {
        const [enqRows] = await pool.query('SELECT added_date FROM enquiries WHERE enquiry_id = ? LIMIT 1', [enquiry_id]);
        enqAddedDate = enqRows?.[0]?.added_date || null;
        await pool.query('UPDATE enquiries SET status = ? WHERE enquiry_id = ?', ['Converted', enquiry_id]);
      } catch (convErr) {
        console.error('Failed to mark enquiry as Converted:', convErr);
      }
    }

    let settings = { company_code: 'CR', lead_code: 'LD' };
    try {
      const [settingsRows] = await pool.query('SELECT company_code, lead_code FROM company_settings LIMIT 1');
      if (settingsRows?.length > 0) settings = settingsRows[0];
    } catch (_e) {}

    const oppCode = formatOpportunityCode(result.insertId, new Date(), settings);
    const leadCode = enquiry_id ? formatLeadCode(enquiry_id, enqAddedDate, settings) : null;

    await logActivity({
      req,
      action: enquiry_id ? 'Convert Enquiry to Opportunity' : 'Create Opportunity',
      module: 'Opportunity',
      recordId: result.insertId,
      description: enquiry_id
        ? `Converted Enquiry ${leadCode} to Opportunity ${oppCode} for ${name || 'Unknown'}`
        : `Created new Opportunity ${oppCode} for ${name || 'Unknown'}`,
    });

    return NextResponse.json({ id: result.insertId, message: 'Opportunity created successfully' });
  } catch (error) {
    console.error('POST /api/opportunities error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

