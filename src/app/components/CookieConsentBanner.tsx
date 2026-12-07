import { useEffect, useState } from 'react';
import { useI18n } from '../../shared/lib/i18n';
import { loadAnalytics } from '../../shared/lib/analytics';

const CONSENT_KEY = 'receipt-split-cookie-consent';

type Consent = 'accepted' | 'declined';

function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'accepted' || v === 'declined' ? v : null;
  } catch {
    return null;
  }
}

function writeConsent(value: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    /* ignore */
  }
}

interface Props {
  onPolicy: (p: 'privacy' | 'cookies') => void;
}

export function CookieConsentBanner({ onPolicy }: Props) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(() => readConsent() === null);

  useEffect(() => {
    if (readConsent() === 'accepted') {
      loadAnalytics();
    }
  }, []);

  if (!visible) return null;

  const accept = () => {
    writeConsent('accepted');
    loadAnalytics();
    setVisible(false);
  };

  const decline = () => {
    writeConsent('declined');
    setVisible(false);
  };

  return (
    <div className="cookie-banner" role="dialog" aria-live="polite" aria-label={t('footerCookies')}>
      <p className="cookie-banner-text">{t('cookieBannerText')}</p>
      <div className="cookie-banner-actions">
        <button type="button" className="link-btn cookie-link" onClick={() => onPolicy('cookies')}>
          {t('cookieLearnMore')}
        </button>
        <button type="button" className="btn-secondary" onClick={decline}>
          {t('cookieDecline')}
        </button>
        <button type="button" className="btn-primary" onClick={accept}>
          {t('cookieAccept')}
        </button>
      </div>
    </div>
  );
}
