import type { Participant, ReceiptItem, Payment, ReceiptGroup } from '../../domain/model/types';

const KEY = 'receiptsplit:v1';

export interface StoredState {
  participants: Participant[];
  items: ReceiptItem[];
  payments: Payment[];
  payerId: string;
  receiptGroups?: ReceiptGroup[];
}

export function loadState(): StoredState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredState;
  } catch {
    return null;
  }
}

export function saveState(state: StoredState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // ignore quota/private mode
  }
}

export function clearState(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
