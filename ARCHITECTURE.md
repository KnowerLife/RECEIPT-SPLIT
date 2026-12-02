# RECEIPT-SPLIT — архитектура и структура проекта

## 1. Цели продукта

Сервис для разделения чека между участниками, вдохновлённый UX [biller.gofmanvlad.com](https://biller.gofmanvlad.com/) и логикой [KnowerLife/calculator](https://github.com/KnowerLife/calculator), с расширенной загрузкой чеков.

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

### Biller (UX/UI ориентир)
По наблюдаемому фронтенду (`/assets/index-*.css`, метаданные): спокойный бумажный визуальный язык, моноширинный шрифт (`Menlo/Courier New`), тёплый фон `#fef9f6`, акцентные пастельные чипы, пунктирные разделители, крупная типографика, mobile-first, PWA-манифест. 

Берём:
- визуальную систему: бумажная поверхность, чипы участников, аккуратные dashed-секции, крупные суммы;
- UX-паттерн: участники → позиции → выбор потребителей по каждой позиции → плательщики → итоговые переводы;
- локальное состояние и быстрые правки без тяжёлых модалок.

Не копируем: внутреннюю реализацию, ассеты, брендовые тексты/метрики.

### KnowerLife/calculator (логика ориентир)
Из `calculator.py`: модель `Receipt` с `shared_items` и индивидуальными `items`, расчёт долей, список сверки, CSV-экспорт, ввод QR/CSV/вручную.

Берём:
- нормализацию позиций: `name, price, quantity, members/shared`;
- расчёт долгов относительно плательщика;
- сверочный отчёт и CSV;
- идею нескольких источников данных (manual/QR/CSV).

Меняем:
- Telegram-состояния → web state machine/store;
- глобальный `user_data` → иммутабельная доменная модель + чистые функции;
- прямой вызов API с ключом в env → адаптер через backend/proxy интерфейс.

## 3. Предлагаемый стек

| Слой | Выбор | Почему |
|---|---|---|
| Frontend | Vite + React + TypeScript | Быстрый статический билд для GitHub Pages, компонентный UI, удобные тесты. |
| State | Zustand или React Reducer + Context | Простой локальный стейт, легко сериализовать в URL/localStorage. |
| Styling | CSS Modules / Tailwind tokens + CSS variables | Точное попадание в biller-like дизайн-систему; токены в одном месте. |
| Validation | Zod | Нормализация входных данных чеков/API/CSV. |
| Parsing | DOMParser (OFD HTML), PapaParse/собственный CSV, jsQR/zxing-wasm (QR image), pdf.js (PDF text) | Клиентский парсинг без сервера. |
| Tests | Vitest + Testing Library + Playwright smoke | Core-логика юнитами, критический flow e2e. |
| Deploy | GitHub Actions → GitHub Pages | Статический деплой из `main`. |
| Optional API | Cloudflare Worker / Vercel Function / tiny Node proxy | Только для секретных API-ключей и CORS. |

Альтернатива: чистый Vanilla TS + Web Components, если хотим минимальный bundle; но React+TS быстрее для итераций и ближе к наблюдаемому biller-стеку.

## 4. Архитектура (Clean/feature-oriented)

```text
src/
  app/                      # bootstrap, router, providers, layout
  pages/                    # SplitPage, ImportPage, About/Help
  features/
    participants/           # UI + hooks для участников
    items/                  # позиции чека, назначение потребителей
    payments/               # кто сколько заплатил, несколько плательщиков
    settlement/             # итоговые переводы, экспорт
    receipt-import/         # upload, preview, source selection, mapping
  domain/
    model/                  # Receipt, Item, Participant, Payment, Settlement
    money/                  # Decimal/cents helpers, rounding
    split/                  # pure split engine
    validation/             # zod schemas, invariants
  adapters/
    receipt/
      ofd-html/             # Platforma OFD / generic OFD HTML parser
      qr/                   # QR payload parser + image decode
      csv/                  # CSV import
      manual/               # form -> domain
      api/                  # external receipt API client interface
    storage/                # localStorage/session/export
    export/                 # CSV/JSON/share link
  shared/
    ui/                     # Chip, Button, Card, Section, MoneyInput
    lib/                    # dates, ids, formatting, cn
    styles/                 # tokens.css, reset, typography
  workers/                  # optional: heavy parsing in Web Worker
tests/
  unit/
  integration/
  e2e/
public/
  icons/
  manifest.webmanifest
.github/workflows/pages.yml
opencode.json
AGENTS.md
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
  priceCents: MoneyCents;      // цена за единицу
  quantity: number;            // по умолчанию 1
  totalCents: MoneyCents;      // price*quantity - скидка + наценка
  vatRate?: number;            // 10/20/22/null
  consumers: string[];         // participant ids; пусто = не назначено
  isShared?: boolean;          // явный общий товар
  sourceMeta?: {
    raw?: unknown;
    code?: string;             // КТ/штрихкод
    productType?: string;      // ТМ/товар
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
  date?: string;               // ISO
  merchant?: {
    name?: string;
    inn?: string;
    address?: string;
  };
  items: ReceiptItem[];
  payments: Payment[];
  currency: 'RUB';
  meta?: {
    fn?: string; fd?: string; fp?: string;
    shift?: string; cashier?: string;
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
  balances: Array<{ participantId: string; consumedCents: number; paidCents: number; balanceCents: number }>;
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

| Адаптер | Вход | Стратегия | GitHub Pages |
|---|---|---|---|
| `ofd-html` | HTML email/страница OFD | `DOMParser`, извлечение таблиц позиций, итогов, ФН/ФД/ФП, QR-ссылки | Да, полностью клиент |
| `qr-image` | фото/скрин QR | декод QR → payload `t,s,fn,i,fp` | Да, клиент; для расшифровки нужен внешний API/proxy |
| `qr-payload` | строка параметров | парсинг параметров, создание receipt-meta | Да |
| `csv` | CSV экспорт/ручной | маппинг колонок `Товар;Цена;Количество` | Да |
| `json` | внутренний экспорт | schema validation | Да |
| `api` | proverkacheka/другой | `ReceiptApiClient` интерфейс, нормализация ответа | Только через proxy/serverless |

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

## 11. Тестирование

- **Unit/domain**: split engine, rounding, settlement minimization, OFD parser fixtures.
- **Contract tests**: каждый adapter отдаёт валидный `Receipt`.
- **Integration**: импорт OFD HTML → preview → assign → settlement.
- **E2E smoke**: mobile viewport, keyboard-only, import sample, export CSV.
- **Fixtures**: обезличенный Platforma OFD HTML, CSV, QR payload, broken receipts.

## 12. Безопасность и приватность

- Чеки обрабатываются локально по умолчанию.
- Не логировать полные чеки/персональные данные в аналитику.
- API ключи только server-side.
- Санитизировать HTML перед любым рендером; парсить через DOMParser, не `innerHTML` в UI.
- Экспорт CSV — UTF-8 BOM опционально для Excel, но без утечки лишних метаданных.

## 13. План реализации (MVP → v2)

### MVP
1. Доменная модель + split engine + unit tests.
2. UI: участники, ручные позиции, назначение, один плательщик, итог.
3. Импорт: CSV + OFD HTML (Platforma sample) + ручной QR payload.
4. Экспорт: CSV, копирование итогов, localStorage.
5. GitHub Pages deploy.

### v1
1. Несколько плательщиков и частичные оплаты.
2. QR image scan в браузере.
3. Share link / JSON export-import.
4. PWA/offline.

### v2
1. Optional proxy API для ФНС/proverkacheka.
2. PDF/image OCR-assisted import (осторожно с качеством).
3. История чеков, группы, шаблоны.

## 14. Решения, которые важно зафиксировать сразу

- **Money = integer cents**, не float.
- **Domain-first**: парсеры и UI не содержат бизнес-математики.
- **Adapter contract**: любой новый источник чека реализует один интерфейс.
- **Static-first**: всё, что можно, работает на GitHub Pages без backend.
- **Privacy-first**: локальная обработка по умолчанию.
