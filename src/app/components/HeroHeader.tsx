import { useI18n, type Lang } from '../../shared/lib/i18n';

interface Props {
  lang: Lang;
  theme: 'light' | 'dark';
  canInstall: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onInstall: () => void;
  onChangeLang: (lang: Lang) => void;
  onToggleTheme: () => void;
  onTour: () => void;
  onSessions: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
}

export function HeroHeader({
  lang,
  theme,
  canInstall,
  canUndo,
  canRedo,
  onInstall,
  onChangeLang,
  onToggleTheme,
  onTour,
  onSessions,
  onUndo,
  onRedo,
  onReset,
}: Props) {
  const { t } = useI18n();
  return (
    <header className="hero">
      <div className="hero-main">
        <p className="eyebrow">{t('eyebrow')}</p>
        <div className="hero-brand">
          <img src="./icon.svg" alt="" width="52" height="52" className="hero-logo" />
          <h1>
            {t('h1a')}
            <br />
            {t('h1b')}
          </h1>
        </div>
        <p className="lead">{t('lead')}</p>
      </div>
      <div className="hero-actions" data-tour="header-actions">
        <button
          className="btn ghost sm"
          type="button"
          onClick={() => onChangeLang(lang === 'ru' ? 'en' : 'ru')}
          aria-label="Switch language"
        >
          {lang === 'ru' ? 'EN' : 'RU'}
        </button>
        <button
          className="btn ghost sm"
          type="button"
          onClick={onToggleTheme}
          aria-label={lang === 'en' ? 'Toggle theme' : 'Переключить тему'}
        >
          {theme === 'dark' ? t('themeLight') : t('themeDark')}
        </button>
        <button className="btn ghost sm" type="button" onClick={onTour}>
          {t('tour')}
        </button>
        <button className="btn ghost sm" type="button" onClick={onSessions}>
          {t('sessions')}
        </button>
        <button
          className="btn ghost sm"
          type="button"
          onClick={() =>
            document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }
        >
          {t('faq')}
        </button>
        {canInstall ? (
          <button
            className="btn ghost sm hero-install-btn"
            type="button"
            onClick={onInstall}
            aria-label={t('installApp')}
            title={t('installApp')}
          >
            <svg
              width="16"
              height="16"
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
            <span className="btn-label">{t('installApp')}</span>
          </button>
        ) : null}
        <button
          className="btn ghost sm"
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label={t('undo')}
          title={`${t('undo')} (Ctrl/⌘+Z)`}
        >
          ↶ {t('undo')}
        </button>
        <button
          className="btn ghost sm"
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label={t('redo')}
          title={`${t('redo')} (Ctrl/⌘+Shift+Z)`}
        >
          ↷ {t('redo')}
        </button>
        <button className="btn ghost sm" type="button" onClick={onReset}>
          {t('reset')}
        </button>
      </div>
    </header>
  );
}
