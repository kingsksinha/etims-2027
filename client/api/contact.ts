import { createHash, randomBytes, randomInt } from 'node:crypto';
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
): Promise<{ open: boolean; message?: string; config?: any; revision?: string }> {
  if (hasCloudConfig() !== 'kv') return { open: true };
  try {
    const raw = await kvRequest(`/get/${encodeURIComponent(KV_SITE_CONFIG_KEY)}`);
    if (raw?.result === null) return { open: true, revision: '' };
    const cfg = typeof raw.result === 'string' ? JSON.parse(raw.result) : raw.result;
    if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) throw new Error('Invalid CMS configuration');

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
    return { open: true, config: cfg, revision: raw.result };
  } catch {
    throw new Error('Could not load portal settings');
  }
}

const RATE_LIMIT_MAP = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMITS: Record<string, number> = {
  POST: 10,
  GET: 60,
  PATCH: 20,
};

function getClientIp(req: any): string {
  const realIp = typeof req.headers?.['x-real-ip'] === 'string' ? req.headers['x-real-ip'] : '';
  const fwd = req.headers?.['x-forwarded-for'];
  const first = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : '';
  return (realIp || first || req.socket?.remoteAddress || 'unknown').trim();
}

async function checkRateLimit(req: any): Promise<{ allowed: boolean; retryAfter: number }> {
  const method = String(req.method || 'GET').toUpperCase();
  const limit = RATE_LIMITS[method] ?? 60;
  const ip = getClientIp(req);
  const windowSec = 60;

  if (hasCloudConfig() === 'kv') {
    const kvRateKey = `etims2027:ratelimit:contact:${ip}:${method}`;
    try {
      const countRes = await kvRequest(`/incr/${encodeURIComponent(kvRateKey)}`, { method: 'POST' });
      const count = Number(countRes?.result || 1);
      if (count === 1) {
        await kvRequest(`/expire/${encodeURIComponent(kvRateKey)}/${windowSec}`, { method: 'POST' }).catch(() => {});
      }
      if (count > limit) {
        const ttlRes = await kvRequest(`/ttl/${encodeURIComponent(kvRateKey)}`).catch(() => ({ result: windowSec }));
        const retryAfter = typeof ttlRes?.result === 'number' && ttlRes.result > 0 ? ttlRes.result : windowSec;
        console.warn('[api/contact rate-limit]', { ip, method, limit, retryAfter });
        return { allowed: false, retryAfter };
      }
      return { allowed: true, retryAfter: 0 };
    } catch {
      // Fall back to in-memory limiter if KV is temporarily unreachable
    }
  }

  const key = `${ip}:${method}`;
  const now = Date.now();
  const windowMs = windowSec * 1000;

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
  const reply = await res.json();
  if (!reply || reply.error || !('result' in reply)) throw new Error('KV command failed');
  return reply;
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

// Defaults match client/src/utils/constants.ts. The CMS overrides prices by index.
const tariffs = [
  { category: 'Faculty / Academicians', badge: 'Faculty Delegate', earlyFee: 2500, regularFee: 3000 },
  { category: 'Industry Professionals', badge: 'Corporate / Industry', earlyFee: 3500, regularFee: 4000 },
  { category: 'Research Scholars / PG', badge: 'PG & PhD Scholars', earlyFee: 1500, regularFee: 2000 },
  { category: 'UG Students', badge: 'Undergraduate', earlyFee: 800, regularFee: 1000 },
  { category: 'Non-presenting Co-author / Attendee', badge: 'Attendee / Co-author', earlyFee: 500, regularFee: 500 },
];

const MONTH_INDEX: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

function parseDeadlineToIsoDate(raw: string): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const match = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, '0');
    const month = MONTH_INDEX[match[2].toLowerCase()];
    const year = match[3];
    if (month) return `${year}-${month}-${day}`;
  }
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  }
  return null;
}

function isEarlyBirdActive(earlyDeadline: string): boolean {
  const iso = parseDeadlineToIsoDate(earlyDeadline);
  if (!iso) return true;
  const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return todayIst <= iso;
}

