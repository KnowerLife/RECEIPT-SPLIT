import { describe, expect, it } from 'vitest';
import { parsePlatformaOfdHtml } from '../../src/adapters/receipt/ofd-html/parsePlatformaOfdHtml';

const sampleHtml = `
<html><body><table><tr><td>
  <span>ООО "ДМ"</span><span>ИНН 9729777779</span><span>01.12.2026 20:06</span><span>Смена 243</span>
  <table><tr><td><b>1: Туфли для девочек:ЧЁрный:33</b></td></tr>
  <tr><td>1 шт. x 999.00</td></tr>
  <tr><td>Общая стоимость позиции с учетом скидок и наценок</td><td>999.00</td></tr>
  <tr><td>Ставка НДС</td><td>ставка 10%</td></tr>
  <tr><td>Способ расчета</td><td>ПОЛНЫЙ РАСЧЕТ</td></tr></table>
  <table><tr><td><b>2: Пакет Эко 2 средний 700*400</b></td></tr>
  <tr><td>1 шт. x 12.00</td></tr>
  <tr><td>Общая стоимость позиции с учетом скидок и наценок</td><td>12.00</td></tr>
  <tr><td>Ставка НДС</td><td>ставка 22%</td></tr>
  <tr><td>Способ расчета</td><td>ПОЛНЫЙ РАСЧЕТ</td></tr></table>
  <table><tr><td><b>ИТОГ</b></td><td>= 1011.00</td></tr></table>
  <table><tr><td>N ФН</td><td>7384440800486816</td></tr></table>
  <table><tr><td>N ФД</td><td>46231</td></tr></table>
  <table><tr><td>ФПД</td><td>2616226974</td></tr></table>
  <a href="https://lk.platformaofd.ru/web/noauth/cheque/qrcode?t=20261201T2006&s=1011.00&fn=7384440800486816&i=46231&fp=2616226974&n=1">qr</a>
</td></tr></table></body></html>`;

describe('parsePlatformaOfdHtml', () => {
  it('parses items, total and fiscal metadata', () => {
    const receipt = parsePlatformaOfdHtml(sampleHtml);
    expect(receipt.items).toHaveLength(2);
    expect(receipt.items[0].name).toBe('Туфли для девочек:ЧЁрный:33');
    expect(receipt.items[0].totalCents).toBe(99900);
    expect(receipt.items[0].vatRate).toBe(10);
    expect(receipt.items[1].totalCents).toBe(1200);
    expect(receipt.items[1].vatRate).toBe(22);
    expect(receipt.meta.fn).toBe('7384440800486816');
    expect(receipt.meta.fd).toBe('46231');
    expect(receipt.meta.fp).toBe('2616226974');
    expect(receipt.meta.qr).toContain('qrcode');
    expect(receipt.payments[0].amountCents).toBe(101100);
  });
});
