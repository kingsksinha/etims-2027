import crypto from 'node:crypto';

const LOCAL_OTP_STORE = new Map<string, { value: any; expiresAt: number }>();
const LOCAL_RATE_LIMIT = new Map<string, { count: number; resetAt: number }>();

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

function hasKvConfig(): boolean {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

function hasMailProvider(): boolean {
  return Boolean(process.env.BREVO_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim());
}

function isDemoMode(): boolean {
  const flag = process.env.OTP_DEMO_MODE?.trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return !hasMailProvider();
}

function extractSenderEmail(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim();
}

async function sendEmailViaProvider(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
  timeoutMs?: number;
}): Promise<{ ok: boolean; status: number; provider: 'brevo' | 'resend' | 'none' }> {
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const signal = params.timeoutMs ? AbortSignal.timeout(params.timeoutMs) : undefined;

  if (brevoKey) {
    const senderRaw =
      process.env.BREVO_SENDER_EMAIL?.trim() ||
      process.env.OTP_FROM_EMAIL?.trim() ||
      'noreply@nsiterp.in';
    const senderEmail = extractSenderEmail(senderRaw);
    const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'ETIMS 2027';

    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: params.to }],
        ...(params.replyTo ? { replyTo: { email: params.replyTo } } : {}),
        subject: params.subject,
        htmlContent: params.html,
      }),
      signal,
    });
    return { ok: res.ok, status: res.status, provider: 'brevo' };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const fromEmail = process.env.OTP_FROM_EMAIL?.trim() || 'ETIMS 2027 <noreply@nsiterp.in>';
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
        subject: params.subject,
        html: params.html,
      }),
      signal,
    });
    return { ok: res.ok, status: res.status, provider: 'resend' };
  }

  return { ok: false, status: 0, provider: 'none' };
}

function getOtpPepper(): string {
  const pepper = process.env.OTP_PEPPER?.trim();
  if (pepper) return pepper;
  if (isProductionEnv() && !isDemoMode()) {
    throw new Error('OTP_PEPPER environment variable is required in production.');
  }
  return 'etims2027-demo-otp-pepper-set-OTP_PEPPER-for-prod';
}

function getClientIp(req: any): string {
  const realIp = typeof req.headers?.['x-real-ip'] === 'string' ? req.headers['x-real-ip'] : '';
  const fwd = req.headers?.['x-forwarded-for'];
  const first = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : '';
  return (realIp || first || req.socket?.remoteAddress || 'unknown').trim();
}

async function kvRequest(path: string, init?: { method?: string; body?: string }): Promise<any> {
  const baseUrl = process.env.KV_REST_API_URL?.replace(/\/$/, '');
  const token = process.env.KV_REST_API_TOKEN;
  if (!baseUrl || !token) return null;

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) throw new Error(`KV error ${res.status}`);
  return res.json();
}

async function getOtpRecord(key: string): Promise<{ record: any; remainingTtlSec: number } | null> {
  if (!hasKvConfig()) {
    const entry = LOCAL_OTP_STORE.get(key);
    if (!entry || Date.now() >= entry.expiresAt) {
      LOCAL_OTP_STORE.delete(key);
      return null;
    }
    const rem = Math.max(1, Math.ceil((entry.expiresAt - Date.now()) / 1000));
    return { record: entry.value, remainingTtlSec: rem };
  }

  const [data, ttlRes] = await Promise.all([
    kvRequest(`/get/${encodeURIComponent(key)}`),
    kvRequest(`/ttl/${encodeURIComponent(key)}`).catch(() => ({ result: 300 })),
  ]);
  if (!data?.result) return null;
  const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
  const ttl = typeof ttlRes?.result === 'number' && ttlRes.result > 0 ? ttlRes.result : 300;
  return { record: parsed, remainingTtlSec: ttl };
}

async function setOtpRecord(key: string, value: any, ttlSec: number): Promise<void> {
  if (!hasKvConfig()) {
    LOCAL_OTP_STORE.set(key, { value, expiresAt: Date.now() + ttlSec * 1000 });
    return;
  }
  await kvRequest(`/set/${encodeURIComponent(key)}?EX=${Math.max(1, Math.floor(ttlSec))}`, {
    method: 'POST',
    body: JSON.stringify(value),
  });
}

