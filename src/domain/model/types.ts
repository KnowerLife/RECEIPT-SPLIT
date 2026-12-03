export type MoneyCents = number;

export type ReceiptSource =
  'manual' | 'ofd-html' | 'qr' | 'csv' | 'api' | 'json' | 'pdf' | 'image' | 'ofd-link';

export interface Participant {
  id: string;
  name: string;
  colorIndex: number;
}

export interface ReceiptItem {
  id: string;
  name: string;
  priceCents: MoneyCents;
  quantity: number;
  totalCents: MoneyCents;
  vatRate?: number | null;
  consumers: string[];
  isShared: boolean;
  receiptId?: string;
}

export interface ReceiptGroup {
  id: string;
  title: string;
  sourceLabel: string;
}

export interface Payment {
  id: string;
  participantId: string;
  amountCents: MoneyCents;
  receiptId?: string;
}

export interface ReceiptMeta {
  source: ReceiptSource;
  fn?: string;
  fd?: string;
  fp?: string;
  shift?: string;
  cashier?: string;
  qr?: string;
  date?: string;
  merchantName?: string;
  merchantInn?: string;
}

export interface Receipt {
  id: string;
  title: string;
  items: ReceiptItem[];
  payments: Payment[];
  currency: 'RUB';
  meta: ReceiptMeta;
}

export interface Balance {
  participantId: string;
  consumedCents: MoneyCents;
  paidCents: MoneyCents;
  balanceCents: MoneyCents;
}

export interface SettlementTransfer {
  fromParticipantId: string;
  toParticipantId: string;
  amountCents: MoneyCents;
}

export interface SettlementResult {
  totalCents: MoneyCents;
  balances: Balance[];
  transfers: SettlementTransfer[];
  unassignedItemIds: string[];
  warnings: string[];
}
