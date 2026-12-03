import { useEffect, useState } from 'react';
import { useI18n } from '../../shared/lib/i18n';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface Props {
  tourStep: number | null;
  setTourStep: (v: number | null | ((s: number | null) => number | null)) => void;
}

export function TourOverlay({ tourStep, setTourStep }: Props) {
  const { t } = useI18n();
  const dialogRef = useDialogA11y(tourStep !== null, () => setTourStep(null));
  const [, setTick] = useState(0);

  const steps = [
    {
      sel: '[aria-labelledby="setup-title"]',
      title: t('tourStep1Title'),
      text: t('tourStep1Text'),
    },
    { sel: '#import-block', title: t('tourStep2Title'), text: t('tourStep2Text') },
    {
      sel: '[aria-labelledby="items-title"]',
      title: t('tourStep3Title'),
      text: t('tourStep3Text'),
    },
    {
      sel: '[aria-labelledby="payment-title"]',
      title: t('tourStep4Title'),
      text: t('tourStep4Text'),
    },
    {
      sel: '[aria-labelledby="result-title"]',
      title: t('tourStep5Title'),
      text: t('tourStep5Text'),
    },
    {
      sel: '[data-tour="header-actions"]',
      title: t('tourStep6Title'),
      text: t('tourStep6Text'),
    },
    {
      sel: '[aria-labelledby="result-title"]',
      title: t('tourStep7Title'),
      text: t('tourStep7Text'),
    },
  ];

  const step = tourStep !== null ? steps[tourStep] : null;
  const el = step ? (document.querySelector(step.sel) as HTMLElement | null) : null;

  useEffect(() => {
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const id = window.setTimeout(() => setTick((t) => t + 1), 350);
    return () => window.clearTimeout(id);
  }, [el, tourStep]);

  if (tourStep === null || !step) return null;
  const r = el?.getBoundingClientRect();
  const pad = 8;
  const top = r ? Math.max(0, r.top - pad) : 80;
  const left = r ? Math.max(0, r.left - pad) : 20;
  const width = r
    ? Math.min(window.innerWidth - left - 8, r.width + pad * 2)
    : window.innerWidth - 40;
  const height = r ? r.height + pad * 2 : 120;
  const cardTop =
    top + height + 12 + 220 < window.innerHeight ? top + height + 12 : Math.max(12, top - 220);

  return (
    <div
      ref={dialogRef}
      className="tour-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={step.title}
      tabIndex={-1}
    >
      <div className="tour-backdrop" onClick={() => setTourStep(null)} />
      <div className="tour-highlight" style={{ top, left, width, height }} />
      <div
        className="tour-card"
        style={{ top: cardTop, left: Math.max(12, Math.min(left, window.innerWidth - 340)) }}
      >
        <div className="tour-step">
          {tourStep + 1} / {steps.length}
        </div>
        <div className="tour-title">{step.title}</div>
        <div className="tour-text">{step.text}</div>
        <div className="tour-actions">
          <button type="button" className="btn ghost sm" onClick={() => setTourStep(null)}>
            {t('tourClose')}
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => setTourStep((s) => ((s ?? 0) > 0 ? (s ?? 0) - 1 : 0))}
              disabled={tourStep === 0}
            >
              {t('tourBack')}
            </button>
            {tourStep < steps.length - 1 ? (
              <button
                type="button"
                className="btn sm"
                onClick={() => setTourStep((s) => (s ?? 0) + 1)}
              >
                {t('tourNext')}
              </button>
            ) : (
              <button type="button" className="btn sm" onClick={() => setTourStep(null)}>
                {t('tourDone')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
