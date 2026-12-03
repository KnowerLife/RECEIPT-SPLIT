# RECEIPT-SPLIT — архитектура и структура проекта

## 1. Цели продукта

Сервис для разделения чека между участниками, с расширенной загрузкой чеков.

### Основные сценарии

- **Ручной ввод**: участники, позиции, цены, кто что ел/брал, кто платил.
- **Локальная загрузка чека**: файл/фото/HTML/PDF/изображение QR — парсинг на клиенте без обязательной отправки на сервер.
- **OFD-формат**: импорт чека из письма/HTML OFD-провайдера (пример: Platforma OFD), извлечение позиций, сумм, НДС, ФН/ФД/ФП, QR-параметров.
- **API-источник**: подключаемый адаптер для внешних API проверки чеков (например, proverkacheka/FNS-провайдеры) через унифицированный интерфейс; для GitHub Pages — через отдельный proxy/backend или serverless-функцию, ключи не хранятся в фронтенде.
- **Результат**: кто кому сколько должен, сверочный список, экспорт CSV/JSON/ссылки-состояния.

### Ограничения

- **GitHub Pages** = статический хостинг: основной функционал должен работать без собственного всегда-включённого backend.
- Внешние API с секретными ключами вызываются только через опциональный backend/proxy; в браузере допускаются только публичные/безключевые источники или пользовательский локальный ввод.

## 2. Референсы и что берём

### UX-ориентир

Спокойный бумажный визуальный язык: моноширинный шрифт, тёплый фон, акцентные пастельные чипы, пунктирные разделители, крупная типографика, mobile-first, PWA-манифест.

Берём:

- визуальную систему: бумажная поверхность, чипы участников, аккуратные dashed-секции, крупные суммы;
- UX-паттерн: участники → позиции → выбор потребителей по каждой позиции → плательщики → итоговые переводы;
- локальное состояние и быстрые правки без тяжёлых модалок.

### Логика расчёта (ориентир)

- нормализация позиций: `name, price, quantity, members/shared`;
- расчёт долгов относительно плательщика;
- сверочный отчёт и CSV;
- несколько источников данных (manual/QR/CSV/OFD/PDF/image).

Принципы реализации:

- web state machine/store вместо мессенджер-состояний;
- иммутабельная доменная модель + чистые функции;
- внешние API с ключами — только через backend/proxy интерфейс.

## 3. Стек (текущий)

| Слой             | Технологии                                                | Примечание                                                          |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------------- |
| Frontend         | Vite 6, React 19, TypeScript                              | Static-first SPA, `base: './'`, GitHub Pages                        |
| State            | React state/hooks + localStorage v2                       | Сессии/шаблоны, авто-сохранение, share hash                         |
| Styling          | CSS variables + custom CSS                                | Receipt-paper дизайн, dark theme, mobile адаптация                  |
| Validation/Model | Zod (готово для расширения), domain types                 | Деньги в integer cents                                              |
| Parsing/Import   | DOMParser, jsQR, pdfjs-dist, tesseract.js                 | OFD HTML, QR image/payload, PDF, OCR, CSV, OFD links                |
| Tests            | Vitest, Testing Library, Playwright, @axe-core/playwright | Unit/smoke/contract/e2e/a11y; env-gated real-provider integration   |
| Quality          | ESLint, Prettier, TypeScript                              | `lint`, `format`, `typecheck` в CI                                  |
| Deploy           | GitHub Actions → GitHub Pages                             | lint → typecheck → test → e2e → build → deploy                      |
| Optional API     | Cloudflare Worker proxy (`api/worker`)                    | Секреты server-side, CORS/rate limit, env-gated real-provider check |

## 4. Архитектура (фактическая)

