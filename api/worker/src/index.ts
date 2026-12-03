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

const json = (
  data: unknown,
  status = 200,
  origin = '*',
  extraHeaders: Record<string, string> = {},
) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type,authorization',
      'cache-control': 'no-store',
      vary: 'Origin',
      ...extraHeaders,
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
    const url = new URL(req.url);
    const requestId = req.headers.get('cf-ray') || crypto.randomUUID();

    if (req.method === 'OPTIONS')
      return json({ ok: true }, 200, origin, { 'x-request-id': requestId });

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return json(
        {
          ok: true,
          service: 'receipt-split-proxy',
          providers: {
            ofdRu: Boolean(env.OFD_RU_API_TOKEN),
            proverkacheka: Boolean(env.PROVERKACHEKA_TOKEN),
          },
        },
        200,
        origin,
        { 'x-request-id': requestId },
      );
    }

    if (req.method !== 'POST')
      return json({ error: 'Method not allowed' }, 405, origin, { 'x-request-id': requestId });

    const ip = req.headers.get('cf-connecting-ip') || 'unknown';
    if (!rateLimit(ip, env))
      return json({ error: 'Rate limit exceeded' }, 429, origin, { 'x-request-id': requestId });

    let body: ReceiptRequest;
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400, origin, { 'x-request-id': requestId });
    }
    if (body.qr) body = { ...body, ...parseQr(body.qr) };
    const err = validate(body);
    if (err) return json({ error: err }, 400, origin, { 'x-request-id': requestId });

    const started = Date.now();
    try {
      let data: unknown;
      if (env.OFD_RU_API_TOKEN) data = await fetchOfdRu(body, env);
      else if (env.PROVERKACHEKA_TOKEN) data = await fetchProverkaCheka(body, env);
      else
        return json({ error: 'No provider token configured' }, 501, origin, {
          'x-request-id': requestId,
        });
      console.log(
        JSON.stringify({
          level: 'info',
          requestId,
          path: url.pathname,
          ms: Date.now() - started,
          ok: true,
        }),
      );
      return json(data, 200, origin, { 'x-request-id': requestId });
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Upstream error';
      console.error(
        JSON.stringify({
          level: 'error',
          requestId,
          path: url.pathname,
          ms: Date.now() - started,
          ok: false,
          error: message,
        }),
      );
      return json({ error: message }, 502, origin, { 'x-request-id': requestId });
    }
  },
};
