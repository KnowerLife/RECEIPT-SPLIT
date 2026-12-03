import type { ReceiptGroup, ReceiptItem } from '../../domain/model/types';
import { formatRub, sumCents } from '../../domain/money/cents';
import { useI18n } from '../../shared/lib/i18n';

interface Props {
  receiptGroups: ReceiptGroup[];
  items: ReceiptItem[];
}

export function LoadedReceiptsSection({ receiptGroups, items }: Props) {
  const { t } = useI18n();
  return (
    <section className="section full" aria-labelledby="receipts-title">
      <h2 id="receipts-title">{t('loadedReceipts')}</h2>
      <p className="hint">{t('loadedReceiptsHint')}</p>
      {receiptGroups.length === 0 ? (
        <p className="muted">{t('noLoadedReceipts')}</p>
      ) : (
        <div className="loaded-receipts-grid">
          {receiptGroups.map((g) => {
            const gItems = items.filter((it) => it.receiptId === g.id);
            const gTotal = sumCents(gItems.map((i) => i.totalCents));
            return (
              <article key={g.id} className="receipt-paper" aria-label={g.title}>
                <div className="receipt-paper-inner">
                  <div className="receipt-paper-head">
                    <div className="receipt-paper-brand">RECEIPT-SPLIT</div>
                    <h3 className="receipt-paper-title">{g.title}</h3>
                    <div className="receipt-paper-meta">
                      {t('source')}: {g.sourceLabel}
                    </div>
                  </div>
                  <div className="receipt-paper-cut" />
                  <div className="receipt-paper-items">
                    {gItems.length === 0 ? (
                      <div className="receipt-paper-empty">{t('noItems')}</div>
                    ) : (
                      gItems.map((it, idx) => (
                        <div key={it.id} className="receipt-paper-item">
                          <div className="receipt-paper-item-top">
                            <span className="receipt-paper-idx">{idx + 1}.</span>
                            <span className="receipt-paper-name">{it.name}</span>
                            <span className="receipt-paper-sum">{formatRub(it.totalCents)}</span>
                          </div>
                          <div className="receipt-paper-item-sub">
                            {it.quantity} × {formatRub(it.priceCents)}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="receipt-paper-cut" />
                  <div className="receipt-paper-total">
                    <span>{t('receiptTotal')}</span>
                    <strong>{formatRub(gTotal)}</strong>
                  </div>
                  <div className="receipt-paper-footer">* * * * *</div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
