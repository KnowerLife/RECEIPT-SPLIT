import type { Participant, ReceiptGroup, ReceiptItem } from '../../domain/model/types';
import { formatRub, rublesToCents, sumCents } from '../../domain/money/cents';
import { useI18n } from '../../shared/lib/i18n';
import { toneClass } from '../lib/helpers';

interface Props {
  receiptGroups: ReceiptGroup[];
  items: ReceiptItem[];
  participants: Participant[];
  activeReceiptId: string;
  setActiveReceiptId: (id: string) => void;
  collapsedGroups: Record<string, boolean>;
  editingGroupId: string | null;
  editingGroupTitle: string;
  setEditingGroupTitle: (v: string) => void;
  setEditingGroupId: (v: string | null) => void;
  onStartEditGroupTitle: (g: ReceiptGroup) => void;
  onSaveGroupTitle: (id: string) => void;
  onToggleGroupCollapse: (id: string) => void;
  onSplitReceiptAll: (id: string) => void;
  onRemoveReceiptGroup: (id: string) => void;
  onToggleReceiptParticipant: (receiptId: string, participantId: string) => void;
  onAddItem: () => void;
  onRemoveItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<ReceiptItem>) => void;
  onToggleConsumer: (itemId: string, participantId: string) => void;
  onToggleShared: (itemId: string) => void;
  itemName: string;
  setItemName: (v: string) => void;
  itemQty: string;
  setItemQty: (v: string) => void;
  itemPrice: string;
  setItemPrice: (v: string) => void;
}

