import { describe, expect, it } from 'vitest';
import { parseReceiptText } from '../../src/adapters/receipt/pdf/parsePdf';

describe('parseReceiptText', () => {
  it('parses Platforma PDF-like text', () => {
    const text = `ООО "ДМ" ИНН 9729777779
1: Туфли для девочек:ЧЁрный:33
x 1 шт. 999.00
Общая стоимость позиции с учетом скидок и наценок 999.00
Ставка НДС ставка 10%
Способ расчета ПОЛНЫЙ РАСЧЕТ
2: Пакет Эко 2 средний 700*400
x 1 шт. 12.00
Общая стоимость позиции с учетом скидок и наценок 12.00
Ставка НДС ставка 22%
Способ расчета ПОЛНЫЙ РАСЧЕТ
ИТОГ = 1011.00
N ФН 7384440800486816
N ФД 46231
ФПД 2616226974`;
    const receipt = parseReceiptText(text);
    expect(receipt.items.length).toBeGreaterThanOrEqual(2);
    expect(receipt.items[0].totalCents).toBe(99900);
    expect(receipt.payments[0].amountCents).toBe(101100);
    expect(receipt.meta.fn).toBe('7384440800486816');
  });
});
