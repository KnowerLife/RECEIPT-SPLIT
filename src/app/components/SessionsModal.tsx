import { useI18n } from '../../shared/lib/i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';
import type { ParticipantTemplate, StorageV2 } from '../../adapters/storage/localStorage';

interface Props {
  open: boolean;
  onClose: () => void;
  storageV2: StorageV2 | null;
  newSessionName: string;
  setNewSessionName: (v: string) => void;
  newTemplateName: string;
  setNewTemplateName: (v: string) => void;
  onSaveSession: () => void;
  onLoadSession: (id: string) => void;
  onRenameSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onSaveTemplate: () => void;
  onApplyTemplate: (tpl: ParticipantTemplate) => void;
  onDeleteTemplate: (id: string) => void;
}

export function SessionsModal({
  open,
  onClose,
  storageV2,
  newSessionName,
  setNewSessionName,
  newTemplateName,
  setNewTemplateName,
  onSaveSession,
  onLoadSession,
  onRenameSession,
  onDeleteSession,
  onSaveTemplate,
  onApplyTemplate,
  onDeleteTemplate,
}: Props) {
  const { t } = useI18n();
  const dialogRef = useDialogA11y(open, onClose);
  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="modal"
        style={{ maxWidth: 'min(760px, 100%)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sessions-title"
        tabIndex={-1}
      >
        <div className="modal-head">
          <h2 id="sessions-title">{t('sessionsTemplates')}</h2>
          <button
            className="btn ghost sm icon modal-close"
            type="button"
            aria-label={t('close')}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div style={{ display: 'grid', gap: 20 }}>
          <section>
            <h3
              style={{
                fontSize: 12,
                letterSpacing: '.08em',
                textTransform: 'uppercase',
                margin: '0 0 8px',
              }}
            >
              {t('savedSessions')}
            </h3>
            <div className="row" style={{ gap: 8, marginBottom: 10 }}>
              <input
                type="text"
                value={newSessionName}
                onChange={(e) => setNewSessionName(e.target.value)}
                placeholder={t('sessionName')}
                aria-label={t('sessionName')}
                style={{ flex: 1, minWidth: 0 }}
              />
              <button className="btn secondary sm" type="button" onClick={onSaveSession}>
                {t('saveSession')}
              </button>
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {(storageV2?.sessions || []).length === 0 ? (
                <p className="muted">{t('noSavedSessions')}</p>
              ) : (
                (storageV2?.sessions || []).map((s) => (
                  <div key={s.id} className="transfer-row" style={{ alignItems: 'center' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                        {s.name}{' '}
                        {storageV2?.currentSessionId === s.id ? (
                          <span className="small">({t('current')})</span>
                        ) : null}
                      </div>
                      <div className="small">{new Date(s.updatedAt).toLocaleString()}</div>
                    </div>
                    <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                      <button
                        className="btn ghost sm"
                        type="button"
                        onClick={() => onLoadSession(s.id)}
                      >
                        {t('load')}
                      </button>
                      <button
                        className="btn ghost sm"
                        type="button"
                        onClick={() => onRenameSession(s.id)}
                      >
                        {t('rename')}
                      </button>
                      <button
                        className="btn ghost sm"
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                      >
                        {t('remove')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <h3
              style={{
                fontSize: 12,
                letterSpacing: '.08em',
                textTransform: 'uppercase',
                margin: '0 0 8px',
              }}
            >
              {t('participantTemplates')}
            </h3>
            <div className="row" style={{ gap: 8, marginBottom: 10 }}>
              <input
                type="text"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder={t('templateName')}
                aria-label={t('templateName')}
                style={{ flex: 1, minWidth: 0 }}
              />
              <button className="btn secondary sm" type="button" onClick={onSaveTemplate}>
                {t('saveParticipantsTemplate')}
              </button>
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {(storageV2?.templates || []).length === 0 ? (
                <p className="muted">{t('noTemplates')}</p>
              ) : (
                (storageV2?.templates || []).map((tpl) => (
                  <div key={tpl.id} className="transfer-row" style={{ alignItems: 'center' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{tpl.name}</div>
                      <div className="small">{tpl.participants.map((p) => p.name).join(', ')}</div>
                    </div>
                    <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                      <button
                        className="btn ghost sm"
                        type="button"
                        onClick={() => onApplyTemplate(tpl)}
                      >
                        {t('applyTemplate')}
                      </button>
                      <button
                        className="btn ghost sm"
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                      >
                        {t('remove')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
