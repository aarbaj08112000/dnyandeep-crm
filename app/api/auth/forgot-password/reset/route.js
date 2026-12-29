import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { decryptResetToken, hashOtp } from '@/lib/resetToken';
import { logActivity } from '@/lib/activity';

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body?.token || '').trim();
    const otp = String(body?.otp || '').trim();
    const newPassword = String(body?.newPassword || '');
    const confirmPassword = String(body?.confirmPassword || '');

    if (!token) {
      return NextResponse.json({ error: 'Reset session token is missing. Please request a new OTP.' }, { status: 400 });
    }
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: 'Please enter a valid 6-digit verification code.' }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'New password and confirm password do not match.' }, { status: 400 });
    }

    let payload;
    try {
      payload = decryptResetToken(token);
    } catch {
      return NextResponse.json({ error: 'Invalid or tampered reset token. Please request a new OTP.' }, { status: 400 });
    }

    if (!payload?.userId || !payload?.otpHash || !payload?.exp || Date.now() > payload.exp) {
      return NextResponse.json({ error: 'Verification code has expired. Please request a new OTP.' }, { status: 400 });
    }

    const [users] = await pool.query(
      'SELECT user_id, reset_otp, reset_otp_expiry, NOW() AS db_now FROM user_master WHERE user_id = ? LIMIT 1',
      [payload.userId]
    );
    if (!users.length) {
      return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
    }

    const dbUser = users[0];
    if (!dbUser.reset_otp || !dbUser.reset_otp_expiry) {
      return NextResponse.json({ error: 'No active OTP found. Please request a new OTP.' }, { status: 400 });
    }
    if (new Date(dbUser.reset_otp_expiry).getTime() < new Date(dbUser.db_now).getTime()) {
      return NextResponse.json({ error: 'Verification code has expired. Please request a new OTP.' }, { status: 400 });
    }

    const expectedHash = hashOtp(otp, payload.userId);
    const a = Buffer.from(expectedHash, 'hex');
    const b = Buffer.from(String(payload.otpHash), 'hex');
    if (
      String(dbUser.reset_otp).trim() !== otp ||
      a.length !== b.length ||
      !crypto.timingSafeEqual(a, b)
    ) {
      return NextResponse.json({ error: 'Invalid verification code (OTP).' }, { status: 400 });
    }

    await pool.query(
      'UPDATE user_master SET password = ?, reset_otp = NULL, reset_otp_expiry = NULL WHERE user_id = ?',
      [newPassword, payload.userId]
    );

    await logActivity({
      userId: payload.userId,
      action: 'Password Reset',
      module: 'Auth',
      recordId: payload.userId,
      description: `Password reset via WhatsApp OTP for ${payload.email || `user #${payload.userId}`}`,
    });

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully!',
    });
  } catch (err) {
    console.error('Forgot password reset error:', err);
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 });
  }
}

