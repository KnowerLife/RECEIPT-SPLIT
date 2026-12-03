import { useI18n, type TKey } from '../../shared/lib/i18n';

const FAQ_KEYS: { q: TKey; a: TKey }[] = [
  { q: 'faqQ1', a: 'faqA1' },
  { q: 'faqQ2', a: 'faqA2' },
  { q: 'faqQ3', a: 'faqA3' },
  { q: 'faqQ4', a: 'faqA4' },
  { q: 'faqQ5', a: 'faqA5' },
  { q: 'faqQ6', a: 'faqA6' },
  { q: 'faqQ7', a: 'faqA7' },
  { q: 'faqQ8', a: 'faqA8' },
];

export function FaqSection() {
  const { t } = useI18n();
  return (
    <section className="section full faq-section" aria-labelledby="faq-title" id="faq">
      <h2 id="faq-title">{t('faqTitle')}</h2>
      <p className="hint">{t('faqIntro')}</p>
      <div className="faq-list">
        {FAQ_KEYS.map((item) => (
          <details key={item.q} className="faq-item">
            <summary className="faq-q">{t(item.q)}</summary>
            <div className="faq-a">{t(item.a)}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
