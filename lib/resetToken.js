import crypto from 'crypto';

function getKey() {
  const secret = process.env.JWT_SECRET || 'your-secret-key';
  return crypto.createHash('sha256').update(secret).digest();
}

export function hashOtp(otp, userId) {
  const secret = process.env.JWT_SECRET || 'your-secret-key';
  return crypto
    .createHmac('sha256', secret)
    .update(`${String(otp).trim()}:${String(userId)}`)
    .digest('hex');
}

export function encryptResetToken(payload) {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

export function decryptResetToken(token) {
  const raw = Buffer.from(String(token || ''), 'base64url');
  if (raw.length < 29) {
    throw new Error('Invalid reset token');
  }
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const key = getKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