function quote(category: string, cfg: any = {}) {
  const index = tariffs.findIndex(t => t.category === category);
  const base = tariffs[index];
  if (!base) return null;
  const early = cfg.feeTierMode === 'early' || (cfg.feeTierMode !== 'regular' &&
    isEarlyBirdActive(String(cfg.earlyDeadline || '').trim() || '20 June 2027'));
  const field = early ? 'earlyFee' : 'regularFee';
  const override = cfg.categories?.[index]?.[field];
  const price = typeof override === 'number' && override >= 0 ? override : base[field];
  return { category, badge: base.badge, feeAmount: '₹ ' + price.toLocaleString('en-IN') };
}

// All checks precede MSET. Only the successful writer consumes the verified OTP.
const insertScript = `
  if (redis.call('GET', KEYS[1]) or '') ~= ARGV[1] then return 'retry' end
  if (redis.call('GET', KEYS[3]) or '') ~= ARGV[2] then return 'config' end
  local otp = redis.call('GET', KEYS[2])
  if not otp or cjson.decode(otp).verifiedAt ~= ARGV[3] then return 'expired' end
  -- The caller parsed and checked this exact array. Preserve legacy JSON bytes.
  local items = ARGV[1] == '' and '' or string.match(ARGV[1], '^%s*%[(.*)%]%s*$')
  if not items then return 'invalid' end
  local suffix = string.find(items, '%S') and (',' .. items) or ''
  local writes = {KEYS[1], '[' .. ARGV[4] .. suffix .. ']'}
  for i=4,#KEYS do
    if redis.call('EXISTS', KEYS[i]) == 1 then return 'occupied' end
    table.insert(writes, KEYS[i])
    table.insert(writes, ARGV[i+1])
  end
  redis.call('MSET', unpack(writes))
  redis.call('DEL', KEYS[2])
  return 'saved'
`;

// A dashboard grant is valid only for the authenticated email and the selected
// pass. The same atomic insert that stores the paper consumes this separate key.
function paperGrantKey(email:string, id:string, token:string) {
  const digest=createHash('sha256').update(JSON.stringify([email.trim().toLowerCase(),id,token])).digest('hex');
  return 'etims2027:paper_grant:'+digest;
}

function stayKey(email:string, id:string, token:string) {
  const digest=createHash('sha256').update(JSON.stringify([email.trim().toLowerCase(),id,token])).digest('hex');
  return 'etims2027:stay_grant:'+digest;
}

async function dashboardGrant(email:string,id:string,kind:'paper'|'stay') {
  const token=kind+'_'+randomBytes(32).toString('hex');
  const key=kind==='paper' ? paperGrantKey(email,id,token) : stayKey(email,id,token);
  const value=JSON.stringify({verifiedAt:new Date().toISOString()});
  const {result}=await kvRequest('/',{
    method:'POST',body:JSON.stringify(['SET',key,value,'EX',900])
  });
  return result==='OK' || result===true ? token : undefined;
}

