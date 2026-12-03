<div align="center">

<img src="./public/og-image.png" alt="RECEIPT-SPLIT — разделить чек без лишнего шума" width="100%" />

# RECEIPT-SPLIT

**Бесплатный сервис для честного разделения чека между друзьями, коллегами и компанией.**

[![Deploy](https://github.com/KnowerLife/RECEIPT-SPLIT/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/KnowerLife/RECEIPT-SPLIT/actions/workflows/deploy-pages.yml)
[![CI](https://github.com/KnowerLife/RECEIPT-SPLIT/actions/workflows/ci.yml/badge.svg)](https://github.com/KnowerLife/RECEIPT-SPLIT/actions/workflows/ci.yml)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0b1f2a)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

[**Открыть сайт**](https://receipt-split.ru/) · [**Репозиторий**](https://github.com/KnowerLife/RECEIPT-SPLIT) · [**Issues**](https://github.com/KnowerLife/RECEIPT-SPLIT/issues) · [**Архитектура**](./ARCHITECTURE.md) · [**Changelog**](./CHANGELOG.md)

</div>

---

## Для чего нужен RECEIPT-SPLIT

RECEIPT-SPLIT помогает быстро и честно разделить общие расходы, когда один чек или несколько чеков оплачивают разные люди.

**Типичные сценарии:**

- **Кафе, ресторан, доставка** — кто-то заплатил за весь стол, а каждому нужно посчитать свою долю.
- **Офисные обеды и кофе** — собрать позиции из нескольких чеков и понять, кто кому сколько переводит.
- **Поездки и мероприятия** — вести общие траты, учитывать разных плательщиков и получать итоговый расчёт.
- **Совместные покупки** — разделить общие и персональные позиции без ручных расчётов в заметках или таблицах.

**Как это работает:**

1. **Добавьте участников** — можно сохранить шаблоны/группы для повторных встреч.
2. **Загрузите чек** — фото, PDF, QR, ссылка ОФД, OFD HTML, CSV или ручной ввод. Можно добавить несколько чеков в одну сессию.
3. **Отметьте, кто что ел/брал** — для каждой позиции выберите конкретных участников или отметьте её как общую.
4. **Укажите, кто платил** — один человек или несколько плательщиков, в том числе по разным чекам.
5. **Получите результат** — сервис покажет балансы и минимальный набор переводов «кто кому сколько должен», а итог можно скопировать, поделиться ссылкой или экспортировать.

Сервис работает в браузере, данные по умолчанию сохраняются локально на устройстве, а для GitHub Pages не требуется backend.

---

## Возможности

### Импорт чеков

- **Фото/OCR** — распознавание чека через `tesseract.js` (rus+eng), поддержка нескольких фото.
- **PDF** — извлечение текста и позиций через `pdfjs-dist`.
- **QR / ссылка ОФД** — парсинг `t,s,fn,i,fp,n`, ссылки Platforma OFD / OFD.ru, попытка получить данные через API/публичную страницу.
- **OFD HTML** — локальный парсинг HTML-чека Platforma OFD (DOMParser, без рендера сырого HTML).
- **CSV** — автоопределение разделителя и заголовков.
- **Ручной ввод** — добавление и редактирование позиций.
- **Несколько чеков** — добавление/замена, фильтр по чеку, переименование, назначение участников/оплат на весь чек.

### Расчёт и работа с позициями

- **Участники** с цветовыми метками, шаблоны участников/групп.
- **Назначение позиций** конкретным людям или «Общая».
- **4 вида отображения позиций** (переключатель в заголовке блока):
  - **Список** — табличный вид с редактированием названия, кол-ва, цены и чипами участников.
  - **Карточки** — наглядные карточки позиций, удобно на мобильных.
  - **Компакт** — плотный вид для длинных чеков.
  - **Матрица** — сетка с колонками участников для быстрой отметки, кто участвует в каждой позиции.
- **Несколько плательщиков** / «Оплатил всё» / оплаты по каждому чеку.
- Деньги считаются в **целых копейках** (integer cents), без float-ошибок.
- **Алгоритм минимальных переводов** (min-cash-flow).
- Предупреждения: расхождение оплаты/итога, неназначенные позиции.

### Результат и экспорт

- Итог: кто сколько потратил/заплатил, баланс, кому и сколько перевести.
- Статистика: средний чек, % оплачено, самая дорогая/общая позиция.
- **Копировать итог**, **поделиться ссылкой** (состояние в URL hash).
- Экспорт **PDF** (print-report), **CSV**, **JSON**.
- Шаринг в **VK**, **Telegram**, **WhatsApp**, **Max**.
- Копирайт и ссылки на разработчика/репозиторий в экспортах/итоге.

### Сессии, PWA, UX

- **Сессии и шаблоны** — сохранение/загрузка сессий, шаблоны участников (localStorage v2, миграция с v1), undo/redo (Ctrl/⌘+Z, Shift+Ctrl/⌘+Z).
- **PWA** — установка (иконка в шапке/футере при `beforeinstallprompt`), manifest, service worker, offline precache.
- **Адаптивный UI** — desktop + mobile, receipt-paper стиль, тёмная тема.
- **RU/EN**, тур «Как пользоваться», кнопка «Наверх».
- Политики privacy/cookies, SEO/OG/meta, 404 для GitHub Pages.

---

## Как пользоваться

### 1. Добавьте участников

- В блоке **«Участники»** введите имена и нажмите **«Добавить»** (или Enter).
- У каждого участника есть цветная метка — по ней удобно ориентироваться в позициях и итогах.
- Можно сохранить текущий набор участников как **шаблон** и применять его в новых сессиях.

### 2. Импортируйте чек

Нажмите **«Импорт чека»** и выберите удобный формат:

- **Фото** — сфотографируйте или загрузите изображение чека (OCR).
- **PDF** — загрузите PDF-файл чека.
- **QR / ссылка ОФД** — вставьте QR-payload (`t=...&s=...&fn=...&i=...&fp=...&n=...`) или ссылку на чек.
- **OFD HTML** — вставьте HTML-страницу чека (например, Platforma OFD).
- **CSV** — загрузите таблицу с позициями.
- **Вручную** — добавьте позиции по одной в блоке «Позиции».

Можно загрузить **несколько чеков** в одну сессию. Для каждого чека доступны фильтр, переименование, назначение участников/оплат на весь чек.

> Если позиции не распознаются по QR/ссылке, попробуйте импорт HTML/PDF/фото или настройте `VITE_RECEIPT_API_URL` для API/proxy.

### 3. Назначьте позиции

- Для каждой позиции выберите, кто её потреблял: нажмите чипы участников или отметьте как **«Общая»**.
- Используйте режимы отображения: **Список**, **Карточки**, **Компакт**, **Матрица** — матрица удобна для быстрого массового назначения.
- Можно редактировать название, количество и цену позиции.
- Предупреждения подскажут, если есть неназначенные позиции или расхождение сумм.

### 4. Укажите, кто платил

- В блоке **«Оплаты»** укажите, кто и сколько заплатил.
- Поддерживаются **несколько плательщиков** и частичные оплаты.
- Можно быстро выбрать одного плательщика за весь чек или разнести оплаты по отдельным чекам.

### 5. Получите итог

В блоке **«Итог»** сервис показывает:

- сколько каждый потратил и сколько заплатил;
- баланс каждого участника;
- **минимальный набор переводов** «кто кому сколько должен».

Дальше можно:

- **Скопировать итог** или **поделиться ссылкой** (состояние кодируется в URL hash).
- Экспортировать в **PDF / CSV / JSON**.
- Отправить через **VK / Telegram / WhatsApp / Max**.

### Сессии, шаблоны и отмена действий

- **Сессии** — сохраняйте, загружайте, переименовывайте и удаляйте расчёты.
- **Шаблоны участников** — сохраняйте частые компании/группы.
- **Undo/Redo** — отменяйте и повторяйте действия кнопками в шапке или горячими клавишами `Ctrl/⌘+Z` и `Shift+Ctrl/⌘+Z`.
- Данные по умолчанию сохраняются **локально в браузере** (`localStorage`).

### PWA и офлайн

- Приложение можно установить как PWA (кнопка установки в шапке/футере, когда браузер поддерживает).
- Статические ресурсы кэшируются service worker’ом; базовый сценарий доступен офлайн.

## Быстрый старт

### Требования

- Node.js 22+
- npm

### Установка и запуск

```bash
git clone https://github.com/KnowerLife/RECEIPT-SPLIT.git
cd RECEIPT-SPLIT
npm install
npm run dev
```

Приложение откроется на Vite dev server (обычно `http://localhost:5173`).

### Сборка

```bash
npm run build
npm run preview
```

---

## Скрипты

| Команда                    | Описание                             |
| -------------------------- | ------------------------------------ |
| `npm run dev`              | Dev-сервер Vite                      |
| `npm run build`            | TypeScript build + production сборка |
| `npm run preview`          | Предпросмотр production сборки       |
| `npm run test`             | Unit/smoke тесты Vitest              |
| `npm run test:watch`       | Vitest в watch-режиме                |
| `npm run test:e2e:install` | Установка Chromium для Playwright    |
| `npm run test:e2e`         | E2E smoke/axe тесты Playwright       |
| `npm run typecheck`        | Проверка TypeScript                  |
| `npm run lint`             | ESLint                               |
| `npm run lint:fix`         | ESLint с автофиксами                 |
| `npm run format`           | Prettier write                       |
| `npm run format:check`     | Prettier check                       |

---

## Стек

| Слой      | Технологии                                      |
| --------- | ----------------------------------------------- |
| Frontend  | React 19, TypeScript, Vite 6                    |
| Тесты     | Vitest, Testing Library, Playwright, axe-core   |
| Качество  | ESLint, Prettier, GitHub Actions CI             |
| PWA       | `vite-plugin-pwa`, Workbox                      |
| Импорт    | `pdfjs-dist`, `jsqr`, `tesseract.js`, DOMParser |
| Валидация | Zod                                             |
| Деплой    | GitHub Pages, GitHub Actions                    |

---

## Структура проекта

```text
.
├── .github/                 # CI/deploy, issue/PR templates
├── api/worker/              # Пример Cloudflare Worker proxy (секретные API-ключи)
├── public/                  # Статика, иконки, OG, 404, robots/sitemap/CNAME
├── src/
│   ├── app/                 # App shell: тонкий App.tsx + композиция
│   │   ├── components/      # UI секции и модалки
│   │   ├── hooks/           # Логика/состояние: useReceiptApp, useImportFlow, ...
│   │   └── lib/             # App-хелперы
│   ├── adapters/            # Импорт/экспорт/хранилище/API клиенты
│   ├── domain/              # Чистая модель, деньги (cents), расчёт split
│   └── shared/
│       ├── lib/             # i18n (ru/en), утилиты
│       └── styles/          # CSS-модули (base/panels/receipts/overlays)
├── tests/
│   ├── e2e/                 # Playwright smoke/axe
│   └── unit/                # Vitest unit/contract/fixtures
├── ARCHITECTURE.md
├── CHANGELOG.md
├── CONTRIBUTING.md
└── SECURITY.md
```

---

## Тесты и качество

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

E2E:

```bash
npm run test:e2e:install
npm run test:e2e
```

> `tests/unit/real-provider.integration.test.ts` запускается только при заданных env (`REAL_RECEIPT_API_URL` + `REAL_RECEIPT_QR` или `REAL_RECEIPT_FN/FD/FP`).

---

## Безопасность и приватность

- Приложение **static-first**: работает на GitHub Pages без обязательного backend.
- Данные чеков по умолчанию хранятся **локально в браузере** (`localStorage`).
- **Секретные API-ключи не кладутся в frontend**. Для провайдеров с ключами используйте proxy (`api/worker`).
- OFD/HTML/QR/файлы — ненадёжный ввод: парсинг через DOMParser/sanitization, без рендера сырого HTML.
- Подробности: [SECURITY.md](./SECURITY.md).

---

## Деплой

- **GitHub Pages**: workflow `.github/workflows/deploy-pages.yml` собирает `dist` и деплоит Pages.
- **Кастомный домен**: `public/CNAME` (`receipt-split.ru`).
- **API proxy (опционально)**: Cloudflare Worker в `api/worker` (env: `PROVIDER`, `API_KEY`, `ALLOWED_ORIGINS`, опц. `RATE_LIMIT_*`).

---

## Contributing

См. [CONTRIBUTING.md](./CONTRIBUTING.md). Баги/идеи — в [Issues](https://github.com/KnowerLife/RECEIPT-SPLIT/issues).

## Лицензия

[MIT](./LICENSE) © [KnowerLife](https://github.com/KnowerLife)
