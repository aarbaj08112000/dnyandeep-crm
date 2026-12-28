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

export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const userId = await getUserIdFromReq(req);
    const body = await req.json();

    const courseId = body.course_id ? parseInt(body.course_id, 10) : null;
    const bookName = String(body.book_name || '').trim();
    const author = body.author ? String(body.author).trim() : null;
    const isbn = body.isbn ? String(body.isbn).trim() : null;
    const description = body.description ? String(body.description).trim() : null;

    if (!courseId) {
      return NextResponse.json({ error: 'Course is required' }, { status: 400 });
    }
    if (!bookName) {
      return NextResponse.json({ error: 'Book name is required' }, { status: 400 });
    }

    await pool.query(
      `UPDATE course_books
       SET course_id = ?, book_name = ?, author = ?, isbn = ?, description = ?, updated_by = ?, updated_date = NOW()
       WHERE book_id = ?`,
      [courseId, bookName, author, isbn, description, userId, id]
    );

    await logActivity({
      req,
      action: 'Update Book',
      module: 'Book Master',
      recordId: id,
      description: `Updated book "${bookName}"`,
    });

    return NextResponse.json({ message: 'Book updated successfully' });
  } catch (error) {
    console.error('PATCH /api/books/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    const { id } = await params;
    await pool.query('DELETE FROM opportunity_books WHERE book_id = ?', [id]);
    await pool.query('DELETE FROM course_books WHERE book_id = ?', [id]);

    await logActivity({
      req,
      action: 'Delete Book',
      module: 'Book Master',
      recordId: id,
      description: `Deleted book #${id}`,
    });

    return NextResponse.json({ message: 'Book deleted successfully' });
  } catch (error) {
    console.error('DELETE /api/books/[id] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

