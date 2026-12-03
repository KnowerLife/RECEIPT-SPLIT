import { describe, expect, it } from 'vitest';
import { calculateSettlement } from '../../src/domain/split/calculateSettlement';
import type { Participant, Receipt } from '../../src/domain/model/types';

const participants: Participant[] = [
  { id: 'a', name: 'Алексей', colorIndex: 0 },
  { id: 'b', name: 'Мария', colorIndex: 1 },
  { id: 'c', name: 'Иван', colorIndex: 2 },
];

function baseReceipt(overrides: Partial<Receipt> = {}): Receipt {
  return {
    id: 'r1',
    title: 'Чек',
    currency: 'RUB',
    meta: { source: 'manual' },
    items: [],
    payments: [],
    ...overrides,
  };
}

describe('calculateSettlement', () => {
  it('splits shared item equally with deterministic penny remainder', () => {
    const result = calculateSettlement(
      baseReceipt({
        items: [
          {
            id: 'i1',
            name: 'Хлеб',
            priceCents: 100,
            quantity: 1,
            totalCents: 100,
            isShared: true,
            consumers: [],
          },
        ],
        payments: [{ id: 'p1', participantId: 'c', amountCents: 100 }],
      }),
      participants,
    );
    expect(result.balances.find((b) => b.participantId === 'a')?.consumedCents).toBe(34);
    expect(result.balances.find((b) => b.participantId === 'b')?.consumedCents).toBe(33);
    expect(result.balances.find((b) => b.participantId === 'c')?.consumedCents).toBe(33);
    expect(result.transfers).toEqual([
      { fromParticipantId: 'a', toParticipantId: 'c', amountCents: 34 },
      { fromParticipantId: 'b', toParticipantId: 'c', amountCents: 33 },
    ]);
  });

  it('handles individual consumers', () => {
    const result = calculateSettlement(
      baseReceipt({
        items: [
          {
            id: 'i1',
            name: 'Молоко',
            priceCents: 6075,
            quantity: 1,
            totalCents: 6075,
            isShared: false,
            consumers: ['a', 'b'],
          },
        ],
        payments: [{ id: 'p1', participantId: 'c', amountCents: 6075 }],
      }),
      participants,
    );
    expect(result.balances.find((b) => b.participantId === 'a')?.consumedCents).toBe(3038);
    expect(result.balances.find((b) => b.participantId === 'b')?.consumedCents).toBe(3037);
    expect(result.balances.find((b) => b.participantId === 'c')?.balanceCents).toBe(6075);
  });

  it('reports unassigned items', () => {
    const result = calculateSettlement(
      baseReceipt({
        items: [
          {
            id: 'i1',
            name: 'X',
            priceCents: 100,
            quantity: 1,
            totalCents: 100,
            isShared: false,
            consumers: [],
          },
        ],
      }),
      participants,
    );
    expect(result.unassignedItemIds).toContain('i1');
  });
});
