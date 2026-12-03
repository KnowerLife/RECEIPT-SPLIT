import type { Participant, Payment, ReceiptGroup } from '../../domain/model/types';
import { formatRub, sumCents, rublesToCents } from '../../domain/money/cents';
import { useI18n } from '../../shared/lib/i18n';
import { toneClass } from '../lib/helpers';

interface Props {
  receiptGroups: ReceiptGroup[];
  payments: Payment[];
  participants: Participant[];
  totalCents: number;
  paymentsTotal: number;
  getReceiptTotal: (id: string) => number;
  onSetSinglePayer: (receiptId: string, participantId: string) => void;
  onUpsertPayment: (receiptId: string, participantId: string, amountCents: number) => void;
}

export function PaymentsSection({
  receiptGroups,
  payments,
  participants,
  totalCents,
  paymentsTotal,
  getReceiptTotal,
  onSetSinglePayer,
  onUpsertPayment,
}: Props) {
  const { t } = useI18n();
  return (
    <section className="section full" aria-labelledby="payment-title">
      <h2 id="payment-title">{t('payments')}</h2>
      <p className="hint">{t('paymentsHint')}</p>
      <div className="pay-grid">
        {receiptGroups.length === 0 ? (
          <p className="muted">{t('addReceiptFirst')}</p>
        ) : (
          receiptGroups.map((g) => {
            const rTotal = getReceiptTotal(g.id);
            const rPays = payments.filter((p) => p.receiptId === g.id && p.participantId);
            const rPaid = sumCents(rPays.map((p) => p.amountCents));
            const singlePayer =
              rPays.length === 1 && rPays[0].amountCents === rTotal ? rPays[0].participantId : null;
            const ok = rPaid === rTotal;
            return (
              <div key={g.id} className={`pay-card ${ok ? 'ok' : rPaid > 0 ? 'warn' : ''}`}>
                <div className="pay-head">
                  <span className="pay-title">{g.title}</span>
                  <span className="pay-sum">
                    {formatRub(rPaid)} / {formatRub(rTotal)}
                  </span>
                </div>
                <div className="small" style={{ marginBottom: 8 }}>
                  {t('whoPaidWhole')}
                </div>
                <div className="chips" style={{ gap: 6 }}>
                  {participants.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip selectable ${toneClass(p.colorIndex)} ${singlePayer === p.id ? 'selected' : ''}`}
                      onClick={() => onSetSinglePayer(g.id, singlePayer === p.id ? '' : p.id)}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
                <details className="compact" style={{ marginTop: 10 }}>
                  <summary>{t('splitPayment')}</summary>
                  <div className="stack" style={{ gap: 8, marginTop: 8 }}>
                    {participants.map((p) => {
                      const amt = rPays.find((x) => x.participantId === p.id)?.amountCents ?? 0;
                      return (
                        <div className="row" key={p.id} style={{ gap: 8, alignItems: 'center' }}>
                          <span className="small" style={{ minWidth: 90 }}>
                            {p.name}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={(amt / 100).toFixed(2)}
                            onChange={(e) =>
                              onUpsertPayment(g.id, p.id, rublesToCents(e.target.value))
                            }
                            aria-label={`${t('payments')} ${p.name} — ${g.title}`}
                            style={{ maxWidth: 130 }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </details>
                {!ok ? (
                  <p className="warning" style={{ margin: '8px 0 0' }}>
                    {rPaid === 0 ? t('paymentNotSet') : t('paymentMismatch')}
                  </p>
                ) : null}
              </div>
            );
          })
        )}
        {payments.some((p) => !p.receiptId) && (
          <div style={{ border: '1px dashed var(--border)', borderRadius: 4, padding: 10 }}>
            <strong style={{ fontSize: 13 }}>{t('otherPayments')}</strong>
            <p className="small">
              {formatRub(sumCents(payments.filter((p) => !p.receiptId).map((p) => p.amountCents)))}
            </p>
          </div>
        )}
      </div>
      <p className="small" style={{ marginTop: 12 }}>
        {t('totalReceipts')} {formatRub(totalCents)} · {t('totalPayments')}{' '}
        {formatRub(paymentsTotal)}
      </p>
      {paymentsTotal !== totalCents ? <p className="warning">{t('totalsMismatch')}</p> : null}
    </section>
  );
}
