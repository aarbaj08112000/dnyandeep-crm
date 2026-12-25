import { NextResponse } from 'next/server';
import { sendInstallmentReminderEmail } from '@/lib/installmentReminder';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);
    const reportDate = body?.date || searchParams.get('date') || undefined;

    const result = await sendInstallmentReminderEmail({ reportDate });
    return NextResponse.json(result);
  } catch (error) {
    console.error('Send installment reminder error:', error);
    return NextResponse.json({ error: error.message || 'Failed to send installment reminder' }, { status: 500 });
  }
}

export async function GET(req) {
  return POST(req);
}

