import type {
  Participant,
  Receipt,
  SettlementResult,
  SettlementTransfer,
  MoneyCents,
} from '../model/types';
import { splitCents, sumCents, formatRub } from '../money/cents';

export function calculateSettlement(
  receipt: Receipt,
  participants: Participant[],
): SettlementResult {
  const warnings: string[] = [];
  const unassignedItemIds: string[] = [];
  const consumed = new Map<string, MoneyCents>();
  const paid = new Map<string, MoneyCents>();

  for (const p of participants) {
    consumed.set(p.id, 0);
    paid.set(p.id, 0);
  }

  const totalCents = sumCents(receipt.items.map((i) => i.totalCents));

  for (const item of receipt.items) {
    const consumerIds =
      item.isShared || item.consumers.length === 0 ? participants.map((p) => p.id) : item.consumers;
    if (consumerIds.length === 0) {
      unassignedItemIds.push(item.id);
      warnings.push(`Позиция "${item.name}" не назначена никому.`);
      continue;
    }
    if (!item.isShared && item.consumers.length === 0) {
      unassignedItemIds.push(item.id);
    }
    const validConsumers = consumerIds.filter((id) => consumed.has(id));
    if (validConsumers.length === 0) {
      unassignedItemIds.push(item.id);
      warnings.push(`Позиция "${item.name}" назначена отсутствующим участникам.`);
      continue;
    }
    const shares = splitCents(item.totalCents, validConsumers.length);
    validConsumers.forEach((id, idx) => {
      consumed.set(id, (consumed.get(id) ?? 0) + shares[idx]);
    });
  }

  for (const payment of receipt.payments) {
    if (!paid.has(payment.participantId)) {
      warnings.push(`Платёж привязан к неизвестному участнику: ${payment.participantId}`);
      continue;
    }
    paid.set(payment.participantId, (paid.get(payment.participantId) ?? 0) + payment.amountCents);
  }

  const paidTotal = sumCents(receipt.payments.map((p) => p.amountCents));
  if (receipt.payments.length > 0 && paidTotal !== totalCents) {
    warnings.push(
      `Сумма оплат (${formatRub(paidTotal)}) не совпадает с суммой чека (${formatRub(totalCents)}).`,
    );
  }

  const balances = participants.map((p) => {
    const consumedCents = consumed.get(p.id) ?? 0;
    const paidCents = paid.get(p.id) ?? 0;
    return {
      participantId: p.id,
      consumedCents,
      paidCents,
      balanceCents: paidCents - consumedCents,
    };
  });

  const transfers = minimizeTransfers(balances.map((b) => ({ ...b })));

  return {
    totalCents,
    balances,
    transfers,
    unassignedItemIds: [...new Set(unassignedItemIds)],
    warnings,
  };
}

function minimizeTransfers(
  balances: Array<{ participantId: string; balanceCents: MoneyCents }>,
): SettlementTransfer[] {
  const creditors = balances
    .filter((b) => b.balanceCents > 0)
    .map((b) => ({ id: b.participantId, amount: b.balanceCents }))
    .sort((a, b) => b.amount - a.amount);
  const debtors = balances
    .filter((b) => b.balanceCents < 0)
    .map((b) => ({ id: b.participantId, amount: -b.balanceCents }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amount = Math.min(debtor.amount, creditor.amount);
    if (amount > 0) {
      transfers.push({
        fromParticipantId: debtor.id,
        toParticipantId: creditor.id,
        amountCents: amount,
      });
    }
    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }
  return transfers;
}