```text
src/
  app/
    App.tsx                  # UI + state orchestration, sessions/templates, import/share
  domain/
    model/types.ts           # Receipt, Item, Participant, Payment, Settlement, Session
    money/cents.ts           # integer cents helpers
    split/calculateSettlement.ts # pure settlement engine
  adapters/
    receipt/
      ofd-html/              # Platforma OFD HTML parser
      ofd-link/              # OFD links / OFD.ru page parsing
      qr/                    # QR payload parser
      csv/                   # CSV import
      pdf/                   # PDF text extraction/parser
      image/                 # OCR image import (tesseract.js)
      api/                   # ReceiptApiClient, OFD.ru mapper
    export/                  # CSV/JSON/text/print-report
    storage/localStorage.ts  # v1 compat + v2 sessions/templates
  shared/
    lib/                     # i18n, id helpers
    styles/index.css         # tokens, receipt-paper theme, responsive/mobile
  test/setup.ts
api/
  receipt-proxy.example.ts   # proxy example
  worker/                    # Cloudflare Worker deployable proxy
tests/
  unit/                      # Vitest unit/smoke/contract/env-gated integration
  e2e/                       # Playwright smoke/flows/a11y
  fixtures/                  # OFD/QR/PDF/image/broken fixtures
public/                      # icons, og, robots, sitemap, 404, CNAME
.github/workflows/           # ci.yml, deploy-pages.yml
```

### Принцип зависимостей

- `domain/*` — чистый TypeScript, без DOM/React/fetch.
- `adapters/*` преобразуют внешний ввод в доменную модель.
- `features/*` используют domain + adapters через интерфейсы.
- `ui/*` не знает про OFD/QR/API детали.

## 5. Доменная модель

```ts
type MoneyCents = number; // все расчёты в копейках/центах

interface Participant {
  id: string;
  name: string;
  colorToken: string; // tonePink/toneMint/...
}

interface ReceiptItem {
  id: string;
  name: string;
  priceCents: MoneyCents; // цена за единицу
  quantity: number; // по умолчанию 1
  totalCents: MoneyCents; // price*quantity - скидка + наценка
  vatRate?: number; // 10/20/22/null
  consumers: string[]; // participant ids; пусто = не назначено
  isShared?: boolean; // явный общий товар
  sourceMeta?: {
    raw?: unknown;
    code?: string; // КТ/штрихкод
    productType?: string; // ТМ/товар
  };
}

interface Payment {
  id: string;
  participantId: string;
  amountCents: MoneyCents;
}

interface Receipt {
  id: string;
  title?: string;
  date?: string; // ISO
  merchant?: {
    name?: string;
    inn?: string;
    address?: string;
  };
  items: ReceiptItem[];
  payments: Payment[];
  currency: 'RUB';
  meta?: {
    fn?: string;
    fd?: string;
    fp?: string;
    shift?: string;
    cashier?: string;
    qr?: string;
    source: 'manual' | 'ofd-html' | 'qr' | 'csv' | 'api' | 'json';
  };
}

interface SettlementTransfer {
  fromParticipantId: string;
  toParticipantId: string;
  amountCents: MoneyCents;
}
```

### Инварианты

- Деньги считаются только в целых копейках; `float` запрещён в расчётах.
- `sum(item.totalCents) === receipt.totalCents` (если тотал известен) — проверять и показывать предупреждение.
- Позиция должна быть либо shared/all, либо иметь конкретных consumers до финального расчёта.
- Сумма payments должна сходиться с итогом чека; допускаем режим "один плательщик" по умолчанию.

## 6. Движок разделения

Чистая функция: `calculateSettlement(receipt, participants) -> SettlementResult`.

Алгоритм:

1. Нормализовать позиции: `effectiveConsumers = isShared ? allParticipants : consumers`.
2. Посчитать долю позиции: `splitCents(totalCents, effectiveConsumers.length)` с детерминированным распределением остатка копеек (например, по стабильному порядку participantId).
3. Для каждого участника: `consumedCents - paidCents = balance`.
4. Сформировать переводы greedy min-cash-flow: должники → кредиторы.
5. Вернуть `balances`, `transfers`, `warnings`, `verificationRows`.

```ts
interface SettlementResult {
  totalCents: MoneyCents;
  balances: Array<{
    participantId: string;
    consumedCents: number;
    paidCents: number;
    balanceCents: number;
  }>;
  transfers: SettlementTransfer[];
  unassignedItems: string[];
  roundingAdjustments: Array<{ itemId: string; participantId: string; deltaCents: 1 | -1 }>;
}
```

Совместимость с calculator.py: текущая логика "общие на всех + индивидуальные на выбранных + один плательщик" — частный случай этой модели.

