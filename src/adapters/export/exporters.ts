import type { Participant, Receipt, SettlementResult } from '../../domain/model/types';
import { formatCents, formatRub } from '../../domain/money/cents';

export function exportSettlementCsv(receipt: Receipt, participants: Participant[], settlement: SettlementResult): string {
  const rows: string[][] = [['Тип', 'Товар', 'Цена', 'Кол-во', 'Сумма', 'Участники']];
  for (const item of receipt.items) {
    const names = item.isShared || item.consumers.length === 0
      ? participants.map((p) => p.name)
      : item.consumers.map((id) => participants.find((p) => p.id === id)?.name ?? id);
    rows.push([item.isShared ? 'Общий' : 'Индивидуальный', item.name, formatCents(item.priceCents), String(item.quantity), formatCents(item.totalCents), names.join(', ')]);
  }
  rows.push([]);
  rows.push(['Итого', '', '', '', formatCents(settlement.totalCents), '']);
  for (const b of settlement.balances) {
    const name = participants.find((p) => p.id === b.participantId)?.name ?? b.participantId;
    rows.push(['Баланс', name, formatCents(b.consumedCents), formatCents(b.paidCents), formatCents(b.balanceCents), '']);
  }
  rows.push([]);
  rows.push(['Перевод от', 'Перевод кому', 'Сумма', '', '', '']);
  for (const t of settlement.transfers) {
    const from = participants.find((p) => p.id === t.fromParticipantId)?.name ?? t.fromParticipantId;
    const to = participants.find((p) => p.id === t.toParticipantId)?.name ?? t.toParticipantId;
    rows.push([from, to, formatCents(t.amountCents), '', '', '']);
  }
  rows.push([]);
  rows.push([`© ${new Date().getFullYear()} RECEIPT-SPLIT`, '', '', '', '', '']);
  rows.push(['Developer', 'https://github.com/KnowerLife', '', '', '', '']);
  rows.push(['Repository', 'https://github.com/KnowerLife/RECEIPT-SPLIT', '', '', '', '']);
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
  return '\uFEFF' + csv;
}

export function exportReceiptJson(receipt: Receipt, participants: Participant[]): string {
  return JSON.stringify({
    version: 1,
    receipt,
    participants,
    meta: {
      generator: 'RECEIPT-SPLIT',
      copyright: `© ${new Date().getFullYear()} RECEIPT-SPLIT`,
      developer: 'https://github.com/KnowerLife',
      repository: 'https://github.com/KnowerLife/RECEIPT-SPLIT',
      exportedAt: new Date().toISOString(),
    },
  }, null, 2);
}

export function settlementToText(participants: Participant[], settlement: SettlementResult): string {
  const lines: string[] = [`Итого: ${formatRub(settlement.totalCents)}`];
  for (const b of settlement.balances) {
    const name = participants.find((p) => p.id === b.participantId)?.name ?? b.participantId;
    lines.push(`${name}: потратил(а/и) ${formatRub(b.consumedCents)}, заплатил(а/и) ${formatRub(b.paidCents)}, баланс ${formatRub(b.balanceCents)}`);
  }
  if (settlement.transfers.length) {
    lines.push('Переводы:');
    for (const t of settlement.transfers) {
      const from = participants.find((p) => p.id === t.fromParticipantId)?.name ?? t.fromParticipantId;
      const to = participants.find((p) => p.id === t.toParticipantId)?.name ?? t.toParticipantId;
      lines.push(`- ${from} -> ${to}: ${formatRub(t.amountCents)}`);
    }
  }
  lines.push('');
  lines.push(`© ${new Date().getFullYear()} RECEIPT-SPLIT`);
  lines.push('https://github.com/KnowerLife/RECEIPT-SPLIT');
  return lines.join('\n');
}

export function downloadBlob(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
