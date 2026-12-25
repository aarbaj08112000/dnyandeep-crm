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

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim();

    let sql = `
      SELECT c.*,
             ua.user_name AS added_by_name,
             uu.user_name AS updated_by_name
      FROM courses c
      LEFT JOIN user_master ua ON c.added_by = ua.user_id
      LEFT JOIN user_master uu ON c.updated_by = uu.user_id
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      sql += ' AND (c.course_name LIKE ? OR c.batch LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    sql += ' ORDER BY c.added_date DESC, c.course_id DESC';

    const [courses] = await pool.query(sql, params);
    return NextResponse.json({ courses: courses || [] });
  } catch (error) {
    console.error('GET /api/courses error:', error);
    return NextResponse.json({ courses: [], error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const userId = await getUserIdFromReq(req);
    const data = await req.json();
    const { course_name, batch, mode, start_date, end_date, fees, description } = data;

    if (!course_name || !String(course_name).trim()) {
      return NextResponse.json({ error: 'Course name is required' }, { status: 400 });
    }

    const numericFees = fees !== undefined && fees !== '' && fees !== null ? Number(fees) : 0;

    const [result] = await pool.query(
      `INSERT INTO courses (course_name, batch, mode, start_date, end_date, fees, description, added_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(course_name).trim(),
        batch ? String(batch).trim() : null,
        mode || 'Online',
        start_date || null,
        end_date || null,
        Number.isNaN(numericFees) ? 0 : numericFees,
        description ? String(description).trim() : null,
        userId,
        userId,
      ]
    );

    await logActivity({
      req,
      action: 'Create Course',
      module: 'Course',
      recordId: result.insertId,
      description: `Created course ${course_name}`,
    });

    return NextResponse.json({ id: result.insertId, message: 'Course created successfully' });
  } catch (error) {
    console.error('POST /api/courses error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

