import {
  sendConfirmationEmail,
  sendInquiryEmails,
  sendPrefillOtp,
  verifyAndConsumeRegistrationToken,
  verifyPrefillOtp,
} from './otp.js';

function maskEmailHint(rawEmail: unknown): string {
  const email = String(rawEmail || '').trim().toLowerCase();
  const at = email.indexOf('@');
  if (at <= 0) return '';
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

const KV_DELEGATES_KEY = 'etims2027:delegates';
const KV_SUBMISSIONS_KEY = 'etims2027:submissions';
const KV_SITE_CONFIG_KEY = 'etims2027:site_config';

async function checkPortalOpen(
  portal: 'registration' | 'submission'
): Promise<{ open: boolean; message?: string }> {
  if (hasCloudConfig() !== 'kv') return { open: true };
  try {
    const raw = await kvRequest(`/get/${encodeURIComponent(KV_SITE_CONFIG_KEY)}`);
    if (!raw?.result) return { open: true };
    const cfg = typeof raw.result === 'string' ? JSON.parse(raw.result) : raw.result;
    if (!cfg || typeof cfg !== 'object') return { open: true };

    const mode = portal === 'registration' ? cfg.registrationMode : cfg.submissionMode;
    const openAt = portal === 'registration' ? cfg.registrationOpenAt : cfg.submissionOpenAt;
    const closeAt = portal === 'registration' ? cfg.registrationCloseAt : cfg.submissionCloseAt;
    const noun = portal === 'registration' ? 'Delegate registrations are' : 'Manuscript submissions are';

    if (mode === 'paused') {
      return { open: false, message: `${noun} temporarily paused by the conference secretariat.` };
    }
    if (mode === 'closed') {
      return { open: false, message: `${noun} closed for ETIMS 2027.` };
    }
    if (mode === 'auto') {
      const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      if (typeof openAt === 'string' && openAt && todayIst < openAt) {
        return { open: false, message: `${noun} scheduled to open on ${openAt}.` };
      }
      if (typeof closeAt === 'string' && closeAt && todayIst > closeAt) {
        return { open: false, message: `${noun} closed after ${closeAt}.` };
      }
    }
    return { open: true };
  } catch {
    return { open: true };
  }
}

const RATE_LIMIT_MAP = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMITS: Record<string, number> = {
  POST: 10,
  GET: 60,
  PATCH: 20,
};

function getClientIp(req: any): string {
  const fwd = req.headers?.['x-forwarded-for'];
  const first = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : '';
  return (first || req.socket?.remoteAddress || 'unknown').trim();
}

function checkRateLimit(req: any): { allowed: boolean; retryAfter: number } {
  const method = String(req.method || 'GET').toUpperCase();
  const limit = RATE_LIMITS[method] ?? 60;
  const ip = getClientIp(req);
  const key = `${ip}:${method}`;
  const now = Date.now();
  const windowMs = 60_000;

  // Lazy cleanup of expired entries
  if (RATE_LIMIT_MAP.size > 200) {
    for (const [k, v] of RATE_LIMIT_MAP.entries()) {
      if (now >= v.resetAt) RATE_LIMIT_MAP.delete(k);
    }
  }

  const existing = RATE_LIMIT_MAP.get(key);
  if (!existing || now >= existing.resetAt) {
    RATE_LIMIT_MAP.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }

  if (existing.count >= limit) {
    const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    console.warn('[api/contact rate-limit]', { ip, method, limit, retryAfter });
    return { allowed: false, retryAfter };
  }

  existing.count += 1;
  return { allowed: true, retryAfter: 0 };
}

function getQueryParam(req: any, key: string): string {
  const direct = req.query?.[key];
  if (typeof direct === 'string') return direct.trim();
  if (Array.isArray(direct) && typeof direct[0] === 'string') return direct[0].trim();
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return (url.searchParams.get(key) || '').trim();
  } catch {
    return '';
  }
}

