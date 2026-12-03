import { createId } from '../../../shared/lib/id';
import { rublesToCents } from '../../../domain/money/cents';
import type { Receipt, ReceiptItem } from '../../../domain/model/types';

let workerConfigured = false;

async function getPdfjs() {
  const pdfjs = await import('pdfjs-dist');
  if (!workerConfigured && typeof window !== 'undefined') {
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    workerConfigured = true;
  }
  return pdfjs;
}

export async function extractPdfText(data: ArrayBuffer): Promise<string> {
  const pdfjs = await getPdfjs();
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;
  let out = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    for (const item of content.items as Array<{ str: string; transform?: number[] }>) {
      const y = item.transform?.[5];
      if (lastY !== null && y !== undefined && Math.abs(y - lastY) > 2) out += '\n';
      out += item.str + ' ';
      if (y !== undefined) lastY = y;
    }
    out += '\n';
  }
  return out;
}

function parseMoney(s: string): number {
  const cleaned = s
    .replace(/\u00A0/g, ' ')
    .replace(/\s/g, '')
    .replace(',', '.')
    .replace(/₽/g, '');
  const m = cleaned.match(/-?\d+(?:\.\d+)?/);
  return m ? rublesToCents(m[0]) : 0;
}

function fixPdfSpacingArtifacts(text: string): string {
  // pdfjs sometimes inserts a space after the first capital letter: "Е лочный" -> "Елочный"
  return text.replace(/(^|[\s"'(])([А-ЯЁA-Z])\s([а-яёa-z]{2,})/gu, '$1$2$3');
}

export function parseReceiptText(text: string): Receipt {
  const normalized = fixPdfSpacingArtifacts(
    text
      .replace(/\r/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n +/g, '\n'),
  );
  const items: ReceiptItem[] = [];

  // Pattern A: "1: Name ... x 1 шт. 999.00 ... Общая стоимость позиции ... 999.00"
  const itemRegexA =
    /(?:^|\n)\s*(\d+)\s*(?::\s*|(?=\s+[A-ZА-ЯЁ]))(.+?)(?=\n\s*\d+\s*(?::(?!\d)|\.(?!\d)|(?=\s+[A-ZА-ЯЁ]))|\n\s*ИТОГ\b|$)/gs;
  let m: RegExpExecArray | null;
  while ((m = itemRegexA.exec(normalized)) !== null) {
    const block = m[0];
    const nameRaw = m[2].split(/\n/)[0].trim();
    const name = nameRaw
      .replace(/\s+[x×]\s+\d.*$/i, '')
      .replace(/\s{2,}.*/, '')
      .trim();
    if (!name || /^ИТОГ$/i.test(name)) continue;

    const qtyPrice =
      block.match(/(\d+(?:[.,]\d+)?)\s*(?:шт|кг|л)?\.?\s*[x×]\s*([\d\s]+[.,]\d{2})/i) ||
      block.match(/[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:шт|кг|л|шт\.)\.?\s*([\d\s]+[.,]\d{2})/i);
    const quantity = qtyPrice ? Number(qtyPrice[1].replace(',', '.')) || 1 : 1;
    const priceCents = qtyPrice ? parseMoney(qtyPrice[2]) : 0;
    const totalMatch = block.match(/Общая стоимость позиции[^\d-]*(-?[\d\s]+[.,]\d{2})/i);
    let totalCents = totalMatch ? parseMoney(totalMatch[1]) : 0;
    if (!totalMatch) {
      const intMatch = block.match(/Общая стоимость позиции[^\d-]*(-?\d[\d\s]*)/i);
      if (intMatch) {
        const raw = intMatch[1].replace(/\s/g, '');
        // OCR may drop decimal point: "1200" -> 12.00
        totalCents = /^\d+$/.test(raw) && raw.length >= 3 ? Number(raw) : rublesToCents(raw);
      }
    }
    if (totalCents <= 0) totalCents = Math.round(priceCents * quantity);
    // OCR sanity: fix obvious misreads where total and price*qty wildly disagree
    const computed = Math.round(priceCents * quantity);
    if (totalCents > 0 && computed > 0) {
      if (totalCents > computed * 4 || totalCents < Math.floor(computed / 4)) {
        // prefer the more plausible value; total from "Общая стоимость позиции" is often reliable
        const totalPlausible = totalCents < 50_000_000;
        const computedPlausible = computed < 50_000_000;
        if (totalPlausible && !computedPlausible) {
          /* keep total, fix price below */
        } else {
          totalCents = computed;
        }
      }
    }
    const vatMatch =
      block.match(/(?:Ставка НДС|НДС)\s*(?:ставка\s*)?(\d{1,2})%/i) ||
      block.match(/ставка\s*(\d{1,2})%/i);
    const vatRate = vatMatch ? Number(vatMatch[1]) : null;

    const finalPrice =
      priceCents > 0 && priceCents < 50_000_000
        ? priceCents
        : Math.round(totalCents / Math.max(quantity, 0.001));
    const finalTotal = totalCents > 0 ? totalCents : Math.round(finalPrice * quantity);
    if (finalTotal <= 0 && finalPrice <= 0) continue;
    items.push({
      id: createId('item'),
      name: name.replace(/^\d+\s*[:.]\s*/, '').trim(),
      priceCents: finalPrice,
      quantity,
      totalCents: finalTotal,
      vatRate,
      consumers: [],
      isShared: false,
    });
  }

  // Pattern B: "1. Name ... 1 шт. × 799,00 ₽ 799,00 ₽" (simplified receipt/PDF)
  if (items.length === 0) {
    const itemRegexB =
      /(?:^|\n)\s*(\d+)\.\s+(.+?)(?=\n\s*\d+\.\s+|\n\s*(?:ИТОГ|Проверка чека|РНМ|ФН\s|ФД\s|ФПД|Время)\b|$)/gs;
    let mb: RegExpExecArray | null;
    while ((mb = itemRegexB.exec(normalized)) !== null) {
      const block = mb[0];
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const name = lines[0]
        .replace(/^\d+\.\s+/, '')
        .replace(/\s+\d+\s*(?:шт|кг|л).*[×x].*$/i, '')
        .trim();
      if (!name) continue;
      // "1 шт. × 799,00 ₽ 799,00 ₽" or "2 шт. × 159,00 ₽ 318,00 ₽"
      const qp =
        block.match(
          /(\d+(?:[.,]\d+)?)\s*(?:шт|кг|л)?\.?\s*[×x]\s*([\d\s]+[.,]\d{2})\s*₽?\s*([\d\s]+[.,]\d{2})\s*₽?/i,
        ) ||
        block.match(/(\d+(?:[.,]\d+)?)\s*(?:шт|кг|л)?\.?\s*[×x]\s*([\d\s]+[.,]\d{2})/i) ||
        block.match(
          /(\d+(?:[.,]\d+)?)\s*(?:шт|кг|л)?\.?\s*[×x]\s*(\d[\d\s]*)\s*₽?\s*(\d[\d\s]*)\s*₽?/i,
        ) ||
        block.match(/(\d+(?:[.,]\d+)?)\s*(?:шт|кг|л)?\.?\s*[×x]\s*(\d[\d\s]*)/i);
      const quantity = qp ? Number(qp[1].replace(',', '.')) || 1 : 1;
      const parseOcrMoney = (s: string) => {
        const raw = s.replace(/\s/g, '').replace('₽', '');
        if (/^\d+$/.test(raw) && raw.length >= 3) return Number(raw); // kopecks heuristic for OCR-dropped dot
        return parseMoney(s);
      };
      const priceCents = qp ? parseOcrMoney(qp[2]) : 0;
      let totalCents = qp && qp[3] ? parseOcrMoney(qp[3]) : Math.round(priceCents * quantity);
      const computed = Math.round(priceCents * quantity);
      if (
        totalCents > 0 &&
        computed > 0 &&
        (totalCents > computed * 4 || totalCents < Math.floor(computed / 4))
      ) {
        const totalPlausible = totalCents < 50_000_000;
        const computedPlausible = computed < 50_000_000;
        if (!(totalPlausible && !computedPlausible)) totalCents = computed;
      }
      const finalPrice =
        priceCents > 0 && priceCents < 50_000_000
          ? priceCents
          : Math.round(totalCents / Math.max(quantity, 0.001));
      const finalTotal = totalCents > 0 ? totalCents : Math.round(finalPrice * quantity);
      if (finalTotal <= 0 && finalPrice <= 0) continue;
      items.push({
        id: createId('item'),
        name,
        priceCents: finalPrice,
        quantity,
        totalCents: finalTotal,
        vatRate: null,
        consumers: [],
        isShared: false,
      });
    }
  }

  const allText = normalized;
  const totalMatch =
    allText.match(/ИТОГ\s*=?\s*([\d\s]+[.,]\d{2})/i) ||
    allText.match(/(?:на сумму|с оплатой|итого)\s*([\d\s]+[.,]\s*\d{2})\s*₽/i) ||
    allText.match(/на\s+([\d\s]+[.,]\s*\d{2})\s*₽/i);
  const totalCents = totalMatch
    ? parseMoney(totalMatch[1])
    : items.reduce((s, i) => s + i.totalCents, 0);
  const fn = allText.match(/N\s*ФН\s*(\d{16})/i)?.[1] || allText.match(/ФН\s*№?\s*(\d{16})/i)?.[1];
  const fd = allText.match(/N\s*ФД\s*(\d+)/i)?.[1] || allText.match(/ФД\s*№?\s*(\d+)/i)?.[1];
  const fp = allText.match(/ФПД?\s*:?\s*(\d{1,10})/i)?.[1];
  const dateMatch = allText.match(/(\d{2}\.\d{2}\.\d{4})\s*(\d{2}:\d{2})/);
  const inn = allText.match(/ИНН\s*(\d{10,12})/i)?.[1];
  const merchant = allText.match(/ООО\s*"[^"]+"|ИП\s+[А-ЯЁ][^\n]{3,60}/i)?.[0];

  return {
    id: createId('receipt'),
    title: merchant ? `Чек ${merchant.trim()}` : 'Чек из PDF',
    currency: 'RUB',
    items,
    payments:
      totalCents > 0 ? [{ id: createId('pay'), participantId: '', amountCents: totalCents }] : [],
    meta: {
      source: 'manual',
      fn,
      fd,
      fp,
      date: dateMatch ? `${dateMatch[1]} ${dateMatch[2]}` : undefined,
      merchantInn: inn,
      merchantName: merchant?.trim(),
    },
  };
}

export async function parsePdf(data: ArrayBuffer): Promise<Receipt> {
  const text = await extractPdfText(data);
  const receipt = parseReceiptText(text);
  receipt.meta.source = 'manual';
  return receipt;
}
