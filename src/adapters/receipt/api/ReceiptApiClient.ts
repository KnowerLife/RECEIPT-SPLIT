import type { Receipt } from '../../../domain/model/types';
import type { QrPayload } from '../qr/parseQrPayload';
import { isOfdRuReceiptResponse, mapOfdRuReceiptResponse } from './ofdRuMapper';

export interface ReceiptApiClient {
  getByQr(payload: QrPayload): Promise<Receipt>;
  getByUrl(url: string): Promise<Receipt>;
}

export class NoopReceiptApiClient implements ReceiptApiClient {
  async getByQr(): Promise<Receipt> {
    throw new Error(
      'API-провайдер не настроен. Для GitHub Pages используйте локальный импорт или настройте proxy.',
    );
  }
  async getByUrl(): Promise<Receipt> {
    throw new Error(
      'API-провайдер не настроен. Для GitHub Pages используйте локальный импорт или настройте proxy.',
    );
  }
}

export class HttpReceiptApiClient implements ReceiptApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async getByQr(payload: QrPayload): Promise<Receipt> {
    const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/receipts/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qr: payload.raw, ...payload }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Receipt API error ${res.status}: ${text.slice(0, 200)}`);
    }
    const data = await res.json();
    if (isOfdRuReceiptResponse(data)) return mapOfdRuReceiptResponse(data);
    return data as Receipt;
  }

  async getByUrl(url: string): Promise<Receipt> {
    const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/receipts/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Receipt API error ${res.status}: ${text.slice(0, 200)}`);
    }
    const data = await res.json();
    if (isOfdRuReceiptResponse(data)) return mapOfdRuReceiptResponse(data);
    return data as Receipt;
  }
}

export function createReceiptApiClient(): ReceiptApiClient {
  const base = import.meta.env.VITE_RECEIPT_API_URL;
  if (typeof base === 'string' && base.trim()) return new HttpReceiptApiClient(base.trim());
  return new NoopReceiptApiClient();
}
