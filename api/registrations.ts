interface DelegateRecord {
  delegateId: string;
  fullName: string;
  email: string;
  phone?: string;
  institution: string;
  category: string;
  badge: string;
  feeAmount: string;
  presentationType: string;
  paymentMode: string;
  utrNumber?: string;
  registeredAt: string;
  utrVerified?: boolean;
  utrVerifiedAt?: string;
}

const KV_KEY = 'etims2027:delegates';

function getAdminSecret(): string {
  return process.env.ADMIN_API_SECRET || 'ETIMS@2027';
}

function isAuthorizedAdmin(req: any): boolean {
  const header = req.headers?.['x-admin-secret'];
  const provided = Array.isArray(header) ? header[0] : header;
  return typeof provided === 'string' && provided === getAdminSecret();
}

interface FetchOpts {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

// ── Cloud Storage Adapter (Vercel KV / Upstash Redis OR Supabase REST) ───────
async function kvRequest(path: string, init?: FetchOpts): Promise<any> {
  const baseUrl = process.env.KV_REST_API_URL?.replace(/\/$/, '');
  const token = process.env.KV_REST_API_TOKEN;
  if (!baseUrl || !token) return null;

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`KV error ${res.status}`);
  return res.json();
}

async function supabaseRequest(path: string, init?: FetchOpts): Promise<any> {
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
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Supabase error ${res.status}`);
  return res.json();
}

function hasCloudConfig(): 'kv' | 'supabase' | null {
  if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) return 'kv';
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) return 'supabase';
  return null;
}

async function listDelegates(): Promise<DelegateRecord[]> {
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

async function saveDelegate(record: DelegateRecord): Promise<void> {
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
): Promise<DelegateRecord | null> {
  const provider = hasCloudConfig();
  if (provider === 'kv') {
    const existing = await listDelegates();
    let matched: DelegateRecord | null = null;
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

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-Admin-Secret, X-Requested-With'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const provider = hasCloudConfig();

  try {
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

      const record: DelegateRecord = {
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

      const delegateIdQuery = req.query?.delegateId ? String(req.query.delegateId).trim() : '';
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
  } catch (err) {
    console.error('[api/registrations error]', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
}