async function commit(req: any, res: any, kind: 'delegate' | 'submission',
  record: any, files: Record<string, unknown>, revision?: string) {
  const registration = kind === 'delegate';
  const key = registration ? KV_DELEGATES_KEY : KV_SUBMISSIONS_KEY;
  const field = registration ? 'delegateId' : 'trackingId';
  const email = record.email.toLowerCase();
  const token = String(req.body.emailVerificationToken).trim();
  const provider = hasCloudConfig();
  if (!provider && (process.env.VERCEL || process.env.NODE_ENV === 'production')) {
    return res.status(503).json({ success: false, message: 'Storage unavailable. Please retry later.' });
  }
  // The same verified form may be retried after a lost HTTP response.
  const requestHash = createHash('sha256').update(JSON.stringify({
    ...req.body, delegateId: registration ? undefined : record.trackingId,
    registeredAt: undefined, submittedAt: undefined,
  })).digest('hex');
  const reply = (item: any, status: number, confirmationSent?: boolean) => {
    const safe = { ...item };
    delete safe.requestHash;
    delete safe.submittedIp;
    return res.status(status).json({ success: true, cloudSynced: Boolean(provider), confirmationSent, [kind]: safe });
  };
  for (let attempt = 0; attempt < 12; attempt++) {
    const raw = provider === 'kv' ? (await kvRequest('/get/' + encodeURIComponent(key))).result : null;
    const table = registration ? 'etims_delegates' : 'etims_submissions';
    const rows: any[] = provider === 'kv' ? (raw === null ? [] : JSON.parse(raw)) : await listKvArray(key, table);
    if (!Array.isArray(rows)) throw new Error('Invalid record collection');
    const prior = rows.find(row => row.requestHash === requestHash);
    if (prior) return reply(prior, 200);
    if (registration) {
      if (record.utrNumber && rows.some(row => String(row.utrNumber || '').trim().toUpperCase() === record.utrNumber)) {
        return res.status(409).json({ success: false, code: 'DUPLICATE_UTR', message: 'This UTR is already registered. Contact the Secretariat for assistance.' });
      }
      const prefix = 'ETIMS27-' + record.badge.split(' ')[0].slice(0, 3).toUpperCase() + '-';
      const used = new Set(rows.map(row => row.delegateId));
      const start = randomInt(9000);
      let offset = 0;
      while (offset < 9000 && used.has(prefix + (1000 + (start + offset) % 9000))) offset++;
      if (offset === 9000) throw new Error('Pass ID range full');
      record.delegateId = prefix + (1000 + (start + offset) % 9000);
    } else if (rows.some(row => row.trackingId === record.trackingId)) {
      return res.status(409).json({ success: false, message: 'Tracking ID already exists.' });
    }
    const grant = !registration && provider==='kv' && /^paper_[a-f0-9]{64}$/.test(token);
    const verificationKey = grant ? paperGrantKey(email,record.trackingId,token) : 'etims2027:otp:'+email;
    let check:{ok:boolean;verifiedAt?:string};
    if(grant){
      const {result}=await kvRequest('/get/'+encodeURIComponent(verificationKey));
      const verifiedAt=(typeof result==='string'?JSON.parse(result):result)?.verifiedAt;
      check={ok:typeof verifiedAt==='string',verifiedAt};
    } else {
      check=await verifyAndConsumeRegistrationToken(email, token, provider === 'kv');
    }
    if (!check.ok) {
      // A competing identical request may have just consumed the token.
      if (provider === 'kv') {
        const saved = (await listKvArray(key, table)).find(row => row.requestHash === requestHash);
        if (saved) return reply(saved, 200);
      }
      return res.status(403).json({ success: false, code: 'EMAIL_NOT_VERIFIED', message: 'Email verification expired or invalid. Please verify your email again.' });
    }
    if (registration) record.emailVerifiedAt = check.verifiedAt;
    if (provider === 'kv') {
      record.requestHash = requestHash;
      const keys = [key, verificationKey, KV_SITE_CONFIG_KEY,
        ...Object.keys(files).map(name => 'etims2027:' + name + ':' + record[field])];
      const command = ['EVAL', insertScript, keys.length, ...keys, raw ?? '', revision,
        check.verifiedAt, JSON.stringify(record), ...Object.values(files).map(value => JSON.stringify(value))];
      const { result } = await kvRequest('/', { method: 'POST', body: JSON.stringify(command) });
      if (result === 'occupied' && !registration) {
        return res.status(409).json({ success: false, message: 'A file already exists for this pass. Contact the Secretariat.' });
      }
      if (result === 'retry' || result === 'expired' || result === 'occupied') {
        await new Promise(resolve => setTimeout(resolve, randomInt(5, 55)));
        continue;
      }
      if (result === 'config') return res.status(409).json({ success: false, message: 'Conference settings changed. Refresh and check the current terms before retrying.' });
      if (result !== 'saved') throw new Error('Unexpected storage response');
    } else if (provider === 'supabase') {
      await supabaseRequest(table, { method: 'POST', body: JSON.stringify(record) });
    }
    const sent = await sendConfirmationEmail(registration ? 'registration' : 'submission', record);
    return reply(record, 201, sent);
  }
  return res.status(503).json({ success: false, message: 'Server busy. Retry with the same details.' });
}