function hasCloudConfig(): 'kv' | 'supabase' | null {
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) return 'kv';
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) return 'supabase';
  return null;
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

async function supabaseRequest(path: string, init?: { method?: string; body?: string }): Promise<any> {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !serviceKey) return null;

  const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
  });
  if (!res.ok) throw new Error(`Supabase error ${res.status}`);
  return res.json();
}

async function listKvArray(kvKey: string, supaTable: string): Promise<any[]> {
  const provider = hasCloudConfig();
  if (provider === 'kv') {
    const data = await kvRequest(`/get/${encodeURIComponent(kvKey)}`);
    if (!data?.result) return [];
    const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
    return Array.isArray(parsed) ? parsed : [];
  }
  if (provider === 'supabase') {
    const rows = await supabaseRequest(`${supaTable}?select=*&order=created_at.desc&limit=200`);
    return Array.isArray(rows) ? rows : [];
  }
  return [];
}

async function insertKvItemIfNew(
  kvKey: string,
  supaTable: string,
  idField: string,
  record: any
): Promise<{ conflict: boolean }> {
  const provider = hasCloudConfig();
  if (provider === 'kv') {
    const existing = await listKvArray(kvKey, supaTable);
    if (existing.some((d) => d[idField] === record[idField])) {
      return { conflict: true };
    }
    const updated = [record, ...existing].slice(0, 500);
    await kvRequest(`/set/${encodeURIComponent(kvKey)}`, {
      method: 'POST',
      body: JSON.stringify(updated),
    });
    return { conflict: false };
  }
  if (provider === 'supabase') {
    await supabaseRequest(supaTable, {
      method: 'POST',
      body: JSON.stringify(record),
    });
  }
  return { conflict: false };
}

