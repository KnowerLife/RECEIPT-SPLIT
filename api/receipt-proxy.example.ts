/**
 * Optional proxy for receipt providers. Deploy separately (Cloudflare Worker/Vercel/Node).
 * Secrets stay server-side only.
 *
 * Env:
 *   OFDRU_TOKEN_SECRET=...          // for OFD.ru QR Cash
 *   RECEIPT_API_KEY=...             // for proverkacheka fallback
 *   ALLOWED_ORIGIN=https://<user>.github.io
 *
 * Request: POST /api/receipts/resolve
 *   { qr: "t=...&s=...&fn=...&i=...&fp=...&n=..." }
 *   { url: "https://ofd.ru/c/..." }
 * Response: OFD.ru raw response (mapped by client) or normalized Receipt JSON.
 */
export interface Env {
  OFDRU_TOKEN_SECRET?: string;
  RECEIPT_API_KEY?: string;
  ALLOWED_ORIGIN?: string;
}

function parseQr(raw: string): Record<string, string> {
  const input = raw.trim();
  const params = new URLSearchParams(input.includes('?') ? input.split('?')[1] : input);
  const out: Record<string, string> = {};
  for (const k of ['t', 's', 'fn', 'i', 'fp', 'n']) {
    const v = params.get(k);
    if (v) out[k] = v;
  }
  return out;
}

function toOfdRuDateTime(t?: string): string {
  if (!t) return '';
  const m = t.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?/);
  if (!m) return t;
  const [, y, mo, d, h, mi, s] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s ?? '00'}`;
}

function toKopeks(s?: string): number {
  if (!s) return 0;
  const n = Number(String(s).replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function mapFfdVatRate(code: number | null | undefined): number | null {
  switch (code) {
    case 1:
    case 3:
      return 20;
    case 2:
    case 4:
      return 10;
    case 5:
      return 0;
    case 7:
    case 9:
      return 5;
    case 8:
    case 10:
      return 7;
    case 11:
    case 12:
      return 22;
    default:
      return null;
  }
}

function mapFfdToReceipt(json: any, sourceUrl: string) {
  const itemsRaw = Array.isArray(json?.['1059']) ? json['1059'] : [];
  const items = itemsRaw.map((it: any, idx: number) => {
    const quantity = Number(it?.['1023'] ?? 1) || 1;
    const priceCents = Number(it?.['1079'] ?? it?.['1043'] ?? 0) || 0;
    const totalCents =
      Number(it?.['1043'] ?? Math.round(priceCents * quantity)) ||
      Math.round(priceCents * quantity);
    return {
      id: `item_${idx}_${Date.now()}`,
      name: String(it?.['1030'] ?? 'Позиция').trim(),
      priceCents,
      quantity,
      totalCents,
      vatRate: mapFfdVatRate(it?.['1199']),
      consumers: [],
      isShared: false,
    };
  });
  const totalCents =
    Number(json?.['1020'] ?? 0) || items.reduce((s: number, i: any) => s + i.totalCents, 0);
  return {
    id: `receipt_${Date.now()}`,
    title: json?.['1048'] ? `Чек ${String(json['1048']).trim()}` : 'Чек OFD.ru',
    currency: 'RUB',
    items,
    payments:
      totalCents > 0
        ? [{ id: `pay_${Date.now()}`, participantId: '', amountCents: totalCents }]
        : [],
    meta: {
      source: 'api',
      fn: json?.['1041'] ? String(json['1041']) : undefined,
      fd: json?.['1040'] ? String(json['1040']) : undefined,
      fp: json?.['1077'] ? String(json['1077']) : undefined,
      date: json?.['1012'] ? String(json['1012']) : undefined,
      merchantName: json?.['1048'] ? String(json['1048']).trim() : undefined,
      merchantInn: json?.['1018'] ? String(json['1018']).trim() : undefined,
      qr: sourceUrl,
    },
  };
}

async function resolveByUrl(url: string): Promise<Response | null> {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) return null;
  const html = await res.text();
  const pre = html.match(/<pre[^>]*class="[^"]*fiscal-json[^"]*"[^>]*>([\s\S]*?)<\/pre>/i);
  if (pre) {
    try {
      const json = JSON.parse(decodeHtmlEntities(pre[1]).trim());
      return Response.json(mapFfdToReceipt(json, url));
    } catch {
      /* ignore */
    }
  }
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin') ?? '';
    const allowed = env.ALLOWED_ORIGIN ?? '*';
    const cors: Record<string, string> = {
      'Access-Control-Allow-Origin': allowed === '*' ? '*' : origin === allowed ? allowed : '',
      'Access-Control-Allow-Methods': 'POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST')
      return new Response('Method Not Allowed', { status: 405, headers: cors });
    if (allowed !== '*' && origin !== allowed)
      return new Response('Forbidden', { status: 403, headers: cors });

    const body = (await request.json().catch(() => null)) as { qr?: string; url?: string } | null;
    if (!body?.qr && !body?.url)
      return Response.json({ error: 'qr or url required' }, { status: 400, headers: cors });

    if (body.url) {
      const resolved = await resolveByUrl(body.url);
      if (resolved)
        return new Response(resolved.body, {
          status: 200,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      return Response.json(
        { error: 'Could not extract receipt from URL' },
        { status: 422, headers: cors },
      );
    }

    const qr = parseQr(body.qr!);

    if (env.OFDRU_TOKEN_SECRET) {
      const ofdReq = {
        TotalSum: toKopeks(qr.s),
        DocDateTime: toOfdRuDateTime(qr.t),
        FnNumber: qr.fn ?? '',
        ReceiptOperationType: qr.n ?? '1',
        DocNumber: qr.i ?? '',
        DocFiscalSign: qr.fp ?? '',
        tokenSecret: env.OFDRU_TOKEN_SECRET,
      };
      const upstream = await fetch('https://ofd.ru/api/partner/v3/receipts/GetReceipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ofdReq),
      });
      const data = await upstream.text();
      return new Response(data, {
        status: upstream.status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    if (env.RECEIPT_API_KEY) {
      const upstream = await fetch('https://proverkacheka.com/api/v1/check/get', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: env.RECEIPT_API_KEY, qrraw: body.qr! }),
      });
      const data = await upstream.text();
      return new Response(data, {
        status: upstream.status,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    return Response.json(
      { error: 'No receipt provider configured' },
      { status: 501, headers: cors },
    );
  },
};
