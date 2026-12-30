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

async function getFeeSummary(opportunityId) {
  const [oppRows] = await pool.query(
    `SELECT o.opportunity_id, o.course_id, o.course_fee, o.fee_type, o.fee_discount, o.fee_note, c.fees AS base_course_fee, c.one_time_fee, c.installment_fee
     FROM opportunities o
     LEFT JOIN courses c ON o.course_id = c.course_id
     WHERE o.opportunity_id = ?
     LIMIT 1`,
    [opportunityId]
  );

  if (oppRows.length === 0) return null;
  const opp = oppRows[0];

  const feeType = opp.fee_type === 'one_time' ? 'one_time' : 'installment';
  const fallbackCourseFee = feeType === 'one_time'
    ? (opp.one_time_fee ?? opp.base_course_fee ?? 0)
    : (opp.installment_fee ?? opp.base_course_fee ?? 0);
  const courseFee = Number(opp.course_fee !== null && opp.course_fee !== undefined ? opp.course_fee : fallbackCourseFee);
  const feeDiscount = Number(opp.fee_discount || 0);
  const assignedFee = Math.max(0, courseFee - feeDiscount);

  const [installments] = await pool.query(
    `SELECT f.*, u.user_name AS added_by_name
     FROM opportunity_fees f
     LEFT JOIN user_master u ON f.added_by = u.user_id
     WHERE f.opportunity_id = ?
     ORDER BY f.payment_date DESC, f.id DESC`,
    [opportunityId]
  );

  const totalPaid = installments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const remainingBalance = Math.max(0, assignedFee - totalPaid);

  return {
    course_id: opp.course_id || null,
    fee_type: feeType,
    course_fee: courseFee,
    fee_discount: feeDiscount,
    fee_note: opp.fee_note || '',
    assigned_fee: assignedFee,
    total_paid: totalPaid,
    remaining_balance: remainingBalance,
    installments: installments || [],
  };
}

export async function GET(_req, { params }) {
  try {
    const { id } = await params;
    const summary = await getFeeSummary(id);
    if (!summary) {
      return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
    }
    return NextResponse.json(summary);
  } catch (error) {
    console.error('GET /api/opportunities/[id]/fees error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req, { params }) {
  try {
    const { id } = await params;
    const userId = await getUserIdFromReq(req);
    const body = await req.json();

    const courseId = body.course_id ? Number(body.course_id) : null;
    const feeType = body.fee_type === 'one_time' ? 'one_time' : (body.fee_type === 'installment' ? 'installment' : null);
    const courseFee = Number(body.course_fee ?? 0);
    const feeDiscount = Number(body.fee_discount ?? 0);
    const feeNote = body.fee_note ? String(body.fee_note).trim() : null;

    if (Number.isNaN(courseFee) || courseFee < 0) {
      return NextResponse.json({ error: 'Invalid fee amount' }, { status: 400 });
    }
    if (Number.isNaN(feeDiscount) || feeDiscount < 0) {
      return NextResponse.json({ error: 'Invalid discount amount' }, { status: 400 });
    }
    if (feeDiscount > courseFee) {
      return NextResponse.json({ error: 'Discount cannot exceed the fee' }, { status: 400 });
    }

    const summary = await getFeeSummary(id);
    if (!summary) {
      return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
    }
    if (summary.installments.length > 0) {
      return NextResponse.json(
        { error: 'Fee and discount cannot be edited after an installment has been added' },
        { status: 400 }
      );
    }

    const newAssignedFee = Math.max(0, courseFee - feeDiscount);
    if (newAssignedFee < summary.total_paid) {
      return NextResponse.json(
        { error: `Assigned fee (₹${newAssignedFee}) cannot be less than already paid amount (₹${summary.total_paid})` },
        { status: 400 }
      );
    }

    if (courseId) {
      await pool.query(
        `UPDATE opportunities
         SET course_id = ?, course_fee = ?, fee_type = COALESCE(?, fee_type), fee_discount = ?, fee_note = ?, updated_by = ?, updated_date = NOW()
         WHERE opportunity_id = ?`,
        [courseId, courseFee, feeType, feeDiscount, feeNote, userId, id]
      );
    } else {
      await pool.query(
        `UPDATE opportunities
         SET course_fee = ?, fee_type = COALESCE(?, fee_type), fee_discount = ?, fee_note = ?, updated_by = ?, updated_date = NOW()
         WHERE opportunity_id = ?`,
        [courseFee, feeType, feeDiscount, feeNote, userId, id]
      );
    }

    await logActivity({
      req,
      action: 'Update Fee Structure',
      module: 'Opportunity',
      recordId: id,
      description: `Updated fee: ₹${courseFee}, discount: ₹${feeDiscount}, assigned: ₹${newAssignedFee}${feeNote ? ` (${feeNote})` : ''}`,
    });

    const updated = await getFeeSummary(id);
    return NextResponse.json(updated);
  } catch (error) {
    console.error('PATCH /api/opportunities/[id]/fees error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  try {
    const { id } = await params;
    const userId = await getUserIdFromReq(req);
    const body = await req.json();

    const amount = Number(body.amount);
    const paymentMode = body.payment_mode || 'UPI';
    const paymentDate = body.payment_date || new Date().toISOString().slice(0, 10);
    const nextInstallmentDate = body.next_installment_date || null;
    const referenceNo = body.reference_no ? String(body.reference_no).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0' }, { status: 400 });
    }

    const summary = await getFeeSummary(id);
    if (!summary) {
      return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
    }

    if (summary.remaining_balance <= 0) {
      return NextResponse.json({ error: 'Full fee has already been paid' }, { status: 400 });
    }

    if (summary.fee_type === 'one_time') {
      if (summary.installments.length >= 1) {
        return NextResponse.json(
          { error: 'One-Time fee allows only a single payment installment' },
          { status: 400 }
        );
      }
      if (amount !== summary.remaining_balance) {
        return NextResponse.json(
          { error: `One-Time fee requires paying the full balance (₹${summary.remaining_balance}) in a single payment` },
          { status: 400 }
        );
      }
    }

    if (amount > summary.remaining_balance) {
      return NextResponse.json(
        { error: `Amount (₹${amount}) exceeds remaining balance (₹${summary.remaining_balance})` },
        { status: 400 }
      );
    }

    const remainingAfter = summary.remaining_balance - amount;
    if (remainingAfter > 0 && !nextInstallmentDate) {
      return NextResponse.json(
        { error: 'Next Installment Date is required when balance remains' },
        { status: 400 }
      );
    }

    const [result] = await pool.query(
      `INSERT INTO opportunity_fees
       (opportunity_id, amount, payment_mode, payment_date, next_installment_date, reference_no, notes, added_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        amount,
        paymentMode,
        paymentDate,
        remainingAfter > 0 ? nextInstallmentDate : null,
        referenceNo,
        notes,
        userId,
      ]
    );

    await logActivity({
      req,
      action: 'Fee Payment Received',
      module: 'Opportunity',
      recordId: id,
      description: `Received ₹${amount.toLocaleString('en-IN')} via ${paymentMode}${remainingAfter > 0 && nextInstallmentDate ? ` (Next installment: ${nextInstallmentDate})` : ' (Full fee completed)'}`,
    });

    const updated = await getFeeSummary(id);
    return NextResponse.json({ id: result.insertId, ...updated });
  } catch (error) {
    console.error('POST /api/opportunities/[id]/fees error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

