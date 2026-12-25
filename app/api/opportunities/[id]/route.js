import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { jwtVerify } from 'jose';
import { logActivity } from '@/lib/activity';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-secret-key');
export const dynamic = 'force-dynamic';

async function getUserIdFromReq(req) {
  const token = req.cookies.get('token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload.userId || null;
  } catch {
    return null;
  }
}

export async function GET(_req, { params }) {
  try {
    const { id } = await params;
    const [rows] = await pool.query(
      `SELECT o.*,
              u.user_name AS assignee_name,
              c.course_name,
              c.batch AS course_batch,
              c.fees AS course_fees,
              c.start_date AS course_start_date,
              c.end_date AS course_end_date
       FROM opportunities o
       LEFT JOIN user_master u ON o.assigned_to = u.user_id
       LEFT JOIN courses c ON o.course_id = c.course_id
       WHERE o.opportunity_id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error('GET /api/opportunities/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const userId = await getUserIdFromReq(req);
    const data = await req.json();

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }

    const fieldMap = { mobile: 'mobile_number' };
    const mapped = {};
    for (const [key, val] of Object.entries(data)) {
      const dbKey = fieldMap[key] || key;
      mapped[dbKey] = val;
    }
    if (userId) {
      mapped.updated_by = userId;
    }

    const keys = Object.keys(mapped);
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const values = keys.map(k => mapped[k]);
    values.push(id);

    await pool.query(`UPDATE opportunities SET ${setClause}, updated_date = NOW() WHERE opportunity_id = ?`, values);

    await logActivity({
      req,
      action: 'Update Opportunity',
      module: 'Opportunity',
      recordId: id,
      description: `Updated opportunity fields: ${keys.join(', ')}`,
    });

    return NextResponse.json({ message: 'Opportunity updated successfully' });
  } catch (error) {
    console.error('PATCH /api/opportunities/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const { id } = await params;
    await pool.query('DELETE FROM opportunities WHERE opportunity_id = ?', [id]);

    await logActivity({
      req,
      action: 'Delete Opportunity',
      module: 'Opportunity',
      recordId: id,
      description: `Deleted opportunity #${id}`,
    });

    return NextResponse.json({ message: 'Opportunity deleted successfully' });
  } catch (error) {
    console.error('DELETE /api/opportunities/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

