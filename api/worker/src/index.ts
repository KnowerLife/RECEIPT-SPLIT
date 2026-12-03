export interface Env {
  OFD_RU_API_TOKEN?: string;
  PROVERKACHEKA_TOKEN?: string;
  ALLOWED_ORIGINS?: string;
  RATE_LIMIT_PER_MINUTE?: string;
}

type ReceiptRequest = {
  qr?: string;
  fn?: string;
  fd?: string;
  fp?: string;
  t?: string;
  n?: string;
};

const json = (data: unknown, status = 200, origin = '*') =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'POST,OPTIONS',
      'access-control-allow-headers': 'content-type,authorization',
      vary: 'Origin',
    },
  });

function getOrigin(req: Request, env: Env): string {
  const reqOrigin = req.headers.get('origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.length === 0) return '*';
  return allowed.includes(reqOrigin) ? reqOrigin : allowed[0];
}

function parseQr(qr: string): ReceiptRequest {
  const params = new URLSearchParams(qr.replace(/^\?/, ''));
  return {
    t: params.get('t') || undefined,
    fn: params.get('fn') || undefined,
    fd: params.get('i') || undefined,
    fp: params.get('fp') || undefined,
    n: params.get('n') || undefined,
  };
}

function validate(req: ReceiptRequest): string | null {
  if (!req.qr && !(req.fn && req.fd && req.fp)) return 'Provide qr or fn+fd+fp';
  if (req.fn && !/^\d+$/.test(req.fn)) return 'fn must be numeric';
  if (req.fd && !/^\d+$/.test(req.fd)) return 'fd must be numeric';
  if (req.fp && !/^\d+$/.test(req.fp)) return 'fp must be numeric';
  return null;
}

const hits = new Map<string, { count: number; resetAt: number }>();
function rateLimit(ip: string, env: Env): boolean {
  const limit = Math.max(1, Number(env.RATE_LIMIT_PER_MINUTE || '60') || 60);
  const now = Date.now();
  const key = `${ip}:${Math.floor(now / 60000)}`;
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + 60000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

async function fetchOfdRu(body: ReceiptRequest, env: Env): Promise<unknown> {
  if (!env.OFD_RU_API_TOKEN) throw new Error('OFD_RU_API_TOKEN is not configured');
  const params = new URLSearchParams();
  if (body.fn) params.set('Fn', body.fn);
  if (body.fd) params.set('Doc', body.fd);
  if (body.fp) params.set('Sign', body.fp);
  const res = await fetch(`https://api.ofd.ru/api/cash-receipt/v1/receipt?${params.toString()}`, {
    headers: { 'X-OFD-API-Key': env.OFD_RU_API_TOKEN },
  });
  if (!res.ok) throw new Error(`OFD.ru ${res.status}`);
  return res.json();
}

async function fetchProverkaCheka(body: ReceiptRequest, env: Env): Promise<unknown> {
  if (!env.PROVERKACHEKA_TOKEN) throw new Error('PROVERKACHEKA_TOKEN is not configured');
  const qr = body.qr || `t=${body.t || ''}&s=0&fn=${body.fn}&i=${body.fd}&fp=${body.fp}&n=1`;
  const form = new FormData();
  form.set('token', env.PROVERKACHEKA_TOKEN);
  form.set('qrraw', qr);
  const res = await fetch('https://proverkacheka.com/api/v1/check/get', {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(`proverkacheka ${res.status}`);
  return res.json();
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = getOrigin(req, env);
    if (req.method === 'OPTIONS') return json({ ok: true }, 200, origin);
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin);

    const ip = req.headers.get('cf-connecting-ip') || 'unknown';
    if (!rateLimit(ip, env)) return json({ error: 'Rate limit exceeded' }, 429, origin);

    let body: ReceiptRequest;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400, origin);
    }
    if (body.qr) body = { ...body, ...parseQr(body.qr) };
    const err = validate(body);
    if (err) return json({ error: err }, 400, origin);

    try {
      if (env.OFD_RU_API_TOKEN) return json(await fetchOfdRu(body, env), 200, origin);
      if (env.PROVERKACHEKA_TOKEN) return json(await fetchProverkaCheka(body, env), 200, origin);
      return json({ error: 'No provider token configured' }, 501, origin);
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : 'Upstream error' }, 502, origin);
    }
  },
};
