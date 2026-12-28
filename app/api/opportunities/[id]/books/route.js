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
    const [oppRows] = await pool.query(
      `SELECT o.opportunity_id, o.course_id, c.course_name, c.batch AS course_batch
       FROM opportunities o
       LEFT JOIN courses c ON o.course_id = c.course_id
       WHERE o.opportunity_id = ?
       LIMIT 1`,
      [id]
    );

    if (oppRows.length === 0) {
      return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
    }

    const opp = oppRows[0];
    if (!opp.course_id) {
      return NextResponse.json({
        course_id: null,
        course_name: null,
        course_batch: null,
        books: [],
      });
    }

    const [books] = await pool.query(
      `SELECT cb.*,
              COALESCE(ob.is_provided, 0) AS is_provided,
              ob.provided_date,
              ob.remarks,
              u.user_name AS provided_by_name
       FROM course_books cb
       LEFT JOIN opportunity_books ob
         ON ob.book_id = cb.book_id AND ob.opportunity_id = ?
       LEFT JOIN user_master u ON ob.provided_by = u.user_id
       WHERE cb.course_id = ?
       ORDER BY cb.book_id ASC`,
      [id, opp.course_id]
    );

    return NextResponse.json({
      course_id: opp.course_id,
      course_name: opp.course_name,
      course_batch: opp.course_batch,
      books: books || [],
    });
  } catch (error) {
    console.error('GET /api/opportunities/[id]/books error:', error);
    return NextResponse.json({ books: [], error: error.message }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  try {
    const { id } = await params;
    const userId = await getUserIdFromReq(req);
    const body = await req.json();

    const bookId = body.book_id ? parseInt(body.book_id, 10) : null;
    const isProvided = body.is_provided ? 1 : 0;
    const remarks = body.remarks ? String(body.remarks).trim() : null;

    if (!bookId) {
      return NextResponse.json({ error: 'book_id is required' }, { status: 400 });
    }

    await pool.query(
      `INSERT INTO opportunity_books (opportunity_id, book_id, is_provided, provided_date, provided_by, remarks)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         is_provided = VALUES(is_provided),
         provided_date = VALUES(provided_date),
         provided_by = VALUES(provided_by),
         remarks = VALUES(remarks)`,
      [
        id,
        bookId,
        isProvided,
        isProvided ? new Date() : null,
        isProvided ? userId : null,
        remarks,
      ]
    );

    const [bookRows] = await pool.query('SELECT book_name FROM course_books WHERE book_id = ? LIMIT 1', [bookId]);
    const bookName = bookRows?.[0]?.book_name || `Book #${bookId}`;

    await logActivity({
      req,
      action: isProvided ? 'Book Provided' : 'Book Marked Not Provided',
      module: 'Opportunity',
      recordId: id,
      description: `${bookName} marked as ${isProvided ? 'Provided' : 'Not Provided'}`,
    });

    return NextResponse.json({ success: true, is_provided: isProvided });
  } catch (error) {
    console.error('POST /api/opportunities/[id]/books error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

