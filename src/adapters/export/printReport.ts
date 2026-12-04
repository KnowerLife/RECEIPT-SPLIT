import type {
  Participant,
  ReceiptItem,
  ReceiptGroup,
  SettlementResult,
} from '../../domain/model/types';
import { formatRub } from '../../domain/money/cents';

interface ReportData {
  participants: Participant[];
  settlement: SettlementResult;
  items: ReceiptItem[];
  receiptGroups: ReceiptGroup[];
  paymentsTotal: number;
  lang: 'ru' | 'en';
  t: (key: any, vars?: Record<string, string | number>) => string;
}

function esc(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openPrintReport(data: ReportData) {
  const { participants, settlement, items, paymentsTotal, lang, t } = data;
  const name = (id: string) => esc(participants.find((p) => p.id === id)?.name ?? id);
  const total = formatRub(settlement.totalCents);

  const balancesRows = settlement.balances
    .map((b) => {
      const p = participants.find((x) => x.id === b.participantId);
      const bal = b.balanceCents >= 0 ? `+${formatRub(b.balanceCents)}` : formatRub(b.balanceCents);
      const cls = b.balanceCents >= 0 ? 'pos' : 'neg';
      return `<tr>
      <td>${esc(p?.name ?? b.participantId)}</td>
      <td class="num">${formatRub(b.consumedCents)}</td>
      <td class="num">${formatRub(b.paidCents)}</td>
      <td class="num ${cls}"><strong>${bal}</strong></td>
    </tr>`;
    })
    .join('');

  const transferRows = settlement.transfers.length
    ? settlement.transfers
        .map(
          (tr) =>
            `<tr><td>${name(tr.fromParticipantId)} → ${name(tr.toParticipantId)}</td><td class="num"><strong>${formatRub(tr.amountCents)}</strong></td></tr>`,
        )
        .join('')
    : `<tr><td colspan="2" class="muted">${esc(t('noTransfers'))}</td></tr>`;

  const avg = participants.length > 0 ? Math.round(settlement.totalCents / participants.length) : 0;
  const paidPct =
    settlement.totalCents > 0
      ? Math.round((Math.min(paymentsTotal, settlement.totalCents) / settlement.totalCents) * 100)
      : 0;
  const expensive = items.length ? [...items].sort((a, b) => b.totalCents - a.totalCents)[0] : null;
  const sharedSorted = [...items].sort((a, b) => {
    const ac = a.isShared ? participants.length : a.consumers.length;
    const bc = b.isShared ? participants.length : b.consumers.length;
    return bc - ac;
  });
  const mostShared =
    sharedSorted[0] &&
    (sharedSorted[0].isShared ? participants.length : sharedSorted[0].consumers.length) > 1
      ? sharedSorted[0]
      : null;

  const peopleRows = participants
    .map((p) => {
      const myItems = items.filter((it) => it.isShared || it.consumers.includes(p.id));
      const names = myItems
        .slice(0, 5)
        .map((it) => esc(it.name))
        .join(', ');
      const more = myItems.length > 5 ? ` ${esc(t('more'))} ${myItems.length - 5}` : '';
      return `<tr><td><strong>${esc(p.name)}</strong> <span class="muted">(${myItems.length} ${esc(t('posCount'))})</span></td><td>${myItems.length ? names + more : `<span class="muted">${esc(t('noAssigned'))}</span>`}</td></tr>`;
    })
    .join('');

  const title = lang === 'en' ? 'RECEIPT-SPLIT — Report' : 'RECEIPT-SPLIT — Итог';
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  :root{--bg:#efe8dd;--paper:#fffdf8;--ink:#1f1a17;--muted:#6b635b;--border:#d7cdc0;--accent:#1f1a17;--pos:#2f6b3f;--neg:#a63a2b;}
  *{box-sizing:border-box} body{margin:0;background:var(--bg);color:var(--ink);font:12px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:12px;}
  .page{max-width:900px;margin:0 auto;display:grid;gap:10px}
  .card{background:var(--paper);border:1px dashed var(--border);padding:12px}
  h1{margin:0;font-size:22px;letter-spacing:-.02em} h2{margin:0 0 8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;border-bottom:1px dashed var(--border);padding-bottom:5px}
  .muted{color:var(--muted)} .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .total{display:flex;justify-content:space-between;align-items:baseline;font-size:20px;font-weight:700;padding:4px 0 10px;border-bottom:1px dashed var(--border);margin-bottom:8px}
  .total .label{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)}
  .total .amount{background:#efe6da;padding:2px 8px;border-radius:2px}
  table{width:100%;border-collapse:collapse} th,td{padding:4px 4px;border-bottom:1px dashed var(--border);text-align:left;vertical-align:top;font-size:11px}
  th{font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);font-weight:700}
  tr:last-child td{border-bottom:none}
  .pos{color:var(--pos)} .neg{color:var(--neg)}
  .stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px}
  .stat{border:1px dashed var(--border);padding:6px 8px;display:flex;justify-content:space-between;gap:8px;background:#f7f1e8;font-size:11px}
  .stat .k{color:var(--muted);font-size:10px} .stat .v{font-weight:700;text-align:right;font-size:11px}
  .foot{font-size:10px;color:var(--muted);text-align:center;margin-top:2px;line-height:1.5;border-top:1px dashed var(--border);padding-top:10px;display:grid;gap:4px;justify-items:center}
  .foot a{color:var(--muted);text-decoration:none;border-bottom:1px dashed var(--border)}
  .foot-links{display:flex;flex-wrap:wrap;gap:4px 12px;justify-content:center;align-items:center}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  @page{size:A4;margin:8mm}
  @media print{body{background:#fff;padding:0}.page{max-width:none;gap:8px}.card{box-shadow:none;padding:10px} h1{font-size:20px}}
  @media (max-width:640px){.stats{grid-template-columns:repeat(2,1fr)}.grid2{grid-template-columns:1fr}.total{font-size:18px}}
</style></head><body>
<div class="page">
  <div class="card">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap">
      <div>
        <div style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:2px">RECEIPT-SPLIT</div>
        <h1>${esc(t('result'))}</h1>
        <div class="muted" style="margin-top:2px;font-size:11px">${new Date().toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU')}</div>
      </div>
      <div class="total" style="margin:0;padding:0;border:0;gap:16px"><span class="label">${esc(t('totalSum'))}</span><span class="amount">${total}</span></div>
    </div>
  </div>

  <div class="grid2">
    <div class="card">
      <h2>${esc(t('balance'))}</h2>
      <table><thead><tr><th>${esc(t('participants'))}</th><th class="num">${esc(t('spent'))}</th><th class="num">${esc(t('paid'))}</th><th class="num">${esc(t('balance'))}</th></tr></thead><tbody>${balancesRows}</tbody></table>
    </div>
    <div class="card">
      <h2>${esc(t('whoTransfers'))}</h2>
      <table><tbody>${transferRows}</tbody></table>
    </div>
  </div>

  <div class="card">
    <h2>${esc(t('stats'))}</h2>
    <table><thead><tr><th style="width:28%">${esc(t('whoOrdered'))}</th><th></th></tr></thead><tbody>${peopleRows || `<tr><td colspan="2" class="muted">${esc(t('addParticipantsItems'))}</td></tr>`}</tbody></table>
    <div class="stats">
      <div class="stat"><span class="k">${esc(t('avgCheck'))}</span><span class="v">${formatRub(avg)}</span></div>
      <div class="stat"><span class="k">${esc(t('paidPct'))}</span><span class="v">${paidPct}%</span></div>
      <div class="stat"><span class="k">${esc(t('mostExpensive'))}</span><span class="v">${expensive ? esc(expensive.name) + ' · ' + formatRub(expensive.totalCents) : '—'}</span></div>
      <div class="stat"><span class="k">${esc(t('mostShared'))}</span><span class="v">${mostShared ? esc(mostShared.name) + ' · ' + (mostShared.isShared ? participants.length : mostShared.consumers.length) + ' ' + esc(t('people')) : '—'}</span></div>
    </div>
  </div>

  <div class="foot">
    <div>© ${new Date().getFullYear()} RECEIPT-SPLIT · ${esc(t('footerRights'))}</div>
    <div>${esc(t('footerNoStorage'))}</div>
    <div class="foot-links">
      <a href="https://github.com/KnowerLife" target="_blank" rel="noopener noreferrer">${esc(t('footerDev'))}</a>
      <a href="https://github.com/KnowerLife/RECEIPT-SPLIT" target="_blank" rel="noopener noreferrer">${esc(t('footerRepo'))}</a>
      <a href="https://receipt-split.ru/#faq" target="_blank" rel="noopener noreferrer">${esc(t('faq'))}</a>
      <a href="https://github.com/KnowerLife/RECEIPT-SPLIT/issues/new?template=bug_report.yml" target="_blank" rel="noopener noreferrer">${esc(t('footerBugReport'))}</a>
      <a href="https://github.com/KnowerLife/RECEIPT-SPLIT/issues/new?template=feature_request.yml" target="_blank" rel="noopener noreferrer">${esc(t('footerSuggestions'))}</a>
    </div>
  </div>
</div>
<script>window.onload=()=>{setTimeout(()=>window.print(),250)};</script>
</body></html>`;

  const w = window.open('', '_blank');
  if (!w) {
    // fallback: blob download as html then user can print
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `receiptsplit-report.${lang}.html`;
    a.click();
    URL.revokeObjectURL(a.href);
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
}
