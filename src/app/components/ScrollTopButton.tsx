import { useI18n } from '../../shared/lib/i18n';

interface Props {
  visible: boolean;
}

export function ScrollTopButton({ visible }: Props) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      className={`scroll-top${visible ? ' visible' : ''}`}
      aria-label={t('scrollToTop')}
      title={t('scrollToTop')}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polyline points="18 15 12 9 6 15" />
      </svg>
    </button>
  );
}