async function deleteOtpRecord(key: string): Promise<void> {
  if (!hasKvConfig()) {
    LOCAL_OTP_STORE.delete(key);
    return;
  }
  await kvRequest(`/del/${encodeURIComponent(key)}`, { method: 'POST' }).catch(() => {});
}

async function checkAndIncrementRateLimit(
  key: string,
  maxCount: number,
  windowSec: number
): Promise<{ allowed: boolean; retryAfter: number }> {
  const now = Date.now();

  if (!hasKvConfig()) {
    const entry = LOCAL_RATE_LIMIT.get(key);
    if (!entry || now >= entry.resetAt) {
      LOCAL_RATE_LIMIT.set(key, { count: 1, resetAt: now + windowSec * 1000 });
      return { allowed: true, retryAfter: 0 };
    }
    if (entry.count >= maxCount) {
      return { allowed: false, retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
    entry.count += 1;
    return { allowed: true, retryAfter: 0 };
  }

  const countRes = await kvRequest(`/incr/${encodeURIComponent(key)}`, { method: 'POST' });
  const count = Number(countRes?.result || 1);
  if (count === 1) {
    await kvRequest(`/expire/${encodeURIComponent(key)}/${windowSec}`, { method: 'POST' });
  }
  if (count > maxCount) {
    const ttlRes = await kvRequest(`/ttl/${encodeURIComponent(key)}`).catch(() => ({ result: windowSec }));
    const retryAfter = typeof ttlRes?.result === 'number' && ttlRes.result > 0 ? ttlRes.result : windowSec;
    return { allowed: false, retryAfter };
  }
  return { allowed: true, retryAfter: 0 };
}

function hashOtp(otp: string, email: string, pepper: string): string {
  return crypto.createHash('sha256').update(`${otp}${email}${pepper}`).digest('hex');
}

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export async function verifyAndConsumeRegistrationToken(
  verifiedEmail: string,
  token: string,
  deferConsumption = false
): Promise<{ ok: boolean; verifiedAt?: string }> {
  const email = verifiedEmail.trim().toLowerCase();
  if (!email || !token) return { ok: false };

  let pepper = '';
  try {
    pepper = getOtpPepper();
  } catch {
    return { ok: false };
  }

  const otpKey = `etims2027:otp:${email}`;
  const stored = await getOtpRecord(otpKey);
  if (!stored?.record || stored.record.verified !== true || typeof stored.record.verifiedAt !== 'string') {
    return { ok: false };
  }

  const expectedToken = crypto
    .createHmac('sha256', pepper)
    .update(`${email}${stored.record.verifiedAt}`)
    .digest('hex');

  if (!safeCompareHex(token.trim(), expectedToken)) {
    return { ok: false };
  }

  if (!deferConsumption) await deleteOtpRecord(otpKey);
  return { ok: true, verifiedAt: stored.record.verifiedAt };
}

function buildOtpEmailHtml(otp: string, purpose: 'registration' | 'submission' | 'lookup' | 'dashboard' = 'registration'): string {
  const actionLine =
    purpose === 'dashboard' ? 'Use this six-digit code to access My ETIMS, including your payment, manuscript and attendance details. This code expires in five minutes.' :
    purpose === 'submission'
      ? 'Use the 6-digit verification code below to verify your email address and complete your manuscript submission for <strong>ETIMS 2027</strong>:'
      : purpose === 'lookup'
      ? 'Use the 6-digit verification code below to verify your email address and view your delegate pass, payment status, and fee receipt for <strong>ETIMS 2027</strong>:'
      : 'Use the 6-digit verification code below to verify your email address and proceed to delegate fee payment for <strong>ETIMS 2027</strong>:';
  const ignoreNoun =
    purpose === 'dashboard' ? 'dashboard sign-in' :
    purpose === 'submission'
      ? 'manuscript submission'
      : purpose === 'lookup'
      ? 'pass & receipt lookup'
      : 'registration';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 10px;background:#F5F1EB;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E0D6;border-radius:16px;overflow:hidden;">
    <div style="background:#551126;border-bottom:4px solid #D7AC53;padding:25px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#F3D993;font-weight:700;">
        ETIMS 2027 &bull; NSIT Bihta, Patna
      </div>
      <h1 style="margin:6px 0 0;font:bold 26px/1.2 Georgia,serif;">Email Verification Code</h1>
    </div>
    <div style="padding:24px;">
      <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#57534E;">
        ${actionLine}
      </p>
      <div style="margin:20px 0;padding:16px;background:#FAF8F5;border:1px dashed #BF982E;border-radius:12px;text-align:center;">
        <span style="font-family:Consolas,monospace;font-size:32px;font-weight:900;letter-spacing:5px;color:#7B1123;">
          ${otp}
        </span>
      </div>
      <p style="margin:0;font-size:13px;color:#57534E;">
        <strong>Valid for 5 minutes.</strong> Do not share this code with anyone. If you did not request this ${ignoreNoun}, you can safely ignore this email.
      </p>
    </div>
    <div style="background:#FAF8F5;border-top:1px solid #E7E0D6;padding:14px 24px;font-size:12px;color:#57534E;">
      Organizing Secretariat: Dr. Atif Hussain &bull; etims2027@nsiterp.in &bull; +91 83402 58426
    </div>
  </div>
</body>
</html>`;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendConfirmationEmail(
  type: 'registration' | 'submission',
  data: Record<string, any>
): Promise<boolean> {
  try {
    const toEmail = String(data?.email || '').trim().toLowerCase();
    if (!toEmail || !toEmail.includes('@')) return false;

    const subject =
      type === 'registration'
        ? 'Thank You for Registering — ETIMS 2027'
        : 'Paper Submitted — ETIMS 2027';

    const html =
      type === 'registration'
        ? `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 10px;background:#F5F1EB;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E0D6;border-radius:16px;overflow:hidden;">
    <div style="background:#551126;border-bottom:4px solid #D7AC53;padding:25px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#F3D993;font-weight:700;">
        ETIMS 2027 &bull; NSIT Bihta, Patna
      </div>
      <h1 style="margin:6px 0 0;font:bold 26px/1.2 Georgia,serif;">Your registration is confirmed</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;color:#44403C;">
      <p style="margin:0 0 12px;">Dear <strong>${escapeHtml(data.fullName || 'Delegate')}</strong>,</p>
      <p style="margin:0 0 14px;">Welcome to <strong>ETIMS 2027</strong>. Keep your pass ID handy for paper submission and check-in.</p>
      <p style="margin:0 0 16px;">${/desk|cash/i.test(String(data.paymentMode)) ? 'Please pay at the NSIT registration desk. Your receipt will be available after payment is confirmed.' : 'The finance team will check your payment and email your receipt after verification.'}</p>
      <div style="background:#FAF8F5;border:1px solid #BF982E;border-radius:12px;padding:16px;margin-bottom:16px;">
        <div style="font-size:12px;text-transform:uppercase;color:#715519;font-weight:700;">Delegate Pass ID</div>
        <div style="font-family:Consolas,monospace;font-size:20px;font-weight:900;color:#7B1123;margin:4px 0 10px;">${escapeHtml(data.delegateId)}</div>
        <div style="font-size:13px;"><strong>Category:</strong> ${escapeHtml(data.category)}</div>
        <div style="font-size:13px;"><strong>Tariff:</strong> ${escapeHtml(data.feeAmount)}</div>
        <div style="font-size:13px;"><strong>Payment Ref / UTR:</strong> ${escapeHtml(data.utrNumber || data.paymentMode || 'Desk')}</div>
      </div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 12px;">
        <tr><td align="center" bgcolor="#7B1123" style="border-radius:9px;mso-padding-alt:13px 20px;">
          <a href="https://etims--2027.vercel.app/dashboard" style="display:inline-block;padding:13px 20px;color:#FFFFFF;font-size:15px;font-weight:700;line-height:20px;text-decoration:none;">My ETIMS Dashboard</a>
        </td></tr>
      </table>
      <p style="margin:0 0 18px;font-size:13px;text-align:center;color:#57534E;">Enter your registered email or pass ID, then use the code sent to your email to access your pass, payment status and documents.</p>
      <p style="margin:0;font-size:13px;color:#57534E;">
        <strong>Venue:</strong> Netaji Subhas Institute of Technology (NSIT), Amhara, Bihta, Patna, Bihar &bull; <strong>Dates:</strong> 23–24 July 2027 (tentative).
      </p>
    </div>
    <div style="background:#FAF8F5;border-top:1px solid #E7E0D6;padding:14px 24px;font-size:12px;color:#57534E;">
      Organizing Secretariat: Dr. Atif Hussain &bull; etims2027@nsiterp.in &bull; +91 83402 58426
    </div>
  </div>
</body>
</html>`
        : `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 10px;background:#F5F1EB;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E0D6;border-radius:16px;overflow:hidden;">
    <div style="background:#551126;border-bottom:4px solid #D7AC53;padding:25px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#F3D993;font-weight:700;">
        ETIMS 2027 &bull; Technical Program Committee
      </div>
      <h1 style="margin:6px 0 0;font:bold 26px/1.2 Georgia,serif;">We received your manuscript</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;color:#44403C;">
      <p style="margin:0 0 12px;">Dear <strong>${escapeHtml(data.authorName || 'Author')}</strong>,</p>
      <p style="margin:0 0 16px;">Your paper is in the ETIMS 2027 review queue. Use the tracking ID below to follow its progress.</p>
      <div style="background:#FAF8F5;border:1px solid #BF982E;border-radius:12px;padding:16px;margin-bottom:16px;">
        <div style="font-size:12px;text-transform:uppercase;color:#715519;font-weight:700;">Tracking ID</div>
        <div style="font-family:Consolas,monospace;font-size:20px;font-weight:900;color:#7B1123;margin:4px 0 10px;">${escapeHtml(data.trackingId)}</div>
        <div style="font-size:13px;"><strong>Paper Title:</strong> ${escapeHtml(data.paperTitle)}</div>
        <div style="font-size:13px;"><strong>Track:</strong> ${escapeHtml(data.trackTitle)}</div>
      </div>
      <p style="margin:0;font-size:13px;color:#57534E;">
        <a href="https://etims--2027.vercel.app/submission?tab=status#paper-tools" style="display:inline-block;background:#72172e;color:white;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:bold">Track my paper</a> &nbsp; <a style="color:#72172e" href="https://etims--2027.vercel.app/dates">Review timeline</a>
      </p>
    </div>
    <div style="background:#FAF8F5;border-top:1px solid #E7E0D6;padding:14px 24px;font-size:12px;color:#57534E;">
      Technical Secretariat: Dr. Atif Hussain &bull; etims2027@nsiterp.in &bull; +91 83402 58426
    </div>
  </div>
</body>
</html>`;

    if (!hasMailProvider()) {
      if (!isProductionEnv()) {
        console.info(`[DEV CONFIRMATION EMAIL] type=${type} to=${toEmail} subject="${subject}"`);
      }
      return false;
    }

    const mailRes = await sendEmailViaProvider({
      to: toEmail,
      subject,
      html,
      timeoutMs: 4000,
    });

    if (!mailRes.ok) {
      console.warn(`[sendConfirmationEmail] ${mailRes.provider} returned ${mailRes.status} for ${type}`);
    }
    return mailRes.ok;
  } catch (err: any) {
    console.warn('[sendConfirmationEmail error]', err?.message || err);
    return false;
  }
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, message: 'Method Not Allowed' });
    return;
  }

  let pepper = '';
  try {
    pepper = getOtpPepper();
  } catch {
    res.status(503).json({
      success: false,
      message: 'Verification service unavailable. Contact secretariat.',
    });
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const action = String(body.action || '').trim().toLowerCase();
  const email = String(body.email || '').trim().toLowerCase();

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    return;
  }

  const otpKey = `etims2027:otp:${email}`;

  try {
    if (action === 'send') {
      const ip = getClientIp(req);
      const [ipLimit, existing] = await Promise.all([
        checkAndIncrementRateLimit(`etims2027:otp:ip:${ip}`, 10, 15 * 60),
        getOtpRecord(otpKey),
      ]);
      if (!ipLimit.allowed) {
        res.setHeader('Retry-After', String(ipLimit.retryAfter));
        res.status(429).json({
          success: false,
          message: 'Too many verification requests from this network. Please try again later.',
          retryAfter: ipLimit.retryAfter,
        });
        return;
      }

      if (existing?.record?.sentAt) {
        const elapsedSec = Math.floor((Date.now() - Number(existing.record.sentAt)) / 1000);
        if (elapsedSec < 30) {
          const waitSec = 30 - elapsedSec;
          res.setHeader('Retry-After', String(waitSec));
          res.status(429).json({
            success: false,
            message: `Please wait ${waitSec}s before requesting a new code.`,
            retryAfter: waitSec,
          });
          return;
        }
      }

      const emailLimit = await checkAndIncrementRateLimit(`etims2027:otp:ratelimit:${email}`, 3, 15 * 60);
      if (!emailLimit.allowed) {
        res.setHeader('Retry-After', String(emailLimit.retryAfter));
        res.status(429).json({
          success: false,
          message: 'Maximum OTP requests reached for this email. Try again in 15 minutes.',
          retryAfter: emailLimit.retryAfter,
        });
        return;
      }

      const demoMode = isDemoMode();
      const mailConfigured = hasMailProvider();
      if (!demoMode && !mailConfigured && isProductionEnv()) {
        res.status(503).json({
          success: false,
          message: 'Verification service unavailable. Contact secretariat.',
        });
        return;
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const hash = hashOtp(otp, email, pepper);
      const otpPayload = {
        hash,
        sentAt: Date.now(),
        attempts: 0,
        verified: false,
      };

      if (demoMode) {
        await setOtpRecord(otpKey, otpPayload, 300);
        res.status(200).json({
          success: true,
          expiresIn: 300,
          cooldown: 30,
          demoMode: true,
          demoOtp: otp,
        });
        return;
      }

      if (!mailConfigured) {
        await setOtpRecord(otpKey, otpPayload, 300);
        console.info(`[DEV OTP] ${email} -> ${otp}`);
        res.status(200).json({ success: true, expiresIn: 300, cooldown: 30 });
        return;
      }

      const purpose = body?.purpose === 'submission' ? 'submission' : 'registration';
      const [, mailRes] = await Promise.all([
        setOtpRecord(otpKey, otpPayload, 300),
        sendEmailViaProvider({
          to: email,
          subject:
            purpose === 'submission'
              ? 'ETIMS 2027 — Your Manuscript Submission Verification Code'
              : 'ETIMS 2027 — Your Registration Verification Code',
          html: buildOtpEmailHtml(otp, purpose),
        }),
      ]);

      if (!mailRes.ok) {
        await deleteOtpRecord(otpKey);
        console.error(`[api/otp ${mailRes.provider} error]`, mailRes.status);
        res.status(502).json({
          success: false,
          message: 'Unable to send verification email right now. Please contact etims2027@nsiterp.in.',
        });
        return;
      }

      res.status(200).json({ success: true, expiresIn: 300, cooldown: 30 });
      return;
    }

    if (action === 'verify') {
      const inputOtp = String(body.otp || '').trim();
      if (!/^\d{6}$/.test(inputOtp)) {
        res.status(400).json({ success: false, code: 'INVALID', message: 'Enter a valid 6-digit code.' });
        return;
      }

      const stored = await getOtpRecord(otpKey);
      if (!stored || !stored.record || typeof stored.record.hash !== 'string') {
        res.status(400).json({
          success: false,
          code: 'EXPIRED',
          message: 'Code expired. Request a new one.',
        });
        return;
      }

      const { record, remainingTtlSec } = stored;
      const currentAttempts = Number(record.attempts || 0);
      if (currentAttempts >= 5) {
        await deleteOtpRecord(otpKey);
        res.status(429).json({
          success: false,
          code: 'TOO_MANY_ATTEMPTS',
          message: 'Too many failed attempts. Please request a new code.',
        });
        return;
      }

      const inputHash = hashOtp(inputOtp, email, pepper);
      if (!safeCompareHex(inputHash, record.hash)) {
        const nextAttempts = currentAttempts + 1;
        if (nextAttempts >= 5) {
          await deleteOtpRecord(otpKey);
          res.status(429).json({
            success: false,
            code: 'TOO_MANY_ATTEMPTS',
            message: 'Too many failed attempts. Please request a new code.',
          });
          return;
        }
        await setOtpRecord(otpKey, { ...record, attempts: nextAttempts }, remainingTtlSec);
        const attemptsLeft = 5 - nextAttempts;
        res.status(400).json({
          success: false,
          code: 'INVALID',
          attemptsLeft,
          message: `Invalid code. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} remaining.`,
        });
        return;
      }

      const verifiedAt = new Date().toISOString();
      await setOtpRecord(otpKey, { ...record, verified: true, verifiedAt }, 900);
      const verificationToken = crypto
        .createHmac('sha256', pepper)
        .update(`${email}${verifiedAt}`)
        .digest('hex');

      res.status(200).json({ success: true, verificationToken });
      return;
    }

    res.status(400).json({ success: false, message: 'Invalid OTP action.' });
  } catch (err) {
    console.error('[api/otp error]', err);
    res.status(500).json({ success: false, message: 'Verification service error.' });
  }
}

function escapeInquiryHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPrefillOtp(
  emailRaw: string,
  delegateId: string,
  purpose: 'submission' | 'lookup' = 'submission'
): Promise<{ ok: boolean; status: number; message?: string; demoMode?: boolean; demoOtp?: string }> {
  // A live dashboard must never auto-fill a development code.
  if (delegateId.startsWith('DASHBOARD:') && isProductionEnv() &&
      (isDemoMode() || !hasMailProvider() || !process.env.OTP_PEPPER?.trim())) {
    return {ok:false,status:503,message:'Dashboard sign-in unavailable. Contact the secretariat.'};
  }
  const email = emailRaw.trim().toLowerCase();
  const pepper = getOtpPepper();
  const otpKey = `etims2027:prefill_otp:${delegateId.toUpperCase()}`;

  const emailLimit = await checkAndIncrementRateLimit(`etims2027:ratelimit:prefill:email:${email}`, 5, 900);
  if (!emailLimit.allowed) {
    return {
      ok: false,
      status: 429,
      message: 'Maximum OTP requests reached for this account. Try again in 15 minutes.',
    };
  }

  const demoMode = isDemoMode();
  const mailConfigured = hasMailProvider();
  if (!demoMode && !mailConfigured && isProductionEnv()) {
    return { ok: false, status: 503, message: 'Verification service unavailable. Contact secretariat.' };
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const hash = hashOtp(otp, email, pepper);
  const otpPayload = { hash, sentAt: Date.now(), attempts: 0, verified: false };

  if (demoMode) {
    await setOtpRecord(otpKey, otpPayload, 300);
    return { ok: true, status: 200, demoMode: true, demoOtp: otp };
  }
  if (!mailConfigured) {
    await setOtpRecord(otpKey, otpPayload, 300);
    console.info(`[DEV PREFILL OTP] ${delegateId} (${email}) -> ${otp}`);
    return { ok: true, status: 200 };
  }

  const [, mailRes] = await Promise.all([
    setOtpRecord(otpKey, otpPayload, 300),
    sendEmailViaProvider({
      to: email,
      subject:
        delegateId.startsWith('DASHBOARD:') ? 'ETIMS 2027 — Your dashboard sign-in code' :
        purpose === 'lookup'
          ? `ETIMS 2027 — Verify ${delegateId} Pass & Receipt Access`
          : `ETIMS 2027 — Verify ${delegateId} Auto-Fill Code`,
      html: buildOtpEmailHtml(otp, delegateId.startsWith('DASHBOARD:')?'dashboard':purpose),
    }),
  ]);
  if (!mailRes.ok) {
    await deleteOtpRecord(otpKey);
    return { ok: false, status: 502, message: 'Unable to send verification email right now.' };
  }
  return { ok: true, status: 200 };
}

export async function verifyPrefillOtp(
  emailRaw: string,
  delegateId: string,
  inputOtpRaw: string,
  dashboardOnly = false
): Promise<{ ok: boolean; status: number; message?: string; verificationToken?: string }> {
  const email = emailRaw.trim().toLowerCase();
  const inputOtp = inputOtpRaw.trim();
  if (!/^\d{6}$/.test(inputOtp)) {
    return { ok: false, status: 400, message: 'Enter a valid 6-digit code.' };
  }

  const pepper = getOtpPepper();
  const otpKey = `etims2027:prefill_otp:${delegateId.toUpperCase()}`;
  const stored = await getOtpRecord(otpKey);
  if (!stored || !stored.record || typeof stored.record.hash !== 'string') {
    return { ok: false, status: 400, message: 'Code expired. Request a new one.' };
  }

  const { record, remainingTtlSec } = stored;
  const currentAttempts = Number(record.attempts || 0);
  if (currentAttempts >= 5) {
    await deleteOtpRecord(otpKey);
    return { ok: false, status: 429, message: 'Too many failed attempts. Please request a new code.' };
  }

  const inputHash = hashOtp(inputOtp, email, pepper);
  if (!safeCompareHex(inputHash, record.hash)) {
    const nextAttempts = currentAttempts + 1;
    if (nextAttempts >= 5) {
      await deleteOtpRecord(otpKey);
      return { ok: false, status: 429, message: 'Too many failed attempts. Please request a new code.' };
    }
    await setOtpRecord(otpKey, { ...record, attempts: nextAttempts }, remainingTtlSec);
    const left = 5 - nextAttempts;
    return { ok: false, status: 400, message: `Invalid code. ${left} attempt${left === 1 ? '' : 's'} remaining.` };
  }

  if (dashboardOnly) {
    // Redeem only the code that was verified, without changing registration tokens.
    const consume = "local v=redis.call('GET',KEYS[1]); if v and cjson.decode(v).hash==ARGV[1] then return redis.call('DEL',KEYS[1]) end; return 0";
    const consumed = hasKvConfig()
      ? (await kvRequest('/',{method:'POST',body:JSON.stringify(['EVAL',consume,1,otpKey,inputHash])}))?.result === 1
      : LOCAL_OTP_STORE.get(otpKey)?.value.hash === inputHash && LOCAL_OTP_STORE.delete(otpKey);
    if (!consumed) return {ok:false,status:400,message:'Code expired. Request a new one.'};
    return {ok:true,status:200};
  }
  const verifiedAt = new Date().toISOString();
  const verificationToken = crypto
    .createHmac('sha256', pepper)
    .update(`${email}${verifiedAt}`)
    .digest('hex');

  await Promise.all([
    deleteOtpRecord(otpKey),
    setOtpRecord(`etims2027:otp:${email}`, { verified: true, verifiedAt }, 900),
  ]);
  return { ok: true, status: 200, verificationToken };
}

export async function sendInquiryEmails(inquiry: {
  ticketId: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<{ secretariatSent: boolean; userAckSent: boolean }> {
  if (!hasMailProvider()) {
    return { secretariatSent: false, userAckSent: false };
  }

  const secretariatTo = extractSenderEmail(
    process.env.INQUIRY_TO_EMAIL?.trim() ||
      process.env.BREVO_SENDER_EMAIL?.trim() ||
      'etims2027@gmail.com'
  );
  const safeTicket = escapeInquiryHtml(inquiry.ticketId);
  const safeName = escapeInquiryHtml(inquiry.name);
  const safeEmail = escapeInquiryHtml(inquiry.email);
  const safePhone = escapeInquiryHtml(inquiry.phone || 'Not provided');
  const safeSubject = escapeInquiryHtml(inquiry.subject || 'General Conference Inquiry');
  const safeMsg = escapeInquiryHtml(inquiry.message).replace(/\n/g, '<br/>');

  const secretariatHtml = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#FAF8F5;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E0D6;border-radius:16px;overflow:hidden;">
    <div style="background:#7B1123;padding:18px 24px;border-bottom:3px solid #BF982E;color:#FFFFFF;">
      <div style="font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#F3D993;font-weight:700;">ETIMS 2027 &bull; New Desk Inquiry</div>
      <h1 style="margin:4px 0 0;font-size:18px;font-weight:800;">${safeSubject}</h1>
    </div>
    <div style="padding:20px 24px;font-size:13.5px;line-height:1.6;">
      <div style="background:#FAF8F5;border:1px solid #BF982E;border-radius:10px;padding:12px 14px;margin-bottom:16px;">
        <div><strong>Ticket ID:</strong> <span style="font-family:Consolas,monospace;color:#7B1123;font-weight:700;">${safeTicket}</span></div>
        <div><strong>From:</strong> ${safeName} (&lt;${safeEmail}&gt;)</div>
        <div><strong>Phone:</strong> ${safePhone}</div>
      </div>
      <div style="font-size:11px;text-transform:uppercase;color:#78716C;font-weight:700;margin-bottom:6px;">Message</div>
      <div style="background:#FAF8F5;border-radius:10px;padding:14px;color:#1C1917;">${safeMsg}</div>
    </div>
  </div>
</body></html>`;

  const ackHtml = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#FAF8F5;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E0D6;border-radius:16px;overflow:hidden;">
    <div style="background:#7B1123;padding:18px 24px;border-bottom:3px solid #BF982E;color:#FFFFFF;">
      <div style="font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#F3D993;font-weight:700;">ETIMS 2027 &bull; Convenor Secretariat Desk</div>
      <h1 style="margin:4px 0 0;font-size:18px;font-weight:800;">Inquiry Received (${safeTicket})</h1>
    </div>
    <div style="padding:20px 24px;font-size:14px;line-height:1.6;color:#44403C;">
      <p style="margin:0 0 12px;">Dear <strong>${safeName}</strong>,</p>
      <p style="margin:0 0 14px;">Thank you for contacting the <strong>ETIMS 2027 Organizing Secretariat</strong> at NSIT Bihta, Patna. Your message has been logged and our team will respond shortly.</p>
      <div style="background:#FAF8F5;border-left:4px solid #BF982E;padding:12px 14px;border-radius:0 8px 8px 0;margin-bottom:14px;">
        <strong>Ticket Reference:</strong> <span style="font-family:Consolas,monospace;color:#7B1123;font-weight:700;">${safeTicket}</span><br/>
        <strong>Subject:</strong> ${safeSubject}
      </div>
      <p style="margin:0;font-size:12px;color:#78716C;">Organizing Secretariat: Dr. Atif Hussain &bull; etims2027@nsiterp.in &bull; +91 83402 58426</p>
    </div>
  </div>
</body></html>`;

  const [secRes, ackRes] = await Promise.all([
    sendEmailViaProvider({
      to: secretariatTo,
      replyTo: inquiry.email.trim(),
      subject: `[ETIMS 2027 Inquiry] ${inquiry.subject?.trim() || 'General'} (${inquiry.ticketId})`,
      html: secretariatHtml,
      timeoutMs: 4000,
    }).catch(() => ({ ok: false })),
    sendEmailViaProvider({
      to: inquiry.email.trim().toLowerCase(),
      subject: `Inquiry Received (${inquiry.ticketId}) — ETIMS 2027 Secretariat`,
      html: ackHtml,
      timeoutMs: 4000,
    }).catch(() => ({ ok: false })),
  ]);

  return { secretariatSent: Boolean(secRes.ok), userAckSent: Boolean(ackRes.ok) };
}
