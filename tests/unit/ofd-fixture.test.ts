import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parsePlatformaOfdHtml } from '../../src/adapters/receipt/ofd-html/parsePlatformaOfdHtml';

describe('Platforma OFD fixture', () => {
  it('parses saved fixture', () => {
    const html = readFileSync(
      resolve(__dirname, '../fixtures/ofd/platforma-ofd-sample.html'),
      'utf-8',
    );
    const receipt = parsePlatformaOfdHtml(html);
    expect(receipt.items).toHaveLength(5);
    expect(receipt.items[4].name).toContain('Пакет');
    expect(receipt.meta.fn).toBe('7384440800486816');
    expect(receipt.meta.fd).toBe('46231');
    expect(receipt.meta.fp).toBe('2616226974');
    expect(receipt.payments[0].amountCents).toBe(550800);
  });
});