## 7. Пайплайн импорта чеков

```text
File/HTML/QR/API response
  -> SourceDetector
  -> ParserAdapter.parse(input)
  -> RawReceipt (adapter-specific)
  -> Normalizer.toDomainReceipt()
  -> Validator (Zod + business rules)
  -> ImportPreview (user confirms mapping)
  -> Domain Store
```

### Адаптеры

| Адаптер      | Вход                    | Стратегия                                                           | GitHub Pages                                        |
| ------------ | ----------------------- | ------------------------------------------------------------------- | --------------------------------------------------- |
| `ofd-html`   | HTML email/страница OFD | `DOMParser`, извлечение таблиц позиций, итогов, ФН/ФД/ФП, QR-ссылки | Да, полностью клиент                                |
| `qr-image`   | фото/скрин QR           | декод QR → payload `t,s,fn,i,fp`                                    | Да, клиент; для расшифровки нужен внешний API/proxy |
| `qr-payload` | строка параметров       | парсинг параметров, создание receipt-meta                           | Да                                                  |
| `csv`        | CSV экспорт/ручной      | маппинг колонок `Товар;Цена;Количество`                             | Да                                                  |
| `json`       | внутренний экспорт      | schema validation                                                   | Да                                                  |
| `api`        | proverkacheka/другой    | `ReceiptApiClient` интерфейс, нормализация ответа                   | Только через proxy/serverless                       |

### OFD HTML (пример Platforma OFD)

По присланному образцу парсим:

- merchant: название, ИНН, адрес, место расчётов;
- чек: номер, дата/время, смена, кассир;
- позиции: название, qty, price, total, НДС, способ расчёта, признак предмета, КТ;
- итоги: total, наличные/безналичные, НДС;
- фискальные: FN, RNM, FD, FPD, ФФД;
- QR URL: `https://lk.platformaofd.ru/web/noauth/cheque/qrcode?...`

Парсер должен быть устойчив к обёрткам почтовых клиентов (табличная вёрстка, span-обёртки, лишние пробелы, `wmi-callto`).

## 8. API-слой

Интерфейс в фронтенде:

```ts
interface ReceiptApiClient {
  getByQr(payload: QrPayload): Promise<RawReceipt>;
  getByFiscal(params: FiscalParams): Promise<RawReceipt>;
}
```

Реализации:

- `NoopReceiptApiClient` — для чистого GitHub Pages.
- `HttpReceiptApiClient` — вызывает `VITE_RECEIPT_API_URL`, без ключей в браузере.
- `ProxyReceiptApiClient` — Cloudflare Worker/Vercel Function, где хранится `FNS_API_KEY`.

Контракт proxy (пример):

- `POST /api/receipts/resolve` `{ qr: "t=...&s=...&fn=...&i=...&fp=...&n=..." }`
- ответ: нормализованный JSON Receipt DTO.
- rate limit, CORS allowlist, no key leak, audit logs off by default.

## 9. UI/UX направление (biller-like)

### Визуальные токены

- Фон: тёплый почти-белый `#FEF9F6`.
- Текст: чёрный/приглушённый серый, без чисто-синих ссылок по умолчанию.
- Шрифт: моно/гротеск-монo (`Menlo`, fallback monospace) для "чекового" характера.
- Акценты: пастельные чипы (pink/lime/yellow/sky/mint/sand/lavender/coral).
- Разделители: dashed borders, много воздуха, крупные суммы.
- Радиусы: pill для чипов, мягкие карточки.

### Ключевые экраны

1. **Import/Hero**: вставить OFD HTML, загрузить файл, скан QR, вставить API payload.
2. **Participants**: быстрые чипы, цветовые токены, drag/merge опционально позже.
3. **Items**: строка позиции = название, цена, qty, чипы участников, "всем/никому".
4. **Payments**: один или несколько плательщиков, предупреждение о расхождении.
5. **Settlement**: итог, баланс, минимальные переводы, копировать/шарить/CSV.

### UX-правила

- Mobile-first, крупные тач-таргеты >= 44px.
- Видимые label, ошибки рядом с полем.
- Не полагаться на цвет: статус также текстом/иконкой.
- `prefers-reduced-motion`: отключать лишние анимации.
- Состояние сохранять в `localStorage` и/или shareable URL hash.

