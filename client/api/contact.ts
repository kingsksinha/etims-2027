const KV_KEY = 'etims2027:delegates';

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

function getAdminSecret(): string {
  return process.env.ADMIN_API_SECRET || 'ETIMS@2027';
}

function isAuthorizedAdmin(req: any): boolean {
  const header = req.headers?.['x-admin-secret'];
  const provided = Array.isArray(header) ? header[0] : header;
  return typeof provided === 'string' && provided === getAdminSecret();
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

async function listDelegates(): Promise<any[]> {
  const provider = hasCloudConfig();
  if (provider === 'kv') {
    const data = await kvRequest(`/get/${encodeURIComponent(KV_KEY)}`);
    if (!data?.result) return [];
    const parsed = typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
    return Array.isArray(parsed) ? parsed : [];
  }
  if (provider === 'supabase') {
    const rows = await supabaseRequest('etims_delegates?select=*&order=created_at.desc&limit=200');
    return Array.isArray(rows) ? rows : [];
  }
  return [];
}

async function saveDelegate(record: any): Promise<void> {
  const provider = hasCloudConfig();
  if (provider === 'kv') {
    const existing = await listDelegates();
    const filtered = existing.filter((d) => d.delegateId !== record.delegateId);
    const updated = [record, ...filtered].slice(0, 500);
    await kvRequest(`/set/${encodeURIComponent(KV_KEY)}`, {
      method: 'POST',
      body: JSON.stringify(updated),
    });
    return;
  }
  if (provider === 'supabase') {
    await supabaseRequest('etims_delegates', {
      method: 'POST',
      body: JSON.stringify(record),
    });
  }
}

async function updateDelegateVerification(
  delegateId: string,
  utrVerified: boolean,
  utrVerifiedAt?: string
): Promise<any | null> {
  const provider = hasCloudConfig();
  if (provider === 'kv') {
    const existing = await listDelegates();
    let matched: any = null;
    const updated = existing.map((item) => {
      if (item.delegateId !== delegateId) return item;
      matched = { ...item, utrVerified, utrVerifiedAt };
      return matched;
    });
    if (matched) {
      await kvRequest(`/set/${encodeURIComponent(KV_KEY)}`, {
        method: 'POST',
        body: JSON.stringify(updated),
      });
    }
    return matched;
  }
  if (provider === 'supabase') {
    const rows = await supabaseRequest(
      `etims_delegates?delegateId=eq.${encodeURIComponent(delegateId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ utrVerified, utrVerifiedAt: utrVerifiedAt || null }),
      }
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  }
  return null;
}

async function handleRegistrations(req: any, res: any): Promise<void> {
  const provider = hasCloudConfig();

  if (req.method === 'POST') {
    const body = req.body || {};
    const delegateId = String(body.delegateId || '').trim();
    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim();
    const institution = String(body.institution || '').trim();

    if (!delegateId || !fullName || !email.includes('@') || !institution) {
      res.status(400).json({ success: false, message: 'Missing required delegate fields.' });
      return;
    }

    const utrRaw = body.utrNumber ? String(body.utrNumber).trim().toUpperCase() : undefined;
    if (utrRaw && !/^[A-Z0-9]{12}$/.test(utrRaw)) {
      res.status(400).json({ success: false, message: 'UTR must be an exact 12-character alphanumeric code.' });
      return;
    }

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
      registeredAt: String(body.registeredAt || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })),
      utrVerified: false,
    };

    if (!provider) {
      res.status(201).json({ success: true, cloudSynced: false, delegate: record });
      return;
    }

    await saveDelegate(record);
    res.status(201).json({ success: true, cloudSynced: true, delegate: record });
    return;
  }

  if (req.method === 'GET') {
    if (!provider) {
      res.status(200).json({ success: true, cloudSynced: false, delegates: [] });
      return;
    }

    const delegateIdQuery = getQueryParam(req, 'delegateId');
    if (delegateIdQuery) {
      const all = await listDelegates();
      const found = all.find((d) => d.delegateId === delegateIdQuery);
      res.status(200).json({
        success: true,
        cloudSynced: true,
        delegate: found
          ? {
              delegateId: found.delegateId,
              utrVerified: Boolean(found.utrVerified),
              utrVerifiedAt: found.utrVerifiedAt,
            }
          : null,
      });
      return;
    }

    if (!isAuthorizedAdmin(req)) {
      res.status(401).json({ success: false, message: 'Unauthorized Secretariat access.' });
      return;
    }

    const delegates = await listDelegates();
    res.status(200).json({ success: true, cloudSynced: true, delegates });
    return;
  }

  if (req.method === 'PATCH') {
    if (!isAuthorizedAdmin(req)) {
      res.status(401).json({ success: false, message: 'Unauthorized Secretariat access.' });
      return;
    }

    if (!provider) {
      res.status(200).json({ success: true, cloudSynced: false });
      return;
    }

    const { delegateId, utrVerified, utrVerifiedAt } = req.body || {};
    if (!delegateId || typeof utrVerified !== 'boolean') {
      res.status(400).json({ success: false, message: 'delegateId and utrVerified boolean required.' });
      return;
    }

    const updated = await updateDelegateVerification(
      String(delegateId).trim(),
      utrVerified,
      utrVerifiedAt ? String(utrVerifiedAt) : undefined
    );
    res.status(200).json({ success: true, cloudSynced: true, delegate: updated });
    return;
  }

  res.status(405).json({ success: false, message: 'Method Not Allowed' });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, X-Admin-Secret'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (getQueryParam(req, 'resource') === 'registrations') {
    try {
      await handleRegistrations(req, res);
    } catch (err) {
      console.error('[api/contact?resource=registrations error]', err);
      res.status(500).json({ success: false, message: 'Internal server error' });
    }
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ success: false, message: 'Method Not Allowed' });
    return;
  }

  const { name, email, phone, subject, message } = req.body || {};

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

  console.log('[ETIMS 2027 Inquiry Received via Vercel]', {
    name: name.trim(),
    email: email.trim(),
    phone: phone ? String(phone).trim() : null,
    subject: subject ? String(subject).trim() : null,
    message: message.trim(),
    timestamp: new Date().toISOString(),
  });

  res.status(201).json({
    success: true,
    message: 'Your inquiry has been successfully received by the Convenor Desk at NSIT Bihta, Patna.',
    timestamp: new Date().toISOString(),
  });
}