export function ItemsSection(props: Props) {
  const { t, lang } = useI18n();
  const {
    receiptGroups,
    items,
    participants,
    activeReceiptId,
    setActiveReceiptId,
    collapsedGroups,
    editingGroupId,
    editingGroupTitle,
    setEditingGroupTitle,
    setEditingGroupId,
    onStartEditGroupTitle,
    onSaveGroupTitle,
    onToggleGroupCollapse,
    onSplitReceiptAll,
    onRemoveReceiptGroup,
    onToggleReceiptParticipant,
    onAddItem,
    onRemoveItem,
    onUpdateItem,
    onToggleConsumer,
    onToggleShared,
    itemName,
    setItemName,
    itemQty,
    setItemQty,
    itemPrice,
    setItemPrice,
  } = props;
  return (
    <section className="section full" aria-labelledby="items-title">
      <h2 id="items-title">{t('positions')}</h2>
      <p className="hint">{t('positionsHint')}</p>
      <div
        className="row"
        style={{
          gap: 8,
          padding: '12px 0',
          borderBottom: '1px dashed var(--border)',
          marginBottom: 4,
        }}
      >
        <input
          type="text"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder={t('itemName')}
          aria-label={t('itemName')}
          style={{ flex: '1 1 220px' }}
        />
        <input
          type="number"
          min="0"
          step="0.001"
          value={itemQty}
          onChange={(e) => setItemQty(e.target.value)}
          placeholder={t('qty')}
          aria-label={t('qty')}
          style={{ width: 100 }}
        />
        <input
          type="number"
          min="0"
          step="0.01"
          value={itemPrice}
          onChange={(e) => setItemPrice(e.target.value)}
          placeholder={t('priceRub')}
          aria-label={t('pricePerUnit')}
          style={{ width: 120 }}
        />
        <button className="btn secondary sm" type="button" onClick={onAddItem}>
          {t('addItem')}
        </button>
      </div>

      {receiptGroups.length > 0 && (
        <div
          className="receipt-filter"
          role="tablist"
          aria-label={lang === 'en' ? 'Receipts' : 'Чеки'}
        >
          <button
            type="button"
            className={`chip selectable ${activeReceiptId === 'all' ? 'selected muted' : 'muted'}`}
            onClick={() => setActiveReceiptId('all')}
          >
            {t('allReceipts')} ({items.length})
          </button>
          {receiptGroups.map((g) => {
            const count = items.filter((i) => i.receiptId === g.id).length;
            return (
              <button
                key={g.id}
                type="button"
                className={`chip selectable ${activeReceiptId === g.id ? 'selected muted' : 'muted'}`}
                onClick={() => setActiveReceiptId(g.id)}
              >
                {g.title} ({count})
              </button>
            );
          })}
        </div>
      )}

      {items.length === 0 ? (
        <div
          style={{
            marginTop: 16,
            padding: 24,
            border: '1px dashed var(--border)',
            borderRadius: 4,
            background: 'var(--surface-soft)',
            textAlign: 'center',
          }}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>{t('noItems')}</p>
          <p className="small" style={{ margin: '6px 0 0' }}>
            {t('noItemsHint')}
          </p>
        </div>
      ) : (
        <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
          {(activeReceiptId === 'all'
            ? receiptGroups
            : receiptGroups.filter((g) => g.id === activeReceiptId)
          ).map((group) => {
            const gItems = items.filter((it) => it.receiptId === group.id);
            const gTotal = sumCents(gItems.map((i) => i.totalCents));
            const allShared = gItems.length > 0 && gItems.every((it) => it.isShared);
            const collapsed = !!collapsedGroups[group.id];
            return (
              <div key={group.id} className="receipt-group-block">
                <div
                  className="receipt-row"
                  style={{
                    margin: 0,
                    borderBottom: collapsed ? 'none' : '1px dashed var(--border)',
                  }}
                >
                  <div className="receipt-row-inner receipt-row-inner--grid">
                    <div className="receipt-row-top">
                      <div className="receipt-row-left">
                        <button
                          type="button"
                          className="btn ghost sm icon"
                          onClick={() => onToggleGroupCollapse(group.id)}
                          aria-label={collapsed ? t('expandReceipt') : t('collapseReceipt')}
                          aria-expanded={!collapsed}
                        >
                          {collapsed ? '▸' : '▾'}
                        </button>
                        <div style={{ minWidth: 0 }}>
                          {editingGroupId === group.id ? (
                            <input
                              className="group-title-input"
                              value={editingGroupTitle}
                              onChange={(e) => setEditingGroupTitle(e.target.value)}
                              onBlur={() => onSaveGroupTitle(group.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  onSaveGroupTitle(group.id);
                                }
                                if (e.key === 'Escape') setEditingGroupId(null);
                              }}
                              aria-label={t('receiptName')}
                              autoFocus
                            />
                          ) : (
                            <div
                              className="receipt-row-title"
                              style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                            >
                              <span>{group.title}</span>
                              <button
                                type="button"
                                className="btn ghost sm icon"
                                onClick={() => onStartEditGroupTitle(group)}
                                aria-label={`${t('rename')} ${group.title}`}
                                title={t('rename')}
                              >
                                ✎
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="receipt-row-summary">
                        <span className="receipt-row-meta">
                          <strong>{gItems.length}</strong> {t('posCount')}
                        </span>
                        <span className="receipt-row-total">{formatRub(gTotal)}</span>
                      </div>
                      <div className="receipt-row-actions">
                        <button
                          type="button"
                          className={`btn ${allShared ? '' : 'secondary'} sm`}
                          onClick={() => onSplitReceiptAll(group.id)}
                        >
                          {t('toAll')}
                        </button>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => onRemoveReceiptGroup(group.id)}
                        >
                          {t('deleteReceipt')}
                        </button>
                      </div>
                    </div>
                    <div className="item-row-participants" style={{ paddingLeft: 0 }}>
                      <span className="label">{t('forReceipt')}</span>
                      {participants.map((p) => {
                        const allHave =
                          gItems.length > 0 &&
                          gItems.every((it) => !it.isShared && it.consumers.includes(p.id));
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className={`item-chip ${allHave ? `${toneClass(p.colorIndex)} selected` : ''}`}
                            onClick={() => onToggleReceiptParticipant(group.id, p.id)}
                            aria-pressed={allHave}
                            title={
                              allHave
                                ? t('removeFromAll', { name: p.name })
                                : t('assignToAll', { name: p.name })
                            }
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {!collapsed && (
                  <div className="receipt-group-items">
                    <div className="item-row item-row-header" aria-hidden="true">
                      <div className="item-row-main">
                        <div className="small">{t('itemTitle')}</div>
                        <div className="small num">{t('qty')}</div>
                        <div className="small num">{t('price')}</div>
                        <div className="small num">{t('sum')}</div>
                        <div className="small center">{t('shared')}</div>
                        <div></div>
                      </div>
                    </div>
                    {gItems.map((item) => (
                      <div key={item.id} className="item-row">
                        <div className="item-row-main">
                          <div className="item-row-name name-cell">
                            <textarea
                              className="cell-input cell-name"
                              rows={2}
                              aria-label={`${t('itemTitle')} ${item.name}`}
                              title={item.name}
                              value={item.name}
                              onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                            />
                          </div>
                          <div className="item-row-qty">
                            <input
                              className="cell-num"
                              type="number"
                              min="0.001"
                              step="0.001"
                              value={item.quantity}
                              onChange={(e) =>
                                onUpdateItem(item.id, {
                                  quantity: Math.max(0.001, Number(e.target.value) || 1),
                                })
                              }
                              aria-label={`${t('qty')} ${item.name}`}
                              title={t('qty')}
                            />
                          </div>
                          <div className="item-row-price">
                            <input
                              className="cell-num"
                              type="number"
                              min="0"
                              step="0.01"
                              value={(item.priceCents / 100).toFixed(2)}
                              onChange={(e) =>
                                onUpdateItem(item.id, {
                                  priceCents: rublesToCents(e.target.value),
                                })
                              }
                              aria-label={`${t('price')} ${item.name}`}
                              title={t('pricePerUnit')}
                            />
                          </div>
                          <div className="item-row-total" title={t('sum')}>
                            {formatRub(item.totalCents)}
                          </div>
                          <div className="item-row-shared center">
                            <button
                              type="button"
                              className={`toggle-btn ${item.isShared ? 'shared on' : ''}`}
                              onClick={() => onToggleShared(item.id)}
                              aria-pressed={item.isShared}
                              aria-label={`${t('shared')}: ${item.name}`}
                              title={t('sharedPos')}
                            >
                              {item.isShared ? '✓' : ''}
                            </button>
                          </div>
                          <div className="item-row-actions">
                            <button
                              type="button"
                              className="row-remove"
                              aria-label={`${t('delete')} ${item.name}`}
                              onClick={() => onRemoveItem(item.id)}
                            >
                              ×
                            </button>
                          </div>
                        </div>
                        <div className="item-row-participants">
                          <span className="label">{t('toWhom')}</span>
                          <button
                            type="button"
                            className={`item-chip ${item.isShared ? 'selected shared-selected' : ''}`}
                            onClick={() => onToggleShared(item.id)}
                            aria-pressed={item.isShared}
                          >
                            {t('shared')}
                          </button>
                          {participants.map((p) => {
                            const on = !item.isShared && item.consumers.includes(p.id);
                            return (
                              <button
                                key={p.id}
                                type="button"
                                className={`item-chip ${on ? `${toneClass(p.colorIndex)} selected` : ''}`}
                                onClick={() => onToggleConsumer(item.id, p.id)}
                                aria-pressed={on}
                                disabled={item.isShared}
                                title={p.name}
                              >
                                {p.name}
                              </button>
                            );
                          })}
                          {!item.isShared && item.consumers.length === 0 ? (
                            <span className="warning" style={{ margin: 0, fontSize: 12 }}>
                              {t('notAssigned')}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