## 10. GitHub Pages и окружения

```text
Local dev:      Vite dev server + mock adapters
GitHub Pages:   static build, client-only adapters enabled
Optional API:   separate proxy deployment, frontend gets only base URL
```

`vite.config.ts`: `base: '/<repo>/'` для Pages, роутер в `hash` режиме или `404.html` fallback для BrowserRouter.

CI: lint → typecheck → unit → build → deploy-pages.

## 11. Тестирование и качество

- **Unit/domain**: split engine, rounding, settlement minimization, money/cents.
- **Adapter/contract tests**: парсеры/мапперы возвращают валидный `Receipt` или безопасно обрабатывают битые входы.
- **Integration/smoke**: app smoke, import flow, storage sessions/templates.
- **E2E (Playwright)**: smoke, mobile viewport без overflow, keyboard-only, share flow, sessions modal.
- **A11y**: @axe-core/playwright (critical violations gate) + keyboard-only сценарий.
- **Env-gated integration**: real provider/proxy проверка запускается только при наличии `REAL_RECEIPT_API_URL` и валидных QR/FN/FD/FP.
- **Fixtures**: OFD HTML, CSV, QR payload, PDF, images, broken receipts.
- **CI**: `format:check` → `lint` → `typecheck` → `test` → `playwright e2e` → `build`.

## 12. Безопасность и приватность

- Чеки обрабатываются локально по умолчанию.
- Не логировать полные чеки/персональные данные в аналитику.
- API ключи только server-side.
- Санитизировать HTML перед любым рендером; парсить через DOMParser, не `innerHTML` в UI.
- Экспорт CSV — UTF-8 BOM опционально для Excel, но без утечки лишних метаданных.

## 13. Статус реализации

### Реализовано (MVP/v1/v2)

- Доменная модель, money in integer cents, split engine, unit tests.
- Участники, позиции, общие/персональные назначения, несколько плательщиков, частичные оплаты по чекам.
- Импорт: ручной, CSV, OFD HTML, QR payload/image, PDF, OFD links, OCR изображений, несколько файлов/чеков.
- Экспорт/шаринг: CSV, JSON, print/PDF report, copy/share text, VK/Telegram/WhatsApp/Max, share link hash.
- PWA/offline, GitHub Pages deploy, SEO/OG/robots/sitemap/404, RU/EN, dark theme, mobile адаптация.
- Сессии/история: сохранение/загрузка/переименование/удаление сессий, localStorage v2, undo/redo внутри сессии (Ctrl/⌘+Z, Shift+Ctrl/⌘+Z).
- Шаблоны: сохранение и применение шаблонов участников.
- API/proxy: клиент адаптера, OFD.ru mapper, deployable Cloudflare Worker proxy (`api/worker`) с `/health`, `x-request-id` и структурными логами; env-gated real-provider integration test.
- A11y: skip link, focus-visible, focus trap/Escape для модалок, aria-live/status, улучшенный контраст faint-текста, axe-core e2e smoke.
- Контрактные/битые фикстуры: CSV/OFD HTML/QR/OFD.ru/PDF text/image-source контрактные проверки, broken CSV/HTML/JSON/QR cases.
- Валидация границ: Zod-схемы для storage/share-state normalization (`src/domain/model/schemas.ts`).

### Дальнейшие улучшения

- Реальный прод-деплой proxy с секретами и внешним uptime/alerting мониторингом (код и `/health` готовы; требуется инфраструктурный деплой).
- Полный ручной a11y-аудит со screen reader и формальная проверка WCAG AA контраста во всех состояниях обеих тем.
- Интеграционные/контрактные тесты с реальным OCR/PDF runtime (tesseract/pdfjs) и расширенная матрица битых бинарных фикстур.

## 14. Решения, которые важно зафиксировать сразу

- **Money = integer cents**, не float.
- **Domain-first**: парсеры и UI не содержат бизнес-математики.
- **Adapter contract**: любой новый источник чека реализует один интерфейс.
- **Static-first**: всё, что можно, работает на GitHub Pages без backend.
- **Privacy-first**: локальная обработка по умолчанию.
