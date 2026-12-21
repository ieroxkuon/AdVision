/**
 * =============================================================================
 * AUTH SERVICE — /api/auth (Email OTP Login)
 * =============================================================================
 * Đăng nhập bằng Gmail + mã OTP 6 số gửi qua email:
 *   POST /api/auth/send-otp   { email }        -> gửi mã 6 số (hết hạn 5 phút)
 *   POST /api/auth/verify-otp { email, code }  -> xác thực, trả về user profile
 *
 * Cấu hình gửi mail (biến môi trường) — SMTP tổng quát, dùng được với Gmail,
 * Brevo, Resend, SendGrid...:
 *   SMTP_HOST         — vd: smtp.gmail.com / smtp-relay.brevo.com / smtp.resend.com
 *   SMTP_PORT         — 587 (STARTTLS) hoặc 465 (SSL)
 *   SMTP_USER         — username/login SMTP
 *   SMTP_PASS         — mật khẩu SMTP / API key (Gmail: App Password 16 ký tự)
 *   SMTP_FROM         — (tuỳ chọn) địa chỉ "From" hiển thị, mặc định = SMTP_USER
 * Tương thích ngược: nếu chỉ có GMAIL_USER + GMAIL_APP_PASSWORD thì tự map sang SMTP Gmail.
 *
 * Lưu ý kiến trúc: OTP store là in-memory (Map) — phù hợp demo/đồ án;
 * serverless nhiều instance có thể không share state, chấp nhận cho quy mô nhỏ.
 * =============================================================================
 */

const express = require('express');
const nodemailer = require('nodemailer');

const router = express.Router();

const OTP_TTL_MS = 5 * 60 * 1000;      // mã sống 5 phút
const RESEND_COOLDOWN_MS = 60 * 1000;  // tối thiểu 60s giữa 2 lần gửi lại
const MAX_ATTEMPTS = 5;                // sai quá 5 lần -> phải gửi mã mới

// email -> { code, expiresAt, sentAt, attempts }
const otpStore = new Map();

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function cleanExpired() {
  const now = Date.now();
  for (const [k, v] of otpStore) {
    if (v.expiresAt < now) otpStore.delete(k);
  }
}

function getSmtpConfig() {
  // Ưu tiên biến SMTP_* tổng quát; fallback sang biến Gmail cũ (mặc định smtp.gmail.com:587)
  const user = process.env.SMTP_USER || process.env.GMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;
  const host = process.env.SMTP_HOST || (process.env.GMAIL_USER ? 'smtp.gmail.com' : '');
  if (!host || !user || !pass) return null;
  return {
    host,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true' || parseInt(process.env.SMTP_PORT || '587', 10) === 465,
    auth: { user, pass }
  };
}

function getFromAddress() {
  return process.env.SMTP_FROM || process.env.SMTP_USER || process.env.GMAIL_USER;
}

function isSmtpConfigured() {
  return !!getSmtpConfig();
}

function getTransporter() {
  const cfg = getSmtpConfig();
  if (!cfg) return null;
  return nodemailer.createTransport(cfg);
}

async function sendOtpEmail(email, code) {
  const transporter = getTransporter();
  if (!transporter) {
    return { ok: false, error: 'Server chưa cấu hình SMTP (SMTP_HOST / SMTP_USER / SMTP_PASS)' };
  }
  try {
    await transporter.sendMail({
      from: `"AdVision" <${getFromAddress()}>`,
      to: email,
      subject: `${code} là mã đăng nhập AdVision của bạn`,
      text: [
        `Mã xác thực của bạn: ${code}`,
        ``,
        `Mã có hiệu lực trong 5 phút. Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.`
      ].join('\n'),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #e5e2d9;border-radius:16px">
          <h2 style="margin:0 0 8px;color:#1F1E1D">Đăng nhập AdVision</h2>
          <p style="color:#6E6D69;font-size:14px">Mã xác thực của bạn là:</p>
          <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#DA7756;margin:12px 0">${code}</div>
          <p style="color:#6E6D69;font-size:12px">Mã có hiệu lực trong 5 phút. Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.</p>
        </div>`
    });
    return { ok: true };
  } catch (err) {
    console.error('[Auth] Lỗi gửi email OTP:', err.message);
    return { ok: false, error: 'Gửi email thất bại: ' + err.message };
  }
}

// ---------------------------------------------------------------------------
// POST /api/auth/send-otp
// ---------------------------------------------------------------------------
router.post('/send-otp', async (req, res) => {
  cleanExpired();
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Địa chỉ email không hợp lệ' });
  }

  const prev = otpStore.get(email);
  if (prev && Date.now() - prev.sentAt < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((RESEND_COOLDOWN_MS - (Date.now() - prev.sentAt)) / 1000);
    return res.status(429).json({ error: `Vui lòng đợi ${wait}s trước khi gửi lại mã` });
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  otpStore.set(email, { code, expiresAt: Date.now() + OTP_TTL_MS, sentAt: Date.now(), attempts: 0 });

  const out = { success: true, message: `Đã gửi mã 6 số tới ${email}` };

  // Dev mode (chạy local, chưa cấu hình SMTP): bỏ qua SMTP, echo mã về client
  // để test luồng đăng nhập. Trên Vercel production luôn bắt buộc gửi email thật.
  if (!process.env.VERCEL && !isSmtpConfigured()) {
    out.devCode = code;
    out.message = `DEV MODE: mã OTP là ${code} (chưa cấu hình Gmail)`;
    return res.json(out);
  }

  const sent = await sendOtpEmail(email, code);
  if (!sent.ok) {
    otpStore.delete(email);
    return res.status(502).json({ error: sent.error });
  }

  // Local có cấu hình Gmail nhưng không phải Vercel vẫn echo mã để tiện test
  if (!process.env.VERCEL) out.devCode = code;
  res.json(out);
});

// ---------------------------------------------------------------------------
// POST /api/auth/verify-otp
// ---------------------------------------------------------------------------
router.post('/verify-otp', (req, res) => {
  cleanExpired();
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();

  const record = otpStore.get(email);
  if (!record) {
    return res.status(400).json({ error: 'Chưa có mã nào được gửi cho email này. Hãy bấm "Lấy mã" trước.' });
  }
  if (record.expiresAt < Date.now()) {
    otpStore.delete(email);
    return res.status(400).json({ error: 'Mã đã hết hạn. Hãy gửi mã mới.' });
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    otpStore.delete(email);
    return res.status(429).json({ error: 'Sai quá nhiều lần. Hãy gửi mã mới.' });
  }
  if (record.code !== code) {
    record.attempts += 1;
    return res.status(400).json({ error: `Mã không đúng (còn ${MAX_ATTEMPTS - record.attempts} lần thử)` });
  }

  otpStore.delete(email); // mã dùng 1 lần
  const localPart = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
  res.json({
    success: true,
    user: {
      // Canonical id theo email — trùng với id phía client (sidebar.js canonicalUserId)
      // để cùng email đăng nhập Google hay Gmail OTP đều về một tài khoản.
      id: 'u-' + email,
      name: localPart ? localPart.charAt(0).toUpperCase() + localPart.slice(1) : 'Bạn',
      email,
      provider: 'gmail',
      signedInAt: Date.now()
    }
  });
});

module.exports = router;
