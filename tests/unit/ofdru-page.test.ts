import { describe, expect, it } from 'vitest';
import { parseOfdRuPageHtml } from '../../src/adapters/receipt/ofd-link/parseOfdLink';

describe('parseOfdRuPageHtml', () => {
  it('parses fiscal-json from OFD.ru receipt page', () => {
    const html = `<html><body><pre class="fiscal-json">{
  "1048": "ООО Спектр",
  "1018": "3663157837",
  "1012": "2026-12-01T19:15:00",
  "1020": 1026500,
  "1040": 58296,
  "1041": "7380440903748281",
  "1077": "MQQPS26V",
  "1059": [
    { "1030": "Елочный шар", "1023": 1, "1079": 79900, "1043": 79900, "1199": 11 },
    { "1030": "Лента", "1023": 2, "1079": 15900, "1043": 31800, "1199": 11 }
  ]
}</pre></body></html>`;
    const receipt = parseOfdRuPageHtml(html, 'https://ofd.ru/c/test#full');
    expect(receipt).not.toBeNull();
    expect(receipt!.items).toHaveLength(2);
    expect(receipt!.items[0].name).toBe('Елочный шар');
    expect(receipt!.items[0].totalCents).toBe(79900);
    expect(receipt!.items[1].quantity).toBe(2);
    expect(receipt!.items[1].totalCents).toBe(31800);
    expect(receipt!.items[1].vatRate).toBe(22); // 1199=11 => 22%
    expect(receipt!.meta.fn).toBe('7380440903748281');
    expect(receipt!.meta.fd).toBe('58296');
    expect(receipt!.meta.fp).toBe('MQQPS26V');
    expect(receipt!.payments[0].amountCents).toBe(1026500);
  });
});