async function handleRegistrations(req: any, res: any): Promise<void> {
  const provider = hasCloudConfig();

  if (req.method === 'POST') {
    const portalStatus = await checkPortalOpen('registration');
    if (!portalStatus.open) {
      res.status(403).json({ success: false, message: portalStatus.message });
      return;
    }
    const body = req.body || {};
    const delegateId = String(body.delegateId || '').trim();
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const institution = String(body.institution || '').trim();

    const phone = String(body.phone || '').trim();
    if (!delegateId || !fullName || !email.includes('@') || !institution) {
      res.status(400).json({ success: false, message: 'Missing required delegate fields.' });
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
      return;
    }

    const utrRaw = body.utrNumber ? String(body.utrNumber).trim().toUpperCase() : undefined;
    if (utrRaw && !/^[A-Z0-9]{12}$/.test(utrRaw)) {
      res.status(400).json({ success: false, message: 'UTR must be an exact 12-character alphanumeric code.' });
      return;
    }

    if (utrRaw && provider) {
      const existingDelegates = await listKvArray(KV_DELEGATES_KEY, 'etims_delegates');
      const dup = existingDelegates.find(
        (d: any) => String(d?.utrNumber || '').trim().toUpperCase() === utrRaw
      );
      if (dup) {
        res.status(409).json({
          success: false,
          code: 'DUPLICATE_UTR',
          message: `UTR ${utrRaw} is already registered with another delegate (${dup.delegateId || 'existing pass'}). If someone misused your UTR, please contact the Conference Secretariat.`,
        });
        return;
      }
    }

    const verifiedEmail = String(body.verifiedEmail || '').trim().toLowerCase();
    const emailVerificationToken = String(body.emailVerificationToken || '').trim();
    if (!verifiedEmail || !emailVerificationToken || email.toLowerCase() !== verifiedEmail) {
      res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email verification is required before registering.',
      });
      return;
    }

    const tokenCheck = await verifyAndConsumeRegistrationToken(verifiedEmail, emailVerificationToken);
    if (!tokenCheck.ok) {
      res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email verification expired or invalid. Please verify your email again.',
      });
      return;
    }

    const ALLOWED_PROOF_MIMES = new Set([
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'application/pdf',
    ]);
    const proofBase64 =
      typeof body.paymentProofData === 'string' ? body.paymentProofData.trim() : '';
    const proofMime =
      typeof body.paymentProofMimeType === 'string' ? body.paymentProofMimeType.trim().toLowerCase() : '';
    const proofName =
      typeof body.paymentProofName === 'string' ? body.paymentProofName.trim().slice(0, 120) : '';

    if (String(body.paymentMode || '').toUpperCase().includes('NEFT') && !proofBase64) {
      res.status(400).json({
        success: false,
        message: 'Payment screenshot / bank receipt is required for NEFT / RTGS transfers.',
      });
      return;
    }

    if (proofBase64) {
      if (!ALLOWED_PROOF_MIMES.has(proofMime)) {
        res.status(400).json({ success: false, message: 'Unsupported payment proof file type.' });
        return;
      }
      if (proofBase64.length > 2_800_000) {
        res.status(413).json({ success: false, message: 'Payment proof exceeds 2 MB limit.' });
        return;
      }
    }

    const receivedLength = typeof body.photoDataUrl === 'string' ? body.photoDataUrl.length : 0;
    const rawPhoto =
      typeof body.photoDataUrl === 'string' ? body.photoDataUrl.replace(/\s+/g, '') : '';
    const regexPassed = /^data:image\/(jpeg|jpg|png);base64,[A-Za-z0-9+/=\s]+$/i.test(rawPhoto);
    console.log('[registration photo]', {
      delegateId,
      receivedLength,
      afterStripLength: rawPhoto.length,
      prefix: rawPhoto.slice(0, 40),
      regexPassed,
    });
    if (receivedLength !== rawPhoto.length) {
      console.warn('[registration photo] characters stripped', {
        delegateId,
        receivedLength,
        afterStripLength: rawPhoto.length,
      });
    }
    if (rawPhoto && /^data:image\/webp/i.test(rawPhoto)) {
      res.status(400).json({ success: false, message: 'Photo must be JPEG or PNG' });
      return;
    }
    if (rawPhoto && rawPhoto.length > 200_000) {
      res.status(413).json({ success: false, message: 'Compressed delegate photo exceeds size limit.' });
      return;
    }
    if (rawPhoto && !regexPassed) {
      res.status(400).json({ success: false, message: 'Photo must be JPEG or PNG' });
      return;
    }
    const photoDataUrl = rawPhoto;

    const record = {
      delegateId,
      fullName,
      email,
      phone: body.phone ? String(body.phone).trim() : '',
      institution,
      category: String(body.category || 'Delegate'),
      badge: String(body.badge || 'Delegate'),
      feeAmount: String(body.feeAmount || ''),
      presentationType: String(body.presentationType || ''),
      paymentMode: String(body.paymentMode || ''),
      utrNumber: utrRaw,
      payerName: body.payerName ? String(body.payerName).trim().slice(0, 120) : undefined,
      hasPaymentProof: Boolean(proofBase64),
      paymentProofName: proofBase64 ? proofName || 'payment-proof' : undefined,
      hasPhoto: Boolean(photoDataUrl),
      photoDataUrl: photoDataUrl || undefined,
      submittedIp: getClientIp(req),
      registeredAt: String(body.registeredAt || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })),
      utrVerified: false,
      emailVerified: true,
      emailVerifiedAt: tokenCheck.verifiedAt,
    };

    if (!provider) {
      await sendConfirmationEmail('registration', record);
      res.status(201).json({ success: true, cloudSynced: false, delegate: record });
      return;
    }

    const { conflict } = await insertKvItemIfNew(KV_DELEGATES_KEY, 'etims_delegates', 'delegateId', record);
    if (conflict) {
      res.status(409).json({ success: false, message: 'Delegate ID already exists.' });
      return;
    }

    const postWrites: Promise<unknown>[] = [];
    if (photoDataUrl && provider === 'kv') {
      console.log('[photo kv write]', { delegateId, bytes: photoDataUrl.length });
      postWrites.push(
        kvRequest(`/set/${encodeURIComponent(`etims2027:delegate_photo:${delegateId}`)}`, {
          method: 'POST',
          body: JSON.stringify({ photoDataUrl }),
        })
      );
    }

    if (proofBase64 && provider === 'kv') {
      postWrites.push(
        kvRequest(`/set/${encodeURIComponent(`etims2027:payment_proof:${delegateId}`)}`, {
          method: 'POST',
          body: JSON.stringify({
            fileName: proofName || `${delegateId}-proof`,
            fileMimeType: proofMime,
            fileData: proofBase64,
            uploadedAt: new Date().toISOString(),
          }),
        })
      );
    }

    postWrites.push(sendConfirmationEmail('registration', record));
    await Promise.all(postWrites);
    res.status(201).json({ success: true, cloudSynced: true, delegate: record });
    return;
  }

  if (req.method === 'GET') {
    if (!provider) {
      res.status(200).json({ success: true, cloudSynced: false, delegate: null });
      return;
    }

    const delegateIdQuery = getQueryParam(req, 'delegateId').toUpperCase();
    if (!delegateIdQuery) {
      res.status(400).json({ success: false, message: 'delegateId query parameter is required.' });
      return;
    }

    const all = await listKvArray(KV_DELEGATES_KEY, 'etims_delegates');
    const found = all.find(
      (d) => String(d?.delegateId || '').trim().toUpperCase() === delegateIdQuery
    );
    res.status(200).json({
      success: true,
      cloudSynced: true,
      delegate: found
        ? {
            delegateId: found.delegateId,
            utrVerified: Boolean(found.utrVerified),
            utrVerifiedAt: found.utrVerifiedAt,
            maskedEmail: maskEmailHint(found.email),
          }
        : null,
    });
    return;
  }

  res.status(405).json({ success: false, message: 'Method Not Allowed' });
}

