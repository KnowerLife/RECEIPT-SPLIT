import { useI18n } from '../../shared/lib/i18n';

interface Props {
  canInstall: boolean;
  onInstall: () => void;
  onPolicy: (p: 'privacy' | 'cookies') => void;
}

export function SiteFooter({ canInstall, onInstall, onPolicy }: Props) {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          © {new Date().getFullYear()} RECEIPT-SPLIT · {t('footerRights')}
        </div>
        <div className="site-footer-note">{t('footerNoStorage')}</div>
        <div className="site-footer-links">
          <a href="https://github.com/KnowerLife" target="_blank" rel="noopener noreferrer">
            {t('footerDev')}
          </a>
          <a
            href="https://github.com/KnowerLife/RECEIPT-SPLIT"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('footerRepo')}
          </a>
          <button type="button" className="link-btn" onClick={() => onPolicy('privacy')}>
            {t('footerPrivacy')}
          </button>
          <button type="button" className="link-btn" onClick={() => onPolicy('cookies')}>
            {t('footerCookies')}
          </button>
          {canInstall ? (
            <button
              type="button"
              className="footer-install"
              onClick={onInstall}
              aria-label={t('installApp')}
              title={t('installApp')}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </button>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
