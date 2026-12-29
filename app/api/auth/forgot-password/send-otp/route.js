import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { gatewayFetch, getGatewayConfig } from '@/lib/whatsappGateway';
import { encryptResetToken, hashOtp } from '@/lib/resetToken';

function normalizeWhatsappNumber(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function maskPhone(digits) {
  if (!digits || digits.length < 4) return 'your registered WhatsApp';
  return `${digits.slice(0, 2)}******${digits.slice(-4)}`;
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body?.email || '').trim();

    if (!email) {
      return NextResponse.json({ error: 'Please enter your email address' }, { status: 400 });
    }

    const [users] = await pool.query(
      'SELECT user_id, user_name, email, mobile, status FROM user_master WHERE LOWER(email) = LOWER(?) LIMIT 1',
      [email]
    );

    if (!users.length) {
      return NextResponse.json({ error: 'No account found with this email address' }, { status: 404 });
    }

    const user = users[0];
    const waNumber = normalizeWhatsappNumber(user.mobile);
    if (!waNumber) {
      return NextResponse.json(
        { error: 'No WhatsApp/mobile number is registered for this account. Please contact your administrator.' },
        { status: 400 }
      );
    }

    const { accountId, baseUrl, apiKey } = await getGatewayConfig();
    if (!baseUrl || !apiKey) {
      return NextResponse.json(
        { error: 'WhatsApp gateway is not configured. Please contact your administrator.' },
        { status: 503 }
      );
    }

    let companyName = 'Dnyandeep Academy';
    try {
      const [settings] = await pool.query('SELECT company_name FROM company_settings LIMIT 1');
      if (settings.length && settings[0].company_name) {
        companyName = settings[0].company_name;
      }
    } catch {}

    const otp = crypto.randomInt(100000, 1000000).toString();
    const exp = Date.now() + 60 * 1000; // 1 minute

    await pool.query(
      'UPDATE user_master SET reset_otp = ?, reset_otp_expiry = DATE_ADD(NOW(), INTERVAL 1 MINUTE) WHERE user_id = ?',
      [otp, user.user_id]
    );

    const token = encryptResetToken({
      userId: user.user_id,
      email: user.email,
      otpHash: hashOtp(otp, user.user_id),
      exp,
    });

    const text = [
      '🔐 *Password Reset Verification*',
      '',
      `Hello ${user.user_name || 'User'},`,
      `Your 6-digit verification code for *${companyName} CRM* is:`,
      '',
      `*${otp}*`,
      '',
      '⏳ This code is valid for 1 minute. Do not share it with anyone.',
    ].join('\n');

    const gwRes = await gatewayFetch('/api/v1/public/messages/text', {
      method: 'POST',
      body: JSON.stringify({
        ...(accountId ? { account_id: accountId } : {}),
        to: waNumber,
        text,
      }),
    });

    if (!gwRes.ok) {
      return NextResponse.json(
        { error: gwRes.payload?.error || gwRes.payload?.message || 'Failed to send OTP via WhatsApp' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      token,
      email: user.email,
      maskedPhone: maskPhone(waNumber),
      message: `Verification code sent on WhatsApp (${maskPhone(waNumber)})`,
    });
  } catch (err) {
    console.error('Forgot password send-otp error:', err);
    return NextResponse.json({ error: 'Failed to process forgot password request' }, { status: 500 });
  }
}