function validBase64(value: string) {
  return value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

// A replacement is tied to the latest rejection and the verified owner's email.
// The previous upload is kept separately for finance reconciliation.
async function resubmitProof(body:any, id:string, rows:any[], owner:any, res:any) {
  const email = String(owner.email).trim().toLowerCase();
  const utr = String(body.utrNumber || '').trim().toUpperCase();
  const payer = String(body.payerName || '').trim();
  const fileData = String(body.fileData || '');
  const fileMimeType = String(body.fileMimeType || '');
  const fileName = String(body.fileName || 'proof').slice(0,120);
  const fail=(status:number,message:string)=>res.status(status).json({success:false,message});
  if (hasCloudConfig() !== 'kv' || id !== owner.delegateId) return fail(400,'Use your delegate pass ID.');
  if (!/^[A-Z0-9]{12}$/.test(utr)||payer.length<2||payer.length>120||fileData.length>2800000||
    !validBase64(fileData)||!['image/png','image/jpeg','image/webp','application/pdf'].includes(fileMimeType))
    return fail(400,'Check the payer, 12-character reference and proof (JPEG, PNG, WebP or PDF up to 2 MB).');
  const hash=createHash('sha256').update(JSON.stringify([id,body.token,utr,payer,fileData])).digest('hex');
  if(owner.correctionHash===hash)return res.status(200).json({success:true});
  if(!owner.rejectionReason||owner.utrVerified||owner.paymentVersion!==body.paymentVersion||/desk|cash/i.test(owner.paymentMode))
    return fail(409,'Payment status changed. Look up your pass again.');
  const check=await verifyAndConsumeRegistrationToken(email,String(body.token||''),true);
  if(!check.ok)return fail(403,'Verification expired. Look up your pass again.');
  if(rows.some(row=>row.delegateId!==id&&String(row.utrNumber||'').trim().toUpperCase()===utr))
    return fail(409,'This transaction reference belongs to another registration.');
  const raw=(await kvRequest('/get/'+encodeURIComponent(KV_DELEGATES_KEY))).result;
  if(!raw||JSON.stringify(JSON.parse(raw))!==JSON.stringify(rows))return fail(409,'Records changed. Please retry.');
  const at=new Date().toISOString();
  const proofKey='etims2027:payment_proof:'+id;
  const archive=proofKey+':revision:'+owner.paymentVersion;
  owner.paymentHistory=[...(owner.paymentHistory||[]),{at,action:'Proof resubmitted',by:email,reference:utr,
    previousPayer:owner.payerName,previousProof:owner.hasPaymentProof?archive:undefined}];
  Object.assign(owner,{correctionHash:hash,utrNumber:utr,payerName:payer,hasPaymentProof:true,paymentProofName:fileName,
    rejectionReason:undefined,paymentVersion:owner.paymentVersion+1});
  const script=`
    if redis.call('GET',KEYS[1]) ~= ARGV[1] then return 0 end
    local otp=redis.call('GET',KEYS[2])
    if not otp or cjson.decode(otp).verifiedAt ~= ARGV[2] then return 0 end
    local old=redis.call('GET',KEYS[3])
    if old then
      if redis.call('EXISTS',KEYS[4])==1 then return 0 end
      redis.call('MSET',KEYS[1],ARGV[3],KEYS[3],ARGV[4],KEYS[4],old)
    else
      redis.call('MSET',KEYS[1],ARGV[3],KEYS[3],ARGV[4])
    end
    redis.call('DEL',KEYS[2])
    return 1
  `;
  const command=['EVAL',script,4,KV_DELEGATES_KEY,'etims2027:otp:'+email,proofKey,archive,raw,check.verifiedAt,
    JSON.stringify(rows),JSON.stringify({fileData,fileMimeType,fileName,uploadedAt:at})];
  const {result}=await kvRequest('/',{method:'POST',body:JSON.stringify(command)});
  if(result!==1)return fail(409,'The record changed. Please retry.');
  return res.status(200).json({success:true});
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
    const tariff = quote(body.category, portalStatus.config);
    if (!tariff || tariff.feeAmount !== body.feeAmount) {
      return res.status(409).json({ success: false, code: 'FEE_CHANGED', message: 'Registration fee changed. Refresh to review the fee. If already paid, contact the Secretariat before paying again.' });
    }
    const desk = body.paymentMode === 'Payment at NSIT Registration Desk';
    if (!desk && (!['UPI QR Transfer', 'Institutional NEFT / RTGS'].includes(body.paymentMode) ||
        typeof body.payerName !== 'string' || body.payerName.trim().length < 2 || !String(body.utrNumber || '').trim())) {
      return res.status(400).json({ success: false, message: 'Select a valid payment mode and provide the payer name and UTR for electronic transfers.' });
    }
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const institution = String(body.institution || '').trim();

    const phone = String(body.phone || '').trim();
    if (!fullName || !email.includes('@') || !institution) {
      res.status(400).json({ success: false, message: 'Missing required delegate fields.' });
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      res.status(400).json({ success: false, message: 'Phone number must be exactly 10 digits.' });
      return;
    }

    const utrRaw = !desk && body.utrNumber ? String(body.utrNumber).trim().toUpperCase() : undefined;
    if (utrRaw && !/^[A-Z0-9]{12}$/.test(utrRaw)) {
      res.status(400).json({ success: false, message: 'UTR must be an exact 12-character alphanumeric code.' });
      return;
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
      if (!ALLOWED_PROOF_MIMES.has(proofMime) || !validBase64(proofBase64)) {
        res.status(400).json({ success: false, message: 'Unsupported payment proof file type.' });
        return;
      }
      if (proofBase64.length > 2_800_000) {
        res.status(413).json({ success: false, message: 'Payment proof exceeds 2 MB limit.' });
        return;
      }
    }

    const rawPhoto =
      typeof body.photoDataUrl === 'string' ? body.photoDataUrl.replace(/\s+/g, '') : '';
    const regexPassed = /^data:image\/(jpeg|jpg|png);base64,[A-Za-z0-9+/=\s]+$/i.test(rawPhoto);
    if (rawPhoto && /^data:image\/webp/i.test(rawPhoto)) {
      res.status(400).json({ success: false, message: 'Photo must be JPEG or PNG' });
      return;
    }
    if (rawPhoto && rawPhoto.length > 200_000) {
      res.status(413).json({ success: false, message: 'Compressed delegate photo exceeds size limit.' });
      return;
    }
    if (rawPhoto && (!regexPassed || !validBase64(rawPhoto.split(',')[1]))) {
      res.status(400).json({ success: false, message: 'Photo must be JPEG or PNG' });
      return;
    }
    const photoDataUrl = rawPhoto;

    const record = {
      ...tariff,
      fullName,
      email,
      phone: body.phone ? String(body.phone).trim() : '',
      institution,
      presentationType: tariff.category === 'Non-presenting Co-author / Attendee'
        ? 'Attendee Observer' : String(body.presentationType || ''),
      paymentMode: String(body.paymentMode || ''),
      utrNumber: utrRaw,
      payerName: !desk && body.payerName ? String(body.payerName).trim().slice(0, 120) : undefined,
      hasPaymentProof: Boolean(proofBase64),
      paymentProofName: proofBase64 ? proofName || 'payment-proof' : undefined,
      hasPhoto: Boolean(photoDataUrl),
      photoDataUrl: provider === 'kv' ? undefined : photoDataUrl || undefined,
      submittedIp: getClientIp(req),
      registeredAtIso: new Date().toISOString(),
      registeredAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      utrVerified: false,
      emailVerified: true,
    };
    const files: Record<string, unknown> = {};
    if (photoDataUrl) files.delegate_photo = { photoDataUrl };
    if (proofBase64) files.payment_proof = {
      fileName: proofName || 'payment-proof', fileMimeType: proofMime,
      fileData: proofBase64, uploadedAt: new Date().toISOString(),
    };
    return commit(req, res, 'delegate', record, files, portalStatus.revision);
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
            correctionRequested:Boolean(found.rejectionReason),
            proofChanged:Boolean(found.correctionHash),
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
    const coAuthors=body.coAuthors??[];
    if(!Array.isArray(coAuthors) || coAuthors.length>20 || coAuthors.some(n=>typeof n!=='string'||!n.trim()||n.length>120||/[\r\n]/.test(n))){
      return res.status(400).json({success:false,message:'Enter up to 20 co-author names, each up to 120 characters.'});
    }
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

    const fileDataRaw = typeof body.fileData === 'string' ? body.fileData.trim() : '';
    const cleanBase64 = fileDataRaw.includes('base64,')
      ? fileDataRaw.split('base64,')[1] || ''
      : fileDataRaw;
    if (!cleanBase64 || cleanBase64.length < 100 || !validBase64(cleanBase64)) {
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
      ...(coAuthors.length ? {coAuthors:coAuthors.map(n=>n.trim())}:{}),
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
      submittedAt: new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }),
      reviewStatus: 'Submitted',
    };
    return commit(req, res, 'submission', record, {
      file: { fileName, fileMimeType, fileData: cleanBase64 },
    }, portalStatus.revision);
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

