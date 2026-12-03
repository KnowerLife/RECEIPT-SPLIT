import { describe, expect, it } from 'vitest';

const apiUrl = process.env.REAL_RECEIPT_API_URL;
const qr = process.env.REAL_RECEIPT_QR;
const fn = process.env.REAL_RECEIPT_FN;
const fd = process.env.REAL_RECEIPT_FD;
const fp = process.env.REAL_RECEIPT_FP;

const enabled = Boolean(apiUrl && (qr || (fn && fd && fp)));

describe.skipIf(!enabled)('real provider integration (env-gated)', () => {
  it('resolves receipt from real provider through proxy', async () => {
    const res = await fetch(apiUrl!, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(qr ? { qr } : { fn, fd, fp }),
    });
    expect(res.ok).toBe(true);
    const data = await res.json();
    expect(data).toBeTruthy();
  });
});
