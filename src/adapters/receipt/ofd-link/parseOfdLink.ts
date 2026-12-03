import type { Receipt, ReceiptItem } from '../../../domain/model/types';
import { createId } from '../../../shared/lib/id';
import { parsePlatformaOfdHtml } from '../ofd-html/parsePlatformaOfdHtml';
import { parseQrPayload, receiptFromQrPayload } from '../qr/parseQrPayload';

export function isOfdLink(value: string): boolean {
  const v = value.trim();
  return (
    /platformaofd\.ru\/web\/noauth\/cheque/i.test(v) ||
    /ofd\.ru\/c\//i.test(v) ||
    /ofd\.ru\/receipt/i.test(v)
  );
}

export function isPlatformaOfdUrl(value: string): boolean {
  return isOfdLink(value);
}

export function extractPlatformaParams(url: string): Record<string, string> {
  try {
    const u = new URL(url.trim());
    const params: Record<string, string> = {};
    u.searchParams.forEach((v, k) => {
      params[k] = v;
    });
    return params;
  } catch {
    return {};
  }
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

function mapFfdReceipt(json: any, sourceUrl: string): Receipt | null {
  const itemsRaw = Array.isArray(json?.['1059']) ? json['1059'] : [];
  const items: ReceiptItem[] = itemsRaw.map((it: any) => {
    const quantity = Number(it?.['1023'] ?? 1) || 1;
    const priceCents = Number(it?.['1079'] ?? it?.['1043'] ?? 0) || 0;
    const totalCents =
      Number(it?.['1043'] ?? Math.round(priceCents * quantity)) ||
      Math.round(priceCents * quantity);
    return {
      id: createId('item'),
      name: String(it?.['1030'] ?? 'Позиция').trim(),
      priceCents,
      quantity,
      totalCents,
      vatRate: mapFfdVatRate(it?.['1199']),
      consumers: [],
      isShared: false,
    };
  });
  const totalCents = Number(json?.['1020'] ?? 0) || items.reduce((s, i) => s + i.totalCents, 0);
  if (items.length === 0 && totalCents <= 0) return null;
  return {
    id: createId('receipt'),
    title: json?.['1048'] ? `Чек ${String(json['1048']).trim()}` : 'Чек OFD.ru',
    currency: 'RUB',
    items,
    payments:
      totalCents > 0 ? [{ id: createId('pay'), participantId: '', amountCents: totalCents }] : [],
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

function extractOfdRuFiscalJson(pageHtml: string): any | null {
  const preMatch = pageHtml.match(/<pre[^>]*class="[^"]*fiscal-json[^"]*"[^>]*>([\s\S]*?)<\/pre>/i);
  if (preMatch) {
    const raw = decodeHtmlEntities(preMatch[1]).trim();
    try {
      return JSON.parse(raw);
    } catch {
      /* ignore */
    }
  }
  // sometimes JSON may be in a script var
  const scriptMatch = pageHtml.match(/receipt(?:Json|Data)?\s*[:=]\s*(\{[\s\S]*?\})\s*[;<]/i);
  if (scriptMatch) {
    try {
      return JSON.parse(scriptMatch[1]);
    } catch {
      /* ignore */
    }
  }
  return null;
}

export function parseOfdRuPageHtml(html: string, sourceUrl = ''): Receipt | null {
  const ffd = extractOfdRuFiscalJson(html);
  if (!ffd) return null;
  return mapFfdReceipt(ffd, sourceUrl);
}

function extractEmbeddedReceiptHtml(pageHtml: string): string | null {
  const decoded = decodeHtmlEntities(pageHtml);
  if (/КАССОВЫЙ ЧЕК|Общая стоимость позиции/i.test(decoded) && /<table/i.test(decoded)) {
    return decoded;
  }
  return null;
}

export async function parseOfdLink(url: string): Promise<Receipt> {
  const trimmed = url.trim();
  const params = extractPlatformaParams(trimmed);

  let pageHtml = '';
  try {
    const res = await fetch(trimmed, { mode: 'cors' });
    if (res.ok) pageHtml = await res.text();
  } catch {
    /* CORS/network */
  }

  if (pageHtml) {
    // OFD.ru web receipt with embedded fiscal JSON
    const ffd = extractOfdRuFiscalJson(pageHtml);
    if (ffd) {
      const receipt = mapFfdReceipt(ffd, trimmed);
      if (receipt && (receipt.items.length > 0 || receipt.payments.length > 0)) return receipt;
    }

    // Platforma embedded HTML
    const embedded = extractEmbeddedReceiptHtml(pageHtml);
    if (embedded) {
      const receipt = parsePlatformaOfdHtml(embedded);
      if (receipt.items.length > 0) {
        receipt.meta.source = 'ofd-html';
        if (params.fn) receipt.meta.fn = params.fn;
        if (params.fp) receipt.meta.fp = params.fp;
        if (params.i) receipt.meta.fd = params.i;
        receipt.meta.qr = trimmed;
        return receipt;
      }
    }

    const direct = parsePlatformaOfdHtml(pageHtml);
    if (direct.items.length > 0) {
      direct.meta.source = 'ofd-html';
      direct.meta.qr = trimmed;
      return direct;
    }
  }

  const fn = params.fn || params.fnSn || params.FN;
  const fp = params.fp || params.FP;
  const i = params.i || params.fd || params.FD;
  const s = params.s;
  const t = params.t;

  if (fn || fp || i) {
    const payload = parseQrPayload(
      `t=${t ?? ''}&s=${s ?? ''}&fn=${fn ?? ''}&i=${i ?? ''}&fp=${fp ?? ''}&n=1`,
    );
    const receipt = receiptFromQrPayload(payload);
    receipt.meta.qr = trimmed;
    receipt.meta.fn = fn || receipt.meta.fn;
    receipt.meta.fd = i || receipt.meta.fd;
    receipt.meta.fp = fp || receipt.meta.fp;
    if (!s) {
      receipt.title = 'Чек по ссылке OFD';
      receipt.items = [];
      receipt.payments = [];
    }
    return receipt;
  }

  if (/ofd\.ru\/c\//i.test(trimmed)) {
    throw new Error(
      'Ссылка ofd.ru/c/... не может быть загружена напрямую из браузера (CORS). Откройте ссылку, сохраните страницу как HTML (Ctrl/Cmd+S) или скопируйте полный HTML (Ctrl+U) и вставьте в поле "OFD HTML", либо настройте VITE_RECEIPT_API_URL proxy.',
    );
  }

  throw new Error(
    'Не удалось извлечь данные из ссылки OFD. Попробуйте вставить HTML чека или настроить API proxy.',
  );
}
