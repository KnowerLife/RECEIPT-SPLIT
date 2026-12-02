import { describe, expect, it } from 'vitest';
import { parseReceiptText } from '../../src/adapters/receipt/pdf/parsePdf';

describe('parseReceiptText spectr simplified receipt', () => {
  it('parses dot-numbered items with × and ₽', () => {
    const text = `Покупка от 1 Декабря 2026, 19:15 на 10 265, 00 ₽
1. Елочный шар 6 шт, красн, 8 см, SYQB2-0126139
1 шт. × 799,00 ₽ 799,00 ₽
2. Скатерть 140 х 180 см, 100% пэ, Y4-14028
1 шт. × 690,00 ₽ 690,00 ₽
13. Лента текстиль, 2280 х 2.5 см, красн, атлас, Y4-13103
2 шт. × 159,00 ₽ 318,00 ₽
16. Пакет - майка 45 х 70 см, Порядок
2 шт. × 11,00 ₽ 22,00 ₽
Проверка чека
ФН 7380440903748281
ФД 58296
ФПД 256601749`;
    const receipt = parseReceiptText(text);
    expect(receipt.items.length).toBe(4);
    expect(receipt.items[0].totalCents).toBe(79900);
    expect(receipt.items[2].quantity).toBe(2);
    expect(receipt.items[2].totalCents).toBe(31800);
    expect(receipt.items[3].totalCents).toBe(2200);
    expect(receipt.meta.fn).toBe('7380440903748281');
    expect(receipt.meta.fd).toBe('58296');
    expect(receipt.meta.fp).toBe('256601749');
    expect(receipt.payments[0].amountCents).toBe(1026500);
  });
});
