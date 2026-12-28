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
    const courseId = searchParams.get('courseId') || '';
    const search = (searchParams.get('search') || '').trim();

    let whereSql = 'WHERE 1=1';
    const params = [];

    if (courseId) {
      whereSql += ' AND cb.course_id = ?';
      params.push(courseId);
    }

    if (search) {
      whereSql += ' AND (cb.book_name LIKE ? OR cb.author LIKE ? OR cb.isbn LIKE ? OR c.course_name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [books] = await pool.query(
      `SELECT cb.*,
              c.course_name,
              c.batch AS course_batch,
              ua.user_name AS added_by_name,
              uu.user_name AS updated_by_name
       FROM course_books cb
       LEFT JOIN courses c ON cb.course_id = c.course_id
       LEFT JOIN user_master ua ON cb.added_by = ua.user_id
       LEFT JOIN user_master uu ON cb.updated_by = uu.user_id
       ${whereSql}
       ORDER BY cb.added_date DESC, cb.book_id DESC`,
      params
    );

    return NextResponse.json({ books: books || [] });
  } catch (error) {
    console.error('GET /api/books error:', error);
    return NextResponse.json({ books: [], error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const userId = await getUserIdFromReq(req);
    const body = await req.json();
    const courseId = body.course_id ? parseInt(body.course_id, 10) : null;

    if (!courseId) {
      return NextResponse.json({ error: 'Course is required' }, { status: 400 });
    }

    const rawBooks = Array.isArray(body.books)
      ? body.books
      : [{ book_name: body.book_name, author: body.author, isbn: body.isbn, description: body.description }];

    const validBooks = rawBooks
      .map((b) => ({
        book_name: String(b?.book_name || '').trim(),
        author: b?.author ? String(b.author).trim() : null,
        isbn: b?.isbn ? String(b.isbn).trim() : null,
        description: b?.description ? String(b.description).trim() : null,
      }))
      .filter((b) => b.book_name.length > 0);

    if (validBooks.length === 0) {
      return NextResponse.json({ error: 'At least one book name is required' }, { status: 400 });
    }

    const placeholders = [];
    const values = [];
    for (const b of validBooks) {
      placeholders.push('(?, ?, ?, ?, ?, ?, ?)');
      values.push(courseId, b.book_name, b.author, b.isbn, b.description, userId, userId);
    }

    const [result] = await pool.query(
      `INSERT INTO course_books (course_id, book_name, author, isbn, description, added_by, updated_by)
       VALUES ${placeholders.join(', ')}`,
      values
    );

    await logActivity({
      req,
      action: 'Add Course Books',
      module: 'Book Master',
      recordId: result.insertId,
      description: `Added ${validBooks.length} book(s) for course #${courseId}`,
    });

    return NextResponse.json({
      id: result.insertId,
      count: validBooks.length,
      message: `${validBooks.length} book(s) added successfully`,
    });
  } catch (error) {
    console.error('POST /api/books error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

