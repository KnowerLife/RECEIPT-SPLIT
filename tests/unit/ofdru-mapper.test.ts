import { describe, expect, it } from 'vitest';
import { isOfdRuReceiptResponse, mapOfdRuReceiptResponse } from '../../src/adapters/receipt/api/ofdRuMapper';

describe('OFD.ru QR Cash mapper', () => {
  it('maps receipt response to domain Receipt', () => {
    const payload = {
      Success: true,
      Data: {
        FnNumber: '9286000100012345',
        DocNumber: 356,
        DecimalFiscalSign: '987654321',
        Document: {
          User: 'ООО Тест',
          UserInn: '7701234567',
          DateTime: '2019-04-08T10:46:00',
          Amount_Total: 74204,
          Items: [
            { Name: 'Товар А', Price: 74204, Quantity: 1, Total: 74204, NDS_Rate: 1 },
          ],
        },
      },
    };
    expect(isOfdRuReceiptResponse(payload)).toBe(true);
    const receipt = mapOfdRuReceiptResponse(payload);
    expect(receipt.meta.source).toBe('api');
    expect(receipt.meta.fn).toBe('9286000100012345');
    expect(receipt.items[0].name).toBe('Товар А');
    expect(receipt.items[0].totalCents).toBe(74204);
    expect(receipt.items[0].vatRate).toBe(20);
    expect(receipt.payments[0].amountCents).toBe(74204);
  });
});
