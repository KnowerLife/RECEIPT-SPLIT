import { useEffect, useState } from 'react';

const TOUR_STEPS = [
  '[aria-labelledby="setup-title"]',
  '#import-block',
  '[aria-labelledby="items-title"]',
  '[aria-labelledby="payment-title"]',
  '[aria-labelledby="result-title"]',
  '[data-tour="header-actions"]',
  '[aria-labelledby="result-title"]',
];

export function useTour() {
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [, setTourTick] = useState(0);

  useEffect(() => {
    if (tourStep === null) return;
    const selector = TOUR_STEPS[tourStep];
    if (!selector) return;
    const el = document.querySelector(selector) as HTMLElement | null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const update = () => setTourTick((n) => n + 1);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const tmr = window.setTimeout(update, 350);
    return () => {
      window.clearTimeout(tmr);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [tourStep]);

  return { tourStep, setTourStep };
}
