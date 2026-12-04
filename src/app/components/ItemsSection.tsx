import { useState } from 'react';
import type { Participant, ReceiptGroup, ReceiptItem } from '../../domain/model/types';
import { formatRub, rublesToCents, sumCents } from '../../domain/money/cents';
import { useI18n } from '../../shared/lib/i18n';
import { toneClass } from '../lib/helpers';

type ViewMode = 'list' | 'cards' | 'compact' | 'matrix';
const VIEW_MODES: ViewMode[] = ['list', 'cards', 'compact', 'matrix'];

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
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const v = localStorage.getItem('receiptsplit:itemsView');
      if (v === 'list' || v === 'cards' || v === 'compact' || v === 'matrix') return v;
    } catch {
      /* ignore */
    }
    return 'list';
  });
  const changeView = (v: ViewMode) => {
    setViewMode(v);
    try {
      localStorage.setItem('receiptsplit:itemsView', v);
    } catch {
      /* ignore */
    }
  };
  const viewLabel: Record<ViewMode, string> = {
    list: t('viewList'),
    cards: t('viewCards'),
    compact: t('viewCompact'),
    matrix: t('viewMatrix'),
  };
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
      <div className="section-head-row">
        <h2 id="items-title">{t('positions')}</h2>
        <div className="view-switcher" role="radiogroup" aria-label={t('viewMode')}>
          {VIEW_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              className={`btn ghost sm ${viewMode === m ? 'active' : ''}`}
              aria-checked={viewMode === m}
              onClick={() => changeView(m)}
              title={viewLabel[m]}
            >
              {viewLabel[m]}
            </button>
          ))}
        </div>
      </div>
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
          min="1"
          step="1"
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
                  <div className={`receipt-group-items view-${viewMode}`}>
                    {viewMode === 'list' && (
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
                    )}

                    {viewMode === 'matrix' && (
                      <div
                        className="matrix-head matrix-grid"
                        aria-hidden="true"
                        style={{
                          gridTemplateColumns: `minmax(160px,1.4fr) 72px 96px 92px 64px repeat(${participants.length}, minmax(76px, 104px)) 32px`,
                        }}
                      >
                        <div className="small">{t('itemTitle')}</div>
                        <div className="small num">{t('qty')}</div>
                        <div className="small num">{t('price')}</div>
                        <div className="small num">{t('sum')}</div>
                        <div className="small center">{t('shared')}</div>
                        {participants.map((p) => (
                          <div key={p.id} className="small matrix-person-head" title={p.name}>
                            {p.name}
                          </div>
                        ))}
                        <div></div>
                      </div>
                    )}

                    {gItems.map((item) => {
                      const unassigned = !item.isShared && item.consumers.length === 0;
                      const participantChips = (
                        <>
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
                          {unassigned ? (
                            <span className="warning" style={{ margin: 0, fontSize: 12 }}>
                              {t('notAssigned')}
                            </span>
                          ) : null}
                        </>
                      );

                      if (viewMode === 'cards') {
                        return (
                          <div key={item.id} className="item-card">
                            <div className="item-card-head">
                              <textarea
                                className="cell-input cell-name"
                                rows={2}
                                value={item.name}
                                onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                                aria-label={`${t('itemTitle')} ${item.name}`}
                              />
                              <button
                                type="button"
                                className="row-remove"
                                aria-label={`${t('delete')} ${item.name}`}
                                onClick={() => onRemoveItem(item.id)}
                              >
                                ×
                              </button>
                            </div>
                            <div className="item-card-meta">
                              <label className="item-card-field">
                                <span className="small">{t('qty')}</span>
                                <input
                                  className="cell-num"
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={item.quantity}
                                  onChange={(e) =>
                                    onUpdateItem(item.id, {
                                      quantity: Math.max(
                                        1,
                                        Math.round(Number(e.target.value) || 1),
                                      ),
                                    })
                                  }
                                  aria-label={`${t('qty')} ${item.name}`}
                                />
                              </label>
                              <label className="item-card-field">
                                <span className="small">{t('price')}</span>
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
                                />
                              </label>
                              <div className="item-card-field">
                                <span className="small">{t('sum')}</span>
                                <strong className="item-card-sum">
                                  {formatRub(item.totalCents)}
                                </strong>
                              </div>
                            </div>
                            <div className="item-row-participants">{participantChips}</div>
                          </div>
                        );
                      }

                      if (viewMode === 'compact') {
                        return (
                          <div key={item.id} className="item-compact">
                            <div className="item-compact-main">
                              <input
                                className="cell-input cell-name"
                                value={item.name}
                                onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                                aria-label={`${t('itemTitle')} ${item.name}`}
                              />
                              <span className="item-compact-sum">{formatRub(item.totalCents)}</span>
                              <button
                                type="button"
                                className="row-remove"
                                aria-label={`${t('delete')} ${item.name}`}
                                onClick={() => onRemoveItem(item.id)}
                              >
                                ×
                              </button>
                            </div>
                            <div className="item-compact-controls">
                              <input
                                className="cell-num"
                                type="number"
                                min="1"
                                step="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
                                  })
                                }
                                aria-label={`${t('qty')} ${item.name}`}
                                title={t('qty')}
                              />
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
                                title={t('price')}
                              />
                            </div>
                            <div className="item-row-participants compact-chips">
                              {participantChips}
                            </div>
                          </div>
                        );
                      }

                      if (viewMode === 'matrix') {
                        const cols = `minmax(160px,1.4fr) 72px 96px 92px 64px repeat(${participants.length}, minmax(76px, 104px)) 32px`;
                        return (
                          <div
                            key={item.id}
                            className="item-matrix-row matrix-grid"
                            style={{ gridTemplateColumns: cols }}
                          >
                            <div className="item-matrix-name">
                              <input
                                className="cell-input cell-name"
                                value={item.name}
                                onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                                aria-label={`${t('itemTitle')} ${item.name}`}
                              />
                              {unassigned ? (
                                <div className="small warning">{t('notAssigned')}</div>
                              ) : null}
                            </div>
                            <div className="item-matrix-cell">
                              <input
                                className="cell-num"
                                type="number"
                                min="1"
                                step="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
                                  })
                                }
                                aria-label={`${t('qty')} ${item.name}`}
                                title={t('qty')}
                              />
                            </div>
                            <div className="item-matrix-cell">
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
                                title={t('price')}
                              />
                            </div>
                            <div className="item-matrix-sum">{formatRub(item.totalCents)}</div>
                            <div className="center">
                              <button
                                type="button"
                                className={`matrix-check ${item.isShared ? 'on shared' : ''}`}
                                onClick={() => onToggleShared(item.id)}
                                aria-pressed={item.isShared}
                                aria-label={`${t('shared')}: ${item.name}`}
                                title={t('shared')}
                              >
                                {item.isShared ? '✓' : ''}
                              </button>
                            </div>
                            {participants.map((p) => {
                              const on = !item.isShared && item.consumers.includes(p.id);
                              return (
                                <div key={p.id} className="center">
                                  <button
                                    type="button"
                                    className={`matrix-check ${on ? `on ${toneClass(p.colorIndex)}` : ''}`}
                                    onClick={() => onToggleConsumer(item.id, p.id)}
                                    aria-pressed={on}
                                    disabled={item.isShared}
                                    aria-label={`${p.name}: ${item.name}`}
                                    title={p.name}
                                  >
                                    {on ? '✓' : ''}
                                  </button>
                                </div>
                              );
                            })}
                            <div className="item-matrix-actions">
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
                        );
                      }

                      // list (default)
                      return (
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
                                min="1"
                                step="1"
                                value={item.quantity}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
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
                            {participantChips}
                          </div>
                        </div>
                      );
                    })}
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
