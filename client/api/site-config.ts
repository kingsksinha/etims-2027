const KV_SITE_CONFIG_KEY = 'etims2027:site_config';

function hasKvConfig(): boolean {
  return Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (!hasKvConfig()) {
    return res.status(200).json({ success: true, config: null });
  }

  try {
    const baseUrl = process.env.KV_REST_API_URL!.replace(/\/$/, '');
    const token = process.env.KV_REST_API_TOKEN!;
    const kvRes = await fetch(`${baseUrl}/get/${encodeURIComponent(KV_SITE_CONFIG_KEY)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (!kvRes.ok) throw new Error('Configuration fetch failed');
    const data = await kvRes.json();
    if (data.error || !('result' in data)) throw new Error('Configuration unavailable');
    const config = data?.result
      ? typeof data.result === 'string'
        ? JSON.parse(data.result)
        : data.result
      : null;

    return res.status(200).json({ success: true, config });
  } catch (err: any) {
    console.error('[api/site-config error]', err?.message || err);
    return res.status(503).json({ success: false });
  }
}
