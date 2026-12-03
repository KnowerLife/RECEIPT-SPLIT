import { createId } from '../../../shared/lib/id';
import { rublesToCents } from '../../../domain/money/cents';
import type { Receipt, ReceiptItem } from '../../../domain/model/types';

function text(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function parseMoney(value: string): number {
  const m = value
    .replace(/\s/g, '')
    .replace(',', '.')
    .match(/-?\d+(?:\.\d+)?/);
  return m ? rublesToCents(m[0]) : 0;
}

function parseQty(value: string): number {
  const m = value.replace(',', '.').match(/\d+(?:\.\d+)?/);
  if (!m) return 1;
  const n = Number(m[0]);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function extractMeta(doc: Document): Receipt['meta'] {
  const allText = doc.body?.textContent ?? '';
  const fn = allText.match(/N\s*ФН\s*(\d+)/i)?.[1] ?? allText.match(/ФН\s*(\d{16})/i)?.[1];
  const fd = allText.match(/N\s*ФД\s*(\d+)/i)?.[1];
  const fp = allText.match(/ФПД?\s*:?\s*(\d+)/i)?.[1];
  const shift = allText.match(/Смена\s*(\d+)/i)?.[1];
  const dateMatch = allText.match(/(\d{2}\.\d{2}\.\d{4})\s*(\d{2}:\d{2})/);
  const qrLink = doc.querySelector('a[href*="qrcode"]')?.getAttribute('href') ?? undefined;
  const merchant = allText.match(/ООО\s*"[^"]+"|ИП\s+[^\n]+/i)?.[0];
  const inn = allText.match(/ИНН\s*(\d{10,12})/i)?.[1];
  return {
    source: 'ofd-html',
    fn,
    fd,
    fp,
    shift,
    qr: qrLink,
    date: dateMatch ? `${dateMatch[1]} ${dateMatch[2]}` : undefined,
    merchantName: merchant?.trim(),
    merchantInn: inn,
  };
}

function extractItems(doc: Document): ReceiptItem[] {
  const rows = Array.from(doc.querySelectorAll('table'));
  const items: ReceiptItem[] = [];

  for (const table of rows) {
    if (table.querySelector('table')) continue;
    const nameEl = table.querySelector('b');
    const tableText = text(table);
    if (!nameEl) continue;
    // Item tables in Platforma OFD contain "Общая стоимость позиции..." and "Способ расчета"
    if (!/Общая стоимость позиции/i.test(tableText) || !/Способ расчета/i.test(tableText)) continue;
    if (/^ИТОГ$/i.test(text(nameEl))) continue;

    const rawName = text(nameEl);
    const name = rawName.replace(/^\d+:\s*/, '').trim();
    if (!name) continue;

    const qtyPriceMatch = tableText.match(
      /(\d+(?:[.,]\d+)?)\s*(?:шт\.|кг|л)?\s*x\s*(\d+(?:[.,]\d+)?)/i,
    );
    const quantity = qtyPriceMatch ? parseQty(qtyPriceMatch[1]) : 1;
    const priceCents = qtyPriceMatch ? parseMoney(qtyPriceMatch[2]) : 0;
    const totalMatch = tableText.match(/Общая стоимость позиции[^\d-]*(-?\d[\d\s]*[.,]\d{2})/i);
    const totalCents = totalMatch ? parseMoney(totalMatch[1]) : priceCents * quantity;
    const vatMatch = tableText.match(/(?:ставка|НДС)\s*(\d{1,2})%/i);
    const vatRate = vatMatch ? Number(vatMatch[1]) : null;

    items.push({
      id: createId('item'),
      name,
      priceCents,
      quantity,
      totalCents,
      vatRate,
      consumers: [],
      isShared: false,
    });
  }

  return items;
}

export function parsePlatformaOfdHtml(html: string): Receipt {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const meta = extractMeta(doc);
  const items = extractItems(doc);
  const bodyText = doc.body?.textContent ?? '';
  const totalMatch = bodyText.match(/ИТОГ\s*=?\s*(\d[\d\s]*[.,]\d{2})/i);
  const totalCents = totalMatch
    ? parseMoney(totalMatch[1])
    : items.reduce((s, i) => s + i.totalCents, 0);

  // If no items parsed via table heuristic, try a looser fallback: lines with x price
  const finalItems = items.length > 0 ? items : fallbackItems(bodyText);

  return {
    id: createId('receipt'),
    title: meta.merchantName ? `Чек ${meta.merchantName}` : 'Импортированный чек',
    currency: 'RUB',
    items: finalItems,
    payments:
      totalCents > 0 ? [{ id: createId('pay'), participantId: '', amountCents: totalCents }] : [],
    meta,
  };
}

function fallbackItems(bodyText: string): ReceiptItem[] {
  const lines = bodyText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const items: ReceiptItem[] = [];
  for (const line of lines) {
    const m = line.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*x\s*(\d+(?:[.,]\d+)?)/i);
    if (!m) continue;
    const quantity = parseQty(m[2]);
    const priceCents = parseMoney(m[3]);
    items.push({
      id: createId('item'),
      name: m[1].replace(/^\d+:\s*/, '').trim(),
      priceCents,
      quantity,
      totalCents: priceCents * quantity,
      vatRate: null,
      consumers: [],
      isShared: false,
    });
  }
  return items;
}
