import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../../src/adapters/receipt/csv/parseCsv';
import { parsePlatformaOfdHtml } from '../../src/adapters/receipt/ofd-html/parsePlatformaOfdHtml';
import { parseQrPayload, receiptFromQrPayload } from '../../src/adapters/receipt/qr/parseQrPayload';
import { parseOfdRuPageHtml } from '../../src/adapters/receipt/ofd-link/parseOfdLink';
import {
  mapOfdRuReceiptResponse,
  isOfdRuReceiptResponse,
} from '../../src/adapters/receipt/api/ofdRuMapper';
import { parseReceiptText } from '../../src/adapters/receipt/pdf/parsePdf';
import type { Receipt } from '../../src/domain/model/types';

function assertReceipt(receipt: Receipt) {
  expect(receipt).toBeTruthy();
  expect(typeof receipt.id).toBe('string');
  expect(receipt.id.length).toBeGreaterThan(0);
  expect(typeof receipt.title).toBe('string');
  expect(receipt.currency).toBe('RUB');
  expect(Array.isArray(receipt.items)).toBe(true);
  expect(Array.isArray(receipt.payments)).toBe(true);
  expect(receipt.meta).toBeTruthy();
  expect(typeof receipt.meta.source).toBe('string');
  for (const item of receipt.items) {
    expect(typeof item.id).toBe('string');
    expect(typeof item.name).toBe('string');
    expect(Number.isInteger(item.priceCents)).toBe(true);
    expect(Number.isInteger(item.totalCents)).toBe(true);
    expect(typeof item.quantity).toBe('number');
    expect(Array.isArray(item.consumers)).toBe(true);
    expect(typeof item.isShared).toBe('boolean');
  }
  for (const p of receipt.payments) {
    expect(typeof p.id).toBe('string');
    expect(Number.isInteger(p.amountCents)).toBe(true);
  }
}

describe('adapter contracts', () => {
  it('CSV parser returns valid Receipt', () => {
    const csv = 'name;price;quantity\nMilk;120.50;2\nBread;50;1';
    const receipt = parseCsv(csv);
    assertReceipt(receipt);
    expect(receipt.items.length).toBe(2);
  });

  it('Platforma OFD HTML parser returns valid Receipt', () => {
    const html = readFileSync(
      resolve(process.cwd(), 'tests/fixtures/ofd/platforma-ofd-sample.html'),
      'utf-8',
    );
    const receipt = parsePlatformaOfdHtml(html);
    assertReceipt(receipt);
  });

  it('QR payload parser returns valid Receipt', () => {
    const payload = parseQrPayload(
      't=20250701T1200&s=123.45&fn=1234567890123456&i=12345&fp=1234567890&n=1',
    );
    expect(payload).toBeTruthy();
    const receipt = receiptFromQrPayload(payload!);
    assertReceipt(receipt);
    expect(receipt.meta.source).toBe('qr');
  });

  it('OFD.ru mapper returns valid Receipt', () => {
    const payload = {
      Data: {
        FnNumber: '1234567890123456',
        DocNumber: '42',
        DecimalFiscalSign: '987654321',
        Document: {
          User: 'Test Shop',
          DateTime: '2026-01-01T12:00:00',
          Amount_Total: 15000,
          Items: [{ Name: 'Item 1', Price: 15000, Quantity: 1, Total: 15000, NDS_Rate: 1 }],
        },
      },
    };
    expect(isOfdRuReceiptResponse(payload)).toBe(true);
    const receipt = mapOfdRuReceiptResponse(payload);
    assertReceipt(receipt);
  });

  it('OFD.ru page parser handles non-receipt HTML safely', () => {
    const html = readFileSync(resolve(process.cwd(), 'tests/fixtures/broken/broken.html'), 'utf-8');
    const receipt = parseOfdRuPageHtml(html);
    expect(receipt).toBeNull();
  });
});

describe('broken receipt fixtures', () => {
  it('broken CSV does not crash unexpectedly', () => {
    const csv = readFileSync(resolve(process.cwd(), 'tests/fixtures/broken/broken.csv'), 'utf-8');
    try {
      const receipt = parseCsv(csv);
      assertReceipt(receipt);
    } catch (e) {
      expect(e).toBeInstanceOf(Error);
    }
  });

  it('broken HTML does not crash and returns Receipt shape', () => {
    const html = readFileSync(resolve(process.cwd(), 'tests/fixtures/broken/broken.html'), 'utf-8');
    const receipt = parsePlatformaOfdHtml(html);
    assertReceipt(receipt);
  });

  it('malformed QR payload is handled safely', () => {
    for (const bad of ['garbage', '']) {
      try {
        const r = parseQrPayload(bad);
        expect(r === null || typeof r === 'object').toBe(true);
      } catch (e) {
        expect(e).toBeInstanceOf(Error);
      }
    }
  });

  it('broken JSON fixture is parseable but not a valid receipt shape', () => {
    const raw = readFileSync(resolve(process.cwd(), 'tests/fixtures/broken/broken.json'), 'utf-8');
    const parsed = JSON.parse(raw);
    expect(parsed).toBeTruthy();
    expect(Array.isArray((parsed as any).items)).toBe(false);
  });
});

describe('pdf/image text adapter contracts', () => {
  it('parseReceiptText returns valid Receipt and sets source', () => {
    const text = `ООО "Тест"
1: Молоко
x 2 шт. 100.00
Общая стоимость позиции с учетом скидок и наценок 200.00
ИТОГ = 200.00`;
    const receipt = parseReceiptText(text, 'pdf');
    assertReceipt(receipt);
    expect(receipt.meta.source).toBe('pdf');
  });

  it('parseReceiptText supports image source provenance', () => {
    const receipt = parseReceiptText('garbage text without items', 'image');
    assertReceipt(receipt);
    expect(receipt.meta.source).toBe('image');
    expect(receipt.items.length).toBe(0);
  });

  it('broken/empty text does not crash parseReceiptText', () => {
    for (const input of ['', '   ', '\n\n', '???!!!', '0'.repeat(10000)]) {
      const receipt = parseReceiptText(input, 'pdf');
      assertReceipt(receipt);
    }
  });
});
