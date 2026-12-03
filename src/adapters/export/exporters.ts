import type { Participant, Receipt, SettlementResult } from '../../domain/model/types';
import { formatCents, formatRub } from '../../domain/money/cents';

export type ExportLang = 'ru' | 'en';

const CSV_LABELS: Record<ExportLang, Record<string, string>> = {
  ru: {
    type: 'Тип',
    item: 'Товар',
    price: 'Цена',
    qty: 'Кол-во',
    sum: 'Сумма',
    participants: 'Участники',
    shared: 'Общий',
    personal: 'Индивидуальный',
    total: 'Итого',
    balance: 'Баланс',
    spent: 'Потратил(а/и)',
    paid: 'Заплатил(а/и)',
    from: 'Перевод от',
    to: 'Перевод кому',
    amount: 'Сумма',
    developer: 'Разработчик',
    repository: 'Репозиторий',
  },
  en: {
    type: 'Type',
    item: 'Item',
    price: 'Price',
    qty: 'Qty',
    sum: 'Amount',
    participants: 'Participants',
    shared: 'Shared',
    personal: 'Personal',
    total: 'Total',
    balance: 'Balance',
    spent: 'Spent',
    paid: 'Paid',
    from: 'Transfer from',
    to: 'Transfer to',
    amount: 'Amount',
    developer: 'Developer',
    repository: 'Repository',
  },
};

export function exportSettlementCsv(
  receipt: Receipt,
  participants: Participant[],
  settlement: SettlementResult,
  lang: ExportLang = 'ru',
): string {
  const L = CSV_LABELS[lang];
  const rows: string[][] = [[L.type, L.item, L.price, L.qty, L.sum, L.participants]];
  for (const item of receipt.items) {
    const names =
      item.isShared || item.consumers.length === 0
        ? participants.map((p) => p.name)
        : item.consumers.map((id) => participants.find((p) => p.id === id)?.name ?? id);
    rows.push([
      item.isShared ? L.shared : L.personal,
      item.name,
      formatCents(item.priceCents),
      String(item.quantity),
      formatCents(item.totalCents),
      names.join(', '),
    ]);
  }
  rows.push([]);
  rows.push([L.total, '', '', '', formatCents(settlement.totalCents), '']);
  for (const b of settlement.balances) {
    const name = participants.find((p) => p.id === b.participantId)?.name ?? b.participantId;
    rows.push([
      L.balance,
      name,
      formatCents(b.consumedCents),
      formatCents(b.paidCents),
      formatCents(b.balanceCents),
      '',
    ]);
  }
  rows.push([]);
  rows.push([L.from, L.to, L.amount, '', '', '']);
  for (const t of settlement.transfers) {
    const from =
      participants.find((p) => p.id === t.fromParticipantId)?.name ?? t.fromParticipantId;
    const to = participants.find((p) => p.id === t.toParticipantId)?.name ?? t.toParticipantId;
    rows.push([from, to, formatCents(t.amountCents), '', '', '']);
  }
  rows.push([]);
  rows.push([`© ${new Date().getFullYear()} RECEIPT-SPLIT`, '', '', '', '', '']);
  rows.push([L.developer, 'https://github.com/KnowerLife', '', '', '', '']);
  rows.push([L.repository, 'https://github.com/KnowerLife/RECEIPT-SPLIT', '', '', '', '']);
  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';'))
    .join('\n');
  return '\uFEFF' + csv;
}

export function exportReceiptJson(receipt: Receipt, participants: Participant[]): string {
  return JSON.stringify(
    {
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
    },
    null,
    2,
  );
}

export function settlementToText(
  participants: Participant[],
  settlement: SettlementResult,
  lang: ExportLang = 'ru',
): string {
  const isEn = lang === 'en';
  const lines: string[] = [`${isEn ? 'Total' : 'Итого'}: ${formatRub(settlement.totalCents)}`];
  for (const b of settlement.balances) {
    const name = participants.find((p) => p.id === b.participantId)?.name ?? b.participantId;
    lines.push(
      isEn
        ? `${name}: spent ${formatRub(b.consumedCents)}, paid ${formatRub(b.paidCents)}, balance ${formatRub(b.balanceCents)}`
        : `${name}: потратил(а/и) ${formatRub(b.consumedCents)}, заплатил(а/и) ${formatRub(b.paidCents)}, баланс ${formatRub(b.balanceCents)}`,
    );
  }
  if (settlement.transfers.length) {
    lines.push(isEn ? 'Transfers:' : 'Переводы:');
    for (const t of settlement.transfers) {
      const from =
        participants.find((p) => p.id === t.fromParticipantId)?.name ?? t.fromParticipantId;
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
