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
      `SELECT c.*,
              ua.user_name AS added_by_name,
              uu.user_name AS updated_by_name
       FROM courses c
       LEFT JOIN user_master ua ON c.added_by = ua.user_id
       LEFT JOIN user_master uu ON c.updated_by = uu.user_id
       WHERE c.course_id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error('GET /api/courses/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const userId = await getUserIdFromReq(req);
    const data = await req.json();

    const { course_name, batch, mode, start_date, end_date, fees, one_time_fee, installment_fee, description } = data;
    if (!course_name || !String(course_name).trim()) {
      return NextResponse.json({ error: 'Course name is required' }, { status: 400 });
    }

    const oneTimeVal = one_time_fee !== undefined && one_time_fee !== '' && one_time_fee !== null
      ? Number(one_time_fee)
      : (fees !== undefined && fees !== '' && fees !== null ? Number(fees) : NaN);
    const installmentVal = installment_fee !== undefined && installment_fee !== '' && installment_fee !== null
      ? Number(installment_fee)
      : (fees !== undefined && fees !== '' && fees !== null ? Number(fees) : NaN);

    if (Number.isNaN(oneTimeVal) || oneTimeVal < 0) {
      return NextResponse.json({ error: 'Valid One-Time Fee is required' }, { status: 400 });
    }
    if (Number.isNaN(installmentVal) || installmentVal < 0) {
      return NextResponse.json({ error: 'Valid Installment Fee is required' }, { status: 400 });
    }

    await pool.query(
      `UPDATE courses
       SET course_name = ?, batch = ?, mode = ?, start_date = ?, end_date = ?, fees = ?, one_time_fee = ?, installment_fee = ?, description = ?, updated_by = ?, updated_date = NOW()
       WHERE course_id = ?`,
      [
        String(course_name).trim(),
        batch ? String(batch).trim() : null,
        mode || 'Online',
        start_date || null,
        end_date || null,
        oneTimeVal,
        oneTimeVal,
        installmentVal,
        description ? String(description).trim() : null,
        userId,
        id,
      ]
    );

    await logActivity({
      req,
      action: 'Update Course',
      module: 'Course',
      recordId: id,
      description: `Updated course ${course_name}`,
    });

    return NextResponse.json({ message: 'Course updated successfully' });
  } catch (error) {
    console.error('PATCH /api/courses/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const { id } = await params;
    await pool.query('DELETE FROM courses WHERE course_id = ?', [id]);

    await logActivity({
      req,
      action: 'Delete Course',
      module: 'Course',
      recordId: id,
      description: `Deleted course #${id}`,
    });

    return NextResponse.json({ message: 'Course deleted successfully' });
  } catch (error) {
    console.error('DELETE /api/courses/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

