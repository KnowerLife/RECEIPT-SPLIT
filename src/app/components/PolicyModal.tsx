import { useI18n } from '../../shared/lib/i18n';

interface Props {
  policyModal: 'privacy' | 'cookies' | null;
  onClose: () => void;
}

export function PolicyModal({ policyModal, onClose }: Props) {
  const { t } = useI18n();
  if (!policyModal) return null;
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" style={{ maxWidth: 'min(760px, 100%)' }}>
        <div className="modal-head">
          <h2 id="policy-title">
            {policyModal === 'privacy' ? t('privacyTitle') : t('cookiesTitle')}
          </h2>
          <button
            className="btn ghost sm icon modal-close"
            type="button"
            aria-label={t('close')}
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="policy-text">
          {policyModal === 'privacy' ? t('privacyText') : t('cookiesText')}
        </div>
      </div>
    </div>
  );
}
