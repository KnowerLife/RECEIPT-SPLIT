import { createId } from '../../../shared/lib/id';
import type { Receipt, ReceiptItem } from '../../../domain/model/types';

function mapVatRate(ndsRate: number | null | undefined): number | null {
  switch (ndsRate) {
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

export function mapOfdRuReceiptResponse(payload: any): Receipt {
  const data = payload?.Data ?? payload?.data ?? payload;
  const doc = data?.Document ?? data?.document ?? data;
  const itemsRaw: any[] = Array.isArray(doc?.Items)
    ? doc.Items
    : Array.isArray(doc?.items)
      ? doc.items
      : [];

  const items: ReceiptItem[] = itemsRaw.map((it) => {
    const quantity = Number(it?.Quantity ?? it?.quantity ?? 1) || 1;
    const priceCents = Number(it?.Price ?? it?.price ?? 0) || 0;
    const totalCents =
      Number(it?.Total ?? it?.total ?? Math.round(priceCents * quantity)) ||
      Math.round(priceCents * quantity);
    return {
      id: createId('item'),
      name: String(it?.Name ?? it?.name ?? 'Позиция').trim(),
      priceCents,
      quantity,
      totalCents,
      vatRate: mapVatRate(it?.NDS_Rate ?? it?.ndsRate ?? it?.VatRate),
      consumers: [],
      isShared: false,
    };
  });

  const totalCents =
    Number(doc?.Amount_Total ?? doc?.amount_Total ?? doc?.total ?? 0) ||
    items.reduce((s, i) => s + i.totalCents, 0);
  const fn =
    String(data?.FnNumber ?? doc?.FN_FactoryNumber ?? doc?.fnNumber ?? '').trim() || undefined;
  const fd =
    String(data?.DocNumber ?? doc?.Document_Number ?? doc?.documentNumber ?? '').trim() ||
    undefined;
  const fp =
    String(data?.DecimalFiscalSign ?? doc?.DecimalFiscalSign ?? doc?.FiscalSign ?? '').trim() ||
    undefined;
  const date = doc?.DateTime ?? data?.DocDateTime;

  return {
    id: createId('receipt'),
    title: doc?.User ? `Чек ${doc.User}` : 'Чек OFD.ru',
    currency: 'RUB',
    items,
    payments:
      totalCents > 0 ? [{ id: createId('pay'), participantId: '', amountCents: totalCents }] : [],
    meta: {
      source: 'api',
      fn,
      fd,
      fp,
      date: typeof date === 'string' ? date : undefined,
      merchantName: doc?.User,
      merchantInn: doc?.UserInn,
    },
  };
}

export function isOfdRuReceiptResponse(payload: any): boolean {
  return Boolean(
    payload &&
    (payload.Data?.Document?.Items ||
      payload.Data?.Document?.Amount_Total ||
      payload.Document?.Items),
  );
}
