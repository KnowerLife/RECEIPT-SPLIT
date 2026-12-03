import { createId } from '../../../shared/lib/id';
import { rublesToCents } from '../../../domain/money/cents';
import type { Receipt, ReceiptItem } from '../../../domain/model/types';

function detectDelimiter(line: string): string {
  const commas = (line.match(/,/g) ?? []).length;
  const semis = (line.match(/;/g) ?? []).length;
  const tabs = (line.match(/\t/g) ?? []).length;
  if (semis >= commas && semis >= tabs) return ';';
  if (tabs >= commas) return '\t';
  return ',';
}

function splitLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/['"`]/g, '').trim();
}

export function parseCsv(text: string): Receipt {
  const cleaned = text.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) throw new Error('CSV пустой');

  const delimiter = detectDelimiter(lines[0]);
  let headerIndex = -1;
  let nameIdx = -1,
    priceIdx = -1,
    qtyIdx = -1,
    totalIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const cols = splitLine(lines[i], delimiter).map(normalizeHeader);
    const ni = cols.findIndex((c) => /название|товар|наименование|name|item/.test(c));
    const pi = cols.findIndex((c) => /цена|price|стоимость/.test(c));
    if (ni >= 0 && pi >= 0) {
      headerIndex = i;
      nameIdx = ni;
      priceIdx = pi;
      qtyIdx = cols.findIndex((c) => /кол|qty|quantity|количество/.test(c));
      totalIdx = cols.findIndex((c) => /сумма|total|итог/.test(c));
      break;
    }
  }

  const start = headerIndex >= 0 ? headerIndex + 1 : 0;
  if (headerIndex < 0) {
    // assume first col name, second price, third qty
    nameIdx = 0;
    priceIdx = 1;
    qtyIdx = 2;
    totalIdx = -1;
  }

  const items: ReceiptItem[] = [];
  for (let i = start; i < lines.length; i++) {
    const cols = splitLine(lines[i], delimiter);
    const name = (cols[nameIdx] ?? '').replace(/^"|"$/g, '').trim();
    if (!name) continue;
    const priceCents = rublesToCents(cols[priceIdx] ?? '0');
    const quantity = qtyIdx >= 0 ? Number((cols[qtyIdx] ?? '1').replace(',', '.')) || 1 : 1;
    const totalCents =
      totalIdx >= 0 && cols[totalIdx]
        ? rublesToCents(cols[totalIdx])
        : Math.round(priceCents * quantity);
    if (priceCents <= 0 && totalCents <= 0) continue;
    items.push({
      id: createId('item'),
      name,
      priceCents: priceCents > 0 ? priceCents : Math.round(totalCents / quantity),
      quantity,
      totalCents: totalCents > 0 ? totalCents : Math.round(priceCents * quantity),
      vatRate: null,
      consumers: [],
      isShared: false,
    });
  }

  if (items.length === 0) throw new Error('Не удалось распознать позиции в CSV');

  const total = items.reduce((s, i) => s + i.totalCents, 0);
  return {
    id: createId('receipt'),
    title: 'Импорт из CSV',
    currency: 'RUB',
    items,
    payments: total > 0 ? [{ id: createId('pay'), participantId: '', amountCents: total }] : [],
    meta: { source: 'csv' },
  };
}
