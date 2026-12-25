import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { logActivity } from '@/lib/activity';

export const dynamic = 'force-dynamic';

export async function DELETE(req, { params }) {
  try {
    const { id, feeId } = await params;

    const [rows] = await pool.query(
      'SELECT amount, payment_mode FROM opportunity_fees WHERE id = ? AND opportunity_id = ? LIMIT 1',
      [feeId, id]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Installment not found' }, { status: 404 });
    }

    await pool.query('DELETE FROM opportunity_fees WHERE id = ? AND opportunity_id = ?', [feeId, id]);

    await logActivity({
      req,
      action: 'Delete Fee Installment',
      module: 'Opportunity',
      recordId: id,
      description: `Deleted fee installment of ₹${Number(rows[0].amount).toLocaleString('en-IN')} (${rows[0].payment_mode})`,
    });

    return NextResponse.json({ message: 'Installment deleted successfully' });
  } catch (error) {
    console.error('DELETE /api/opportunities/[id]/fees/[feeId] error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

