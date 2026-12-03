import { describe, expect, it } from 'vitest';
import { parseQrPayload, receiptFromQrPayload } from '../../src/adapters/receipt/qr/parseQrPayload';

describe('parseQrPayload', () => {
  it('parses raw payload', () => {
    const p = parseQrPayload(
      't=20261201T2006&s=5508.00&fn=7384440800486816&i=46231&fp=2616226974&n=1',
    );
    expect(p.fn).toBe('7384440800486816');
    expect(p.i).toBe('46231');
    const receipt = receiptFromQrPayload(p);
    expect(receipt.meta.source).toBe('qr');
    expect(receipt.payments[0].amountCents).toBe(550800);
  });

  it('parses URL payload', () => {
    const p = parseQrPayload(
      'https://lk.platformaofd.ru/web/noauth/cheque/qrcode?t=20261201T2006&s=10.00&fn=1&i=2&fp=3&n=1',
    );
    expect(p.s).toBe('10.00');
  });
});