function publicCertificate(d:any) {
  const cert=d?.certificate;
  if(!cert?.id || cert.revokedAt || !d.utrVerified) return null;
  return {id:cert.id,...(cert.templateId ? {templateId:cert.templateId}:{}),fullName:cert.fullName,institution:cert.institution,issuedAt:cert.issuedAt};
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'private, no-store');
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

  const rate = await checkRateLimit(req);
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
  if (resource === 'accommodation' && req.method === 'POST') {
    res.setHeader('Cache-Control','no-store');
    const {delegateId, email, token, requested} = req.body || {};
    if (typeof requested !== 'boolean' || typeof delegateId !== 'string' || typeof email !== 'string' ||
        typeof token !== 'string' || !/^stay_[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({success:false,message:'Choose Yes or No from My ETIMS.'});
    }
    if (hasCloudConfig() !== 'kv') return res.status(503).json({success:false});
    const expired=()=>res.status(403).json({success:false,message:'Please sign in again to update your request.'});
    const key=stayKey(email,delegateId,token);
    try {
      if (!(await kvRequest('/get/'+encodeURIComponent(key))).result) return expired();
      // Recheck the pass grant and write only if the delegate list is still current.
      const script=`
        if redis.call('EXISTS', KEYS[2]) == 0 then return -1 end
        if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
        redis.call('SET', KEYS[1], ARGV[2])
        return 1`;
      for (let attempt=0; attempt<3; attempt++) {
        const raw=(await kvRequest('/get/'+encodeURIComponent(KV_DELEGATES_KEY))).result;
        const rows=JSON.parse(raw);
        const owner=rows.find((d:any)=>d.delegateId===delegateId &&
          String(d.email).trim().toLowerCase()===email.trim().toLowerCase());
        if (!owner) return expired();
        owner.accommodationRequested=requested;
        const command=['EVAL',script,2,KV_DELEGATES_KEY,key,raw,JSON.stringify(rows)];
        const {result}=await kvRequest('/',{method:'POST',body:JSON.stringify(command)});
        if (result===1) return res.status(200).json({success:true,requested});
        if (result===-1) return expired();
      }
      return res.status(409).json({success:false,message:'Records changed. Please try again.'});
    } catch {
      return res.status(503).json({success:false,message:'Unable to save your preference. Please try again.'});
    }
  }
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

  if(resource==='certificate-template' && req.method==='GET'){
    const id=getQueryParam(req,'id');
    if(!/^[a-f0-9]{32}$/.test(id)) return res.status(400).json({success:false});
    try {
      const {result}=await kvRequest('/get/'+encodeURIComponent('etims2027:certificate_template:'+id));
      const template=typeof result==='string'?JSON.parse(result):result;
      return res.status(template?200:404).json({success:!!template,template});
    } catch { return res.status(503).json({success:false}); }
  }
  if (resource === 'certificate' && req.method === 'GET') {
    const id=getQueryParam(req,'id').trim().toUpperCase();
    if(!/^ET27-[A-F0-9]{32}$/.test(id)) return res.status(400).json({success:false});
    if(!hasCloudConfig())return res.status(503).json({success:false});
    try {
      const delegates=await listKvArray(KV_DELEGATES_KEY,'etims_delegates');
      const certificate=publicCertificate(delegates.find(d=>d.certificate?.id===id));
      return res.status(certificate?200:404).json({success:!!certificate,certificate});
    } catch {
      return res.status(503).json({success:false});
    }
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
          correctionRequested:Boolean(match.rejectionReason),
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

      if (action === 'resubmit_proof') {
        await resubmitProof(body,delegateId,all,found,res);
        return;
      }
      const dashboard = body.purpose === 'dashboard';
      const otpScopeKey = (dashboard?'DASHBOARD:':'') + (hasValidId ? delegateId : 'EMAIL:'+emailQuery);

      if (action === 'send_otp') {
        const purpose = dashboard || body.purpose === 'lookup' ? 'lookup' : 'submission';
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
        const verifyRes = await verifyPrefillOtp(String(found.email), otpScopeKey, String(body.otp || ''), dashboard);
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
          rejectionReason:d.rejectionReason,
          proofChanged:Boolean(d.correctionHash),
          paymentVersion:d.paymentVersion,
          utrVerified: Boolean(d.utrVerified),
          utrVerifiedAt: d.utrVerifiedAt ? String(d.utrVerifiedAt) : undefined,
          registeredAt: String(d.registeredAt || ''),
        });
        const matchingList = hasValidId
          ? [found]
          : all.filter((d: any) => String(d?.email || '').trim().toLowerCase() === emailQuery);
        if(dashboard){
          const papers = await listKvArray(KV_SUBMISSIONS_KEY,'etims_submissions').catch(()=>null);
          const delegates = await Promise.all(matchingList.map(async (d:any)=>{
            const paper=papers?.find(s=>s.trackingId===d.delegateId &&
              String(s.email||'').trim().toLowerCase()===String(d.email).trim().toLowerCase());
            const [submissionGrant, photoRaw, stayGrant] = await Promise.all([
              papers && !paper && hasCloudConfig()==='kv'
                ? dashboardGrant(d.email,d.delegateId,'paper').catch(()=>undefined)
                : Promise.resolve(undefined),
              // Older registrations can have a stored portrait without a hasPhoto flag.
              !d.photoDataUrl && d.delegateId && hasCloudConfig()==='kv'
                ? kvRequest('/get/' + encodeURIComponent('etims2027:delegate_photo:' + d.delegateId)).catch(()=>null)
                : Promise.resolve(null),
              hasCloudConfig()==='kv' ? dashboardGrant(d.email,d.delegateId,'stay').catch(()=>undefined) : undefined,
            ]);
            let photoDataUrl: string | undefined = typeof d.photoDataUrl === 'string' ? d.photoDataUrl : undefined;
            if (!photoDataUrl && photoRaw?.result) {
              try {
                const parsedPhoto = typeof photoRaw.result === 'string' ? JSON.parse(photoRaw.result) : photoRaw.result;
                if (typeof parsedPhoto?.photoDataUrl === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(parsedPhoto.photoDataUrl)) {
                  photoDataUrl = parsedPhoto.photoDataUrl;
                }
              } catch {}
            }
            return {...mapDelegate(d),submissionGrant,photoDataUrl,stayGrant,
              accommodationRequested:typeof d.accommodationRequested==='boolean' ? d.accommodationRequested : undefined,
              certificate:publicCertificate(d),paper:paper?{...(Array.isArray(paper.coAuthors)?{coAuthors:paper.coAuthors}:{}),title:paper.paperTitle,track:paper.trackTitle,status:paper.reviewStatus||'Submitted'}:null};
          }));
          return res.status(200).json({success:true,delegates,papersUnavailable:papers===null});
        }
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
