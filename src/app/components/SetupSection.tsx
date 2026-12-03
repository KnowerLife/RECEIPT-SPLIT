import { type RefObject } from 'react';
import type { Participant } from '../../domain/model/types';
import { formatRub, sumCents } from '../../domain/money/cents';
import { useI18n } from '../../shared/lib/i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { toneClass, type ImportPreview } from '../lib/helpers';

interface Props {
  participants: Participant[];
  newParticipant: string;
  setNewParticipant: (v: string) => void;
  onAddParticipant: () => void;
  onRemoveParticipant: (id: string) => void;
  importModalOpen: boolean;
  setImportModalOpen: (v: boolean) => void;
  fileRef: RefObject<HTMLInputElement | null>;
  onFiles: (files: FileList | File[] | null) => void | Promise<void>;
  qrText: string;
  setQrText: (v: string) => void;
  ofdText: string;
  setOfdText: (v: string) => void;
  onQrPayloadImport: () => void | Promise<void>;
  onImportHtml: () => void | Promise<void>;
  onQrApiResolve: () => void | Promise<void>;
  importNotice: string;
  preview: ImportPreview | null;
  onApplyPreview: (mode: 'append' | 'replace') => void;
  setPreview: (v: ImportPreview | null) => void;
}

export function SetupSection(props: Props) {
  const { t } = useI18n();
  const {
    participants,
    newParticipant,
    setNewParticipant,
    onAddParticipant,
    onRemoveParticipant,
    importModalOpen,
    setImportModalOpen,
    fileRef,
    onFiles,
    qrText,
    setQrText,
    ofdText,
    setOfdText,
    onQrPayloadImport,
    onImportHtml,
    onQrApiResolve,
    importNotice,
    preview,
    onApplyPreview,
    setPreview,
  } = props;
  const importDialogRef = useDialogA11y(importModalOpen, () => setImportModalOpen(false));
  return (
    <>
      <section className="section full" aria-labelledby="setup-title">
        <div className="setup-grid">
          <div>
            <h2 id="setup-title">{t('participants')}</h2>
            <p className="hint">{t('participantsHint')}</p>
            <div className="row" style={{ gap: 8 }}>
              <input
                type="text"
                value={newParticipant}
                onChange={(e) => setNewParticipant(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && onAddParticipant()}
                placeholder={t('name')}
                aria-label={t('name')}
                style={{ maxWidth: 220 }}
              />
              <button className="btn secondary sm" type="button" onClick={onAddParticipant}>
                {t('add')}
              </button>
            </div>
            <div className="chips" style={{ marginTop: 10 }}>
              {participants.map((p) => (
                <span key={p.id} className={`chip ${toneClass(p.colorIndex)}`}>
                  {p.name}
                  <button
                    type="button"
                    aria-label={`${t('remove')} ${p.name}`}
                    onClick={() => onRemoveParticipant(p.id)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div id="import-block">
            <h2 id="import-title">{t('importReceipt')}</h2>
            <p className="hint">{t('importHint')}</p>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn" type="button" onClick={() => setImportModalOpen(true)}>
                {t('importBtn')}
              </button>
              {preview ? (
                <button
                  className="btn secondary sm"
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                >
                  {t('openPreview')}
                </button>
              ) : null}
            </div>
            {importNotice ? (
              <p className="small" role="status" style={{ marginTop: 8 }}>
                {importNotice}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {importModalOpen ? (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportModalOpen(false);
          }}
        >
          <div
            ref={importDialogRef}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-modal-title"
            tabIndex={-1}
          >
            <div className="modal-head">
              <div>
                <h2 id="import-modal-title">{t('importModalTitle')}</h2>
                <p className="small" style={{ margin: '4px 0 0' }}>
                  {t('importModalHint')}
                </p>
              </div>
              <button
                className="btn ghost sm icon modal-close"
                type="button"
                aria-label={t('close')}
                onClick={() => setImportModalOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="format-grid">
              <div className="format-card">
                <strong>{t('formatPhoto')}</strong>
                {t('formatPhotoDesc')}
              </div>
              <div className="format-card">
                <strong>{t('formatQr')}</strong>
                {t('formatQrDesc')}
              </div>
              <div className="format-card">
                <strong>{t('formatPdf')}</strong>
                {t('formatPdfDesc')}
              </div>
              <div className="format-card">
                <strong>{t('formatLink')}</strong>
                {t('formatLinkDesc')}
              </div>
              <div className="format-card">
                <strong>{t('formatCsv')}</strong>
                {t('formatCsvDesc')}
              </div>
              <div className="format-card">
                <strong>{t('formatApi')}</strong>
                {t('formatApiDesc')}
              </div>
            </div>

            <div className="stack" style={{ gap: 10 }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <label className="file-btn btn secondary sm" htmlFor="file-import">
                  {t('chooseFiles')}
                  <input
                    id="file-import"
                    ref={fileRef}
                    type="file"
                    multiple
                    accept=".html,.htm,text/html,.csv,text/csv,.pdf,application/pdf,image/*"
                    onChange={(e) => {
                      void onFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <span className="small">{t('canSelectMultiple')}</span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <input
                  id="qr-text"
                  type="text"
                  value={qrText}
                  onChange={(e) => setQrText(e.target.value)}
                  placeholder={t('qrPlaceholder')}
                  aria-label={t('qrLabel')}
                  style={{ flex: '1 1 180px', minWidth: 0 }}
                />
                <button
                  className="btn secondary sm"
                  type="button"
                  onClick={() => {
                    void onQrPayloadImport();
                  }}
                >
                  {t('load')}
                </button>
              </div>
              <details className="compact">
                <summary>{t('pasteHtmlApi')}</summary>
                <div className="stack" style={{ gap: 8, marginTop: 8 }}>
                  <textarea
                    id="ofd-text"
                    value={ofdText}
                    onChange={(e) => setOfdText(e.target.value)}
                    placeholder={t('pasteHtmlPlaceholder')}
                    aria-label="OFD HTML"
                  />
                  <div className="row" style={{ gap: 8 }}>
                    <button
                      className="btn secondary sm"
                      type="button"
                      onClick={() => {
                        void onImportHtml();
                      }}
                    >
                      {t('previewHtml')}
                    </button>
                    <button
                      className="btn ghost sm"
                      type="button"
                      onClick={() => {
                        void onQrApiResolve();
                      }}
                    >
                      {t('requestApi')}
                    </button>
                  </div>
                </div>
              </details>
              {importNotice ? (
                <p className="small" role="status" style={{ margin: 0 }}>
                  {importNotice}
                </p>
              ) : null}
            </div>

            {preview ? (
              <div className="preview-box">
                <div className="preview-head">
                  <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                    <strong
                      style={{
                        fontSize: 13,
                        textTransform: 'uppercase',
                        letterSpacing: '.06em',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {t('preview')}: {preview.sourceLabel}
                    </strong>
                    <div className="small">
                      {preview.receipt.items.length} {t('posCount')} ·{' '}
                      {formatRub(
                        sumCents(preview.receipt.items.map((i) => i.totalCents)) ||
                          preview.receipt.payments[0]?.amountCents ||
                          0,
                      )}
                    </div>
                  </div>
                  <div className="preview-actions">
                    <button
                      className="btn sm"
                      type="button"
                      onClick={() => {
                        onApplyPreview('append');
                        setImportModalOpen(false);
                      }}
                    >
                      {t('addToReceipt')}
                    </button>
                    <button
                      className="btn secondary sm"
                      type="button"
                      onClick={() => {
                        onApplyPreview('replace');
                        setImportModalOpen(false);
                      }}
                    >
                      {t('replaceAll')}
                    </button>
                    <button className="btn ghost sm" type="button" onClick={() => setPreview(null)}>
                      {t('cancel')}
                    </button>
                  </div>
                </div>
                <div className="preview-items">
                  {preview.receipt.items.slice(0, 12).map((it) => (
                    <div key={it.id} className="preview-item">
                      <span>{it.name}</span>
                      <strong>{formatRub(it.totalCents)}</strong>
                    </div>
                  ))}
                  {preview.receipt.items.length > 12 ? (
                    <div className="small">
                      {t('andMore')} {preview.receipt.items.length - 12}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
