import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../src/adapters/receipt/csv/parseCsv';

describe('parseCsv', () => {
  it('parses semicolon CSV with header', () => {
    const csv = 'Товар;Цена;Количество\nХлеб;100,50;2\nМолоко;60,75;1';
    const receipt = parseCsv(csv);
    expect(receipt.items).toHaveLength(2);
    expect(receipt.items[0].name).toBe('Хлеб');
    expect(receipt.items[0].totalCents).toBe(20100);
    expect(receipt.items[1].totalCents).toBe(6075);
  });

  it('parses CSV without quantity', () => {
    const csv = 'name,price\nCoffee,3.50\nTea,2.00';
    const receipt = parseCsv(csv);
    expect(receipt.items).toHaveLength(2);
    expect(receipt.items[0].totalCents).toBe(350);
  });
});
