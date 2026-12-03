import { createId } from '../../../shared/lib/id';
import { rublesToCents } from '../../../domain/money/cents';
import type { Receipt } from '../../../domain/model/types';

export interface QrPayload {
  t?: string;
  s?: string;
  fn?: string;
  i?: string;
  fp?: string;
  n?: string;
  raw: string;
}

export function parseQrPayload(raw: string): QrPayload {
  const input = raw.trim();
  const params = new URLSearchParams(input.includes('?') ? input.split('?')[1] : input);
  const payload: QrPayload = { raw: input };
  for (const key of ['t', 's', 'fn', 'i', 'fp', 'n'] as const) {
    const val = params.get(key);
    if (val) payload[key] = val;
  }
  if (!payload.fn && !payload.t && !payload.s) {
    throw new Error('QR payload не содержит известных полей (t,s,fn,i,fp).');
  }
  return payload;
}

export function buildPlatformaChequeUrl(payload: QrPayload): string | null {
  if (!payload.fn || !payload.i || !payload.fp) return null;
  return `https://lk.platformaofd.ru/web/noauth/cheque?fn=${encodeURIComponent(payload.fn)}&fp=${encodeURIComponent(payload.fp)}&i=${encodeURIComponent(payload.i)}`;
}

export function receiptFromQrPayload(payload: QrPayload): Receipt {
  const totalCents = payload.s ? rublesToCents(payload.s) : 0;
  const items =
    totalCents > 0
      ? [
          {
            id: createId('item'),
            name: 'Позиция по QR (уточните)',
            priceCents: totalCents,
            quantity: 1,
            totalCents,
            vatRate: null,
            consumers: [],
            isShared: false,
          },
        ]
      : [];
  return {
    id: createId('receipt'),
    title: 'Чек по QR',
    currency: 'RUB',
    items,
    payments:
      totalCents > 0 ? [{ id: createId('pay'), participantId: '', amountCents: totalCents }] : [],
    meta: {
      source: 'qr',
      fn: payload.fn,
      fd: payload.i,
      fp: payload.fp,
      date: payload.t,
      qr: payload.raw,
    },
  };
}
