import type { Participant, Receipt, ReceiptItem, SettlementResult } from '../../domain/model/types';
import { formatRub } from '../../domain/money/cents';
import { useI18n, type Lang } from '../../shared/lib/i18n';
import { toneClass } from '../lib/helpers';
import {
  downloadBlob,
  exportReceiptJson,
  exportSettlementCsv,
} from '../../adapters/export/exporters';

interface Props {
  settlement: SettlementResult;
  participants: Participant[];
  receipt: Receipt;
  items: ReceiptItem[];
  totalCents: number;
  paymentsTotal: number;
  lang: Lang;
  copyNotice: string | null;
  onCopySummary: () => void;
  onShareLink: () => void;
  onDownloadPdf: () => void;
  onShareSocial: (network: 'vk' | 'tg' | 'wa' | 'max') => void;
}

export function ResultsSection({
  settlement,
  participants,
  receipt,
  items,
  totalCents,
  paymentsTotal,
  lang,
  copyNotice,
  onCopySummary,
  onShareLink,
  onDownloadPdf,
  onShareSocial,
}: Props) {
  const { t } = useI18n();

  const assignedItems = items.filter((it) => it.isShared || it.consumers.length > 0);
  const avg = participants.length > 0 ? Math.round(totalCents / participants.length) : 0;
  const paidPct =
    totalCents > 0 ? Math.round((Math.min(paymentsTotal, totalCents) / totalCents) * 100) : 0;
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

  return (
    <>
      <section className="section full" aria-labelledby="result-title">
        <h2 id="result-title">{t('result')}</h2>
        <p className="hint">{t('resultHint')}</p>
        <div className="total">
          <span className="label">{t('totalSum')}</span>
          <span className="total-amount">{formatRub(settlement.totalCents)}</span>
        </div>
        {settlement.warnings.map((w: string, i: number) => (
          <p className="warning" key={i}>
            {w}
          </p>
        ))}
        <div style={{ marginTop: 12 }}>
          {settlement.balances.map((b) => {
            const p = participants.find((x) => x.id === b.participantId);
            return (
              <div className="balance-row" key={b.participantId}>
                <div className="balance-name">{p?.name ?? b.participantId}</div>
                <div className="balance-stats">
                  <div className="balance-stat">
                    <span className="label">{t('spent')}</span>
                    <span>{formatRub(b.consumedCents)}</span>
                  </div>
                  <div className="balance-stat">
                    <span className="label">{t('paid')}</span>
                    <span>{formatRub(b.paidCents)}</span>
                  </div>
                  <div className="balance-stat">
                    <span className="label">{t('balance')}</span>
                    <strong className={b.balanceCents >= 0 ? 'positive' : 'negative'}>
                      {b.balanceCents >= 0
                        ? `+${formatRub(b.balanceCents)}`
                        : formatRub(b.balanceCents)}
                    </strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <h3
          style={{
            margin: '20px 0 10px',
            fontSize: 12,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--ink-muted)',
          }}
        >
          {t('whoTransfers')}
        </h3>
        {settlement.transfers.length ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {settlement.transfers.map((tr, idx) => {
              const fromP = participants.find((p) => p.id === tr.fromParticipantId);
              const toP = participants.find((p) => p.id === tr.toParticipantId);
              const from = fromP?.name ?? tr.fromParticipantId;
              const to = toP?.name ?? tr.toParticipantId;
              return (
                <div className="transfer-row" key={idx}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      className={`chip ${fromP ? toneClass(fromP.colorIndex) : ''}`}
                      style={{ padding: '2px 8px', minHeight: 24, fontSize: 12 }}
                    >
                      {from}
                    </span>
                    <span className="small">→</span>
                    <span
                      className={`chip ${toP ? toneClass(toP.colorIndex) : ''}`}
                      style={{ padding: '2px 8px', minHeight: 24, fontSize: 12 }}
                    >
                      {to}
                    </span>
                  </span>
                  <strong>{formatRub(tr.amountCents)}</strong>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted">{t('noTransfers')}</p>
        )}

        <div className="share-bar">
          <div className="share-bar-title">{t('shareResult')}</div>
          <div className="share-bar-actions">
            <button type="button" className="btn secondary sm" onClick={onCopySummary}>
              {t('copySummary')}
            </button>
            <button type="button" className="btn secondary sm" onClick={onShareLink}>
              {t('share')}
            </button>
            <button type="button" className="btn secondary sm" onClick={onDownloadPdf}>
              {t('downloadPdf')}
            </button>
            <button
              type="button"
              className="btn secondary sm"
              onClick={() =>
                downloadBlob(
                  'receipt-split.csv',
                  exportSettlementCsv(receipt, participants, settlement, lang),
                  'text/csv;charset=utf-8',
                )
              }
            >
              CSV
            </button>
            <button
              type="button"
              className="btn secondary sm"
              onClick={() =>
                downloadBlob(
                  'receipt-split.json',
                  exportReceiptJson(receipt, participants),
                  'application/json',
                )
              }
            >
              JSON
            </button>
            <button type="button" className="btn secondary sm" onClick={() => onShareSocial('vk')}>
              VK
            </button>
            <button type="button" className="btn secondary sm" onClick={() => onShareSocial('tg')}>
              Telegram
            </button>
            <button type="button" className="btn secondary sm" onClick={() => onShareSocial('wa')}>
              WhatsApp
            </button>
            <button type="button" className="btn secondary sm" onClick={() => onShareSocial('max')}>
              Max
            </button>
          </div>
          {copyNotice ? (
            <span className="small" role="status" style={{ width: '100%' }}>
              {copyNotice}
            </span>
          ) : null}
        </div>
      </section>

      <section className="section full" aria-labelledby="stats-title">
        <h2 id="stats-title">{t('stats')}</h2>
        <p className="hint">{t('statsHint')}</p>
        <div className="stats-grid">
          <div className="stats-card">
            <h3 className="stats-card-title">{t('whoOrdered')}</h3>
            <p className="small">
              {assignedItems.length} {t('distributed')}
            </p>
            {participants.length === 0 || items.length === 0 ? (
              <p className="muted" style={{ marginTop: 8 }}>
                {t('addParticipantsItems')}
              </p>
            ) : (
              <div className="stats-people">
                {participants.map((p) => {
                  const myItems = items.filter((it) => it.isShared || it.consumers.includes(p.id));
                  return (
                    <div key={p.id} className="stats-person">
                      <div className="stats-person-name">
                        <span
                          className={`chip ${toneClass(p.colorIndex)}`}
                          style={{ padding: '2px 8px', minHeight: 24, fontSize: 12 }}
                        >
                          {p.name}
                        </span>
                        <span className="small">
                          {myItems.length} {t('posCount')}
                        </span>
                      </div>
                      {myItems.length ? (
                        <div className="small" style={{ marginTop: 4 }}>
                          {myItems
                            .slice(0, 4)
                            .map((it) => it.name)
                            .join(', ')}
                          {myItems.length > 4 ? ` ${t('more')} ${myItems.length - 4}` : ''}
                        </div>
                      ) : (
                        <div className="small" style={{ marginTop: 4 }}>
                          {t('noAssigned')}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="stats-metrics">
            <div className="stats-metric">
              <span className="label">{t('avgCheck')}</span>
              <strong>{formatRub(avg)}</strong>
            </div>
            <div className="stats-metric">
              <span className="label">{t('paidPct')}</span>
              <strong>{paidPct}%</strong>
            </div>
            <div className="stats-metric">
              <span className="label">{t('mostExpensive')}</span>
              <strong title={expensive?.name}>
                {expensive ? `${expensive.name} · ${formatRub(expensive.totalCents)}` : '—'}
              </strong>
            </div>
            <div className="stats-metric">
              <span className="label">{t('mostShared')}</span>
              <strong title={mostShared?.name}>
                {mostShared
                  ? `${mostShared.name} · ${mostShared.isShared ? participants.length : mostShared.consumers.length} ${t('people')}`
                  : '—'}
              </strong>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