async function handleSubmissions(req: any, res: any): Promise<void> {
  const provider = hasCloudConfig();

  if (req.method === 'POST') {
    const portalStatus = await checkPortalOpen('submission');
    if (!portalStatus.open) {
      res.status(403).json({ success: false, message: portalStatus.message });
      return;
    }
    const body = req.body || {};
    const delegateId = String(body.delegateId || body.trackingId || '').trim().toUpperCase();
    const authorName = String(body.authorName || '').trim();
    const email = String(body.email || '').trim();
    const phone = String(body.phone || '').trim();
    const paperTitle = String(body.paperTitle || '').trim();
    const abstractText = String(body.abstract || '').trim();
    const abstractWords = abstractText ? abstractText.split(/\s+/).length : 0;

    if (!delegateId || !authorName || !email.includes('@') || !phone || !paperTitle || !abstractText) {
      res.status(400).json({ success: false, message: 'Missing required manuscript submission fields (including Delegate ID and Phone).' });
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
      return;
    }

    if (abstractWords < 150 || abstractWords > 250) {
      res.status(400).json({
        success: false,
        message: `Abstract must be between 150 and 250 words (received ${abstractWords}).`,
      });
      return;
    }

    if (provider) {
      const delegatesList = await listKvArray(KV_DELEGATES_KEY, 'etims_delegates');
      const registeredDelegate = delegatesList.find(
        (d: any) => String(d.delegateId || '').toUpperCase() === delegateId
      );
      if (!registeredDelegate) {
        res.status(403).json({
          success: false,
          code: 'REGISTRATION_REQUIRED',
          message: 'Valid Delegate Registration ID is required before submitting a paper. Please register first.',
        });
        return;
      }
      if (String(registeredDelegate.email || '').trim().toLowerCase() !== email.toLowerCase()) {
        res.status(403).json({
          success: false,
          code: 'REGISTRATION_EMAIL_MISMATCH',
          message: 'Email address must match the registered Delegate Pass ID.',
        });
        return;
      }
    }

    const trackingId = delegateId;

    const verifiedEmail = String(body.verifiedEmail || '').trim().toLowerCase();
    const emailVerificationToken = String(body.emailVerificationToken || '').trim();
    if (!verifiedEmail || !emailVerificationToken || email.toLowerCase() !== verifiedEmail) {
      res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email verification is required before submitting a manuscript.',
      });
      return;
    }

    const tokenCheck = await verifyAndConsumeRegistrationToken(verifiedEmail, emailVerificationToken);
    if (!tokenCheck.ok) {
      res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email verification expired or invalid. Please verify your email again.',
      });
      return;
    }

    const fileDataRaw = typeof body.fileData === 'string' ? body.fileData.trim() : '';
    const cleanBase64 = fileDataRaw.includes('base64,')
      ? fileDataRaw.split('base64,')[1] || ''
      : fileDataRaw;
    if (!cleanBase64 || cleanBase64.length < 100) {
      res.status(400).json({ success: false, message: 'Manuscript file (PDF or Word document) is required.' });
      return;
    }
    if (cleanBase64.length > 4_400_000) {
      res.status(413).json({ success: false, message: 'Uploaded file exceeds the 3 MB limit.' });
      return;
    }

    const fileName = String(body.fileName || `${trackingId}_Manuscript.pdf`).trim();
    const fileMimeType = String(body.fileMimeType || 'application/pdf').trim();

    const record = {
      trackingId,
      authorName,
      email,
      phone: body.phone ? String(body.phone).trim() : 'Not Provided',
      institution: String(body.institution || 'Independent Researcher').trim(),
      trackId: String(body.trackId || 'track-1').trim(),
      trackTitle: String(body.trackTitle || 'General Track').trim(),
      paperTitle,
      abstract: String(body.abstract || '').trim(),
      fileName,
      fileSize: String(body.fileSize || 'PDF').trim(),
      hasFile: Boolean(cleanBase64),
      submittedAt: String(body.submittedAt || new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })),
      reviewStatus: 'Submitted',
    };

    if (!provider) {
      await sendConfirmationEmail('submission', record);
      res.status(201).json({ success: true, cloudSynced: false, submission: record });
      return;
    }

    const { conflict } = await insertKvItemIfNew(KV_SUBMISSIONS_KEY, 'etims_submissions', 'trackingId', record);
    if (conflict) {
      res.status(409).json({ success: false, message: 'Tracking ID already exists.' });
      return;
    }

    if (cleanBase64 && provider === 'kv') {
      await kvRequest(`/set/${encodeURIComponent(`etims2027:file:${trackingId}`)}`, {
        method: 'POST',
        body: JSON.stringify({
          fileName,
          fileMimeType,
          fileData: cleanBase64,
        }),
      });
    }

    await sendConfirmationEmail('submission', record);
    res.status(201).json({ success: true, cloudSynced: true, submission: record });
    return;
  }

  if (req.method === 'GET') {
    if (!provider) {
      res.status(200).json({ success: true, cloudSynced: false, submission: null });
      return;
    }

    const trackingIdQuery = getQueryParam(req, 'trackingId');
    if (!trackingIdQuery) {
      res.status(400).json({ success: false, message: 'trackingId query parameter is required.' });
      return;
    }

    const all = await listKvArray(KV_SUBMISSIONS_KEY, 'etims_submissions');
    const qUpper = trackingIdQuery.toUpperCase();
    const found = all.find((s) => String(s.trackingId || '').toUpperCase() === qUpper);
    res.status(200).json({
      success: true,
      cloudSynced: true,
      submission: found
        ? {
            trackingId: found.trackingId,
            reviewStatus: found.reviewStatus || 'Submitted',
            paperTitle: found.paperTitle,
            trackTitle: found.trackTitle,
            authorName: found.authorName,
            submittedAt: found.submittedAt,
          }
        : null,
    });
    return;
  }

  res.status(405).json({ success: false, message: 'Method Not Allowed' });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const rate = checkRateLimit(req);
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfter));
    res.status(429).json({
      success: false,
      message: 'Rate limit exceeded. Try again shortly.',
      retryAfter: rate.retryAfter,
    });
    return;
  }

  const resource = getQueryParam(req, 'resource');
  if (resource === 'stats' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
    const provider = hasCloudConfig();
    if (!provider) {
      res.status(200).json({ success: true, delegatesCount: 0, submissionsCount: 0 });
      return;
    }
    try {
      const [delegates, submissions] = await Promise.all([
        listKvArray(KV_DELEGATES_KEY, 'etims_delegates'),
        listKvArray(KV_SUBMISSIONS_KEY, 'etims_submissions'),
      ]);
      res.status(200).json({
        success: true,
        delegatesCount: delegates.length,
        submissionsCount: submissions.length,
      });
    } catch {
      res.status(200).json({ success: true, delegatesCount: 0, submissionsCount: 0 });
    }
    return;
  }

  if (resource === 'verify' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    const rawId = getQueryParam(req, 'id').toUpperCase();
    if (!/^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(rawId)) {
      res.status(400).json({
        success: false,
        found: false,
        message: 'Invalid Pass ID format. Expected format like ETIMS27-FAC-4608.',
      });
      return;
    }
    const provider = hasCloudConfig();
    if (!provider) {
      res.status(503).json({
        success: false,
        found: false,
        message: 'Verification service is temporarily unavailable.',
      });
      return;
    }
    try {
      const delegates = await listKvArray(KV_DELEGATES_KEY, 'etims_delegates');
      const match = delegates.find(
        (d: any) => String(d?.delegateId || '').trim().toUpperCase() === rawId
      );
      if (!match) {
        res.status(404).json({
          success: false,
          found: false,
          message: 'No delegate credential found for this Pass ID.',
        });
        return;
      }
      res.status(200).json({
        success: true,
        found: true,
        credential: {
          delegateId: String(match.delegateId),
          fullName: String(match.fullName || ''),
          institution: String(match.institution || ''),
          category: String(match.category || ''),
          badge: String(match.badge || ''),
          presentationType: String(match.presentationType || ''),
          paymentMode: String(match.paymentMode || ''),
          utrVerified: Boolean(match.utrVerified),
          checkedInDay1: Boolean(match.checkedInDay1),
          checkedInDay2: Boolean(match.checkedInDay2),
          registeredAt: match.registeredAt ? String(match.registeredAt) : null,
        },
      });
    } catch (err) {
      console.error('[api/contact?resource=verify error]', err);
      res.status(500).json({ success: false, found: false, message: 'Internal server error' });
    }
    return;
  }

  if (resource === 'delegate-prefill' && req.method === 'POST') {
    const provider = hasCloudConfig();
    if (!provider) {
      res.status(503).json({ success: false, message: 'Cloud verification unavailable.' });
      return;
    }
    try {
      const body = req.body || {};
      const action = String(body.action || '').trim();
      const delegateId = String(body.delegateId || '').trim().toUpperCase();
      const emailQuery = String(body.email || '').trim().toLowerCase();

      const hasValidId = /^ETIMS27-[A-Z0-9]+-[0-9]{4}$/.test(delegateId);
      const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailQuery);
      if (!hasValidId && !hasValidEmail) {
        res.status(400).json({ success: false, message: 'Valid Delegate Pass ID or registered email is required.' });
        return;
      }

      const all = await listKvArray(KV_DELEGATES_KEY, 'etims_delegates');
      const found = hasValidId
        ? all.find((d: any) => String(d?.delegateId || '').trim().toUpperCase() === delegateId)
        : all.find((d: any) => String(d?.email || '').trim().toLowerCase() === emailQuery);
      if (!found || !found.email) {
        res.status(404).json({
          success: false,
          message: hasValidId ? 'Delegate Pass ID not found.' : 'No registration found for this email address.',
        });
        return;
      }

      const otpScopeKey = hasValidId ? delegateId : `EMAIL:${emailQuery}`;

      if (action === 'send_otp') {
        const purpose = body.purpose === 'lookup' ? 'lookup' : 'submission';
        const otpRes = await sendPrefillOtp(String(found.email), otpScopeKey, purpose);
        res.status(otpRes.status).json({
          success: otpRes.ok,
          maskedEmail: maskEmailHint(found.email),
          ...(otpRes.demoMode ? { demoMode: true, demoOtp: otpRes.demoOtp } : {}),
          ...(otpRes.message ? { message: otpRes.message } : {}),
        });
        return;
      }

      if (action === 'verify_otp') {
        const verifyRes = await verifyPrefillOtp(String(found.email), otpScopeKey, String(body.otp || ''));
        if (!verifyRes.ok) {
          res.status(verifyRes.status).json({ success: false, message: verifyRes.message });
          return;
        }
        const mapDelegate = (d: any) => ({
          delegateId: String(d.delegateId),
          fullName: String(d.fullName || ''),
          email: String(d.email || ''),
          phone: String(d.phone || ''),
          institution: String(d.institution || ''),
          category: String(d.category || ''),
          badge: String(d.badge || ''),
          feeAmount: String(d.feeAmount || ''),
          presentationType: String(d.presentationType || ''),
          paymentMode: String(d.paymentMode || ''),
          utrNumber: String(d.utrNumber || ''),
          utrVerified: Boolean(d.utrVerified),
          utrVerifiedAt: d.utrVerifiedAt ? String(d.utrVerifiedAt) : undefined,
          registeredAt: String(d.registeredAt || ''),
        });
        const matchingList = hasValidId
          ? [found]
          : all.filter((d: any) => String(d?.email || '').trim().toLowerCase() === emailQuery);
        res.status(200).json({
          success: true,
          verificationToken: verifyRes.verificationToken,
          delegate: mapDelegate(found),
          delegates: matchingList.map(mapDelegate),
        });
        return;
      }

      res.status(400).json({ success: false, message: 'Invalid action.' });
    } catch (err) {
      console.error('[api/contact?resource=delegate-prefill error]', err);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
    return;
  }

  if (resource === 'registrations') {
    try {
      await handleRegistrations(req, res);
    } catch (err) {
      console.error('[api/contact?resource=registrations error]', err);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
    return;
  }

  if (resource === 'submissions') {
    try {
      await handleSubmissions(req, res);
    } catch (err) {
      console.error('[api/contact?resource=submissions error]', err);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, message: 'Method Not Allowed' });
    return;
  }

  const { name, email, phone, subject, message, ticketId } = req.body || {};

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ success: false, message: 'Name is required' });
    return;
  }

  if (!email || typeof email !== 'string' || !email.includes('@')) {
    res.status(400).json({ success: false, message: 'Valid email is required' });
    return;
  }

  if (!message || typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ success: false, message: 'Message is required' });
    return;
  }

  const resolvedTicket =
    typeof ticketId === 'string' && ticketId.trim()
      ? ticketId.trim().slice(0, 40)
      : `ETIMS27-INQ-${Math.floor(1000 + Math.random() * 9000)}`;

  const emailResult = await sendInquiryEmails({
    ticketId: resolvedTicket,
    name: name.trim(),
    email: email.trim(),
    phone: phone ? String(phone).trim() : undefined,
    subject: subject ? String(subject).trim() : undefined,
    message: message.trim(),
  });

  console.log('[ETIMS 2027 Inquiry Received via Vercel]', {
    ticketId: resolvedTicket,
    name: name.trim(),
    email: email.trim(),
    phone: phone ? String(phone).trim() : null,
    subject: subject ? String(subject).trim() : null,
    ...emailResult,
    timestamp: new Date().toISOString(),
  });

  res.status(201).json({
    success: true,
    ticketId: resolvedTicket,
    ...emailResult,
    message: 'Your inquiry has been successfully received by the Convenor Desk at NSIT Bihta, Patna.',
    timestamp: new Date().toISOString(),
  });
}
