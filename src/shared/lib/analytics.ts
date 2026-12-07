let loaded = false;

export function loadAnalytics() {
  if (loaded || typeof window === 'undefined' || typeof document === 'undefined') return;
  loaded = true;

  // Yandex.Metrika counter
  ((m: any, e: Document, t: string, r: string, i: string) => {
    (m as any)[i] =
      (m as any)[i] ||
      function (...args: unknown[]) {
        ((m as any)[i].a = (m as any)[i].a || []).push(args);
      };
    (m as any)[i].l = Date.now();
    for (let j = 0; j < e.scripts.length; j++) {
      if (e.scripts[j].src === r) return;
    }
    const k = e.createElement(t) as HTMLScriptElement;
    const a = e.getElementsByTagName(t)[0];
    k.async = true;
    k.src = r;
    a.parentNode?.insertBefore(k, a);
  })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=114893735', 'ym');

  (window as any).ym(114893735, 'init', {
    ssr: true,
    webvisor: true,
    clickmap: true,
    ecommerce: 'dataLayer',
    referrer: document.referrer,
    url: location.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });

  // Google Tag Manager
  (window as any).dataLayer = (window as any).dataLayer || [];
  function gtag(...args: unknown[]) {
    (window as any).dataLayer.push(args);
  }
  (window as any).gtag = gtag;
  gtag('js', new Date());

  const gtm = document.createElement('script');
  gtm.async = true;
  gtm.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-5S2LF445';
  document.head.appendChild(gtm);
}
