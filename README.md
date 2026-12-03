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

## Возможности

### Импорт чеков

- **Фото/OCR** — распознавание чека через `tesseract.js` (rus+eng), несколько фото одного чека.
- **PDF** — извлечение текста и позиций через `pdfjs-dist`.
- **QR / ссылка ОФД** — парсинг `t,s,fn,i,fp,n`, ссылки Platforma OFD / OFD.ru, попытка получить данные через API/публичную страницу.
- **OFD HTML** — локальный парсинг HTML-чека Platforma OFD (DOMParser, без рендера сырого HTML).
- **CSV** — автоопределение разделителя и заголовков.
- **Ручной ввод** — добавление и редактирование позиций.
- **Несколько чеков** — добавление/замена, фильтр по чеку, переименование, назначение на весь чек.

### Расчёт

- Участники с цветовыми метками.
- Назначение позиции конкретным людям или «Общая».
- Несколько плательщиков / «Оплатил всё» / оплаты по каждому чеку.
- Деньги считаются в **целых копейках** (integer cents), без float-ошибок.
- Алгоритм минимальных переводов (min-cash-flow).
- Предупреждения: расхождение оплаты/итога, неназначенные позиции.

### Результат и экспорт

- Итог: кто сколько потратил/заплатил, баланс, кому и сколько перевести.
- Статистика: средний чек, % оплачено, самая дорогая/общая позиция.
- **Копировать итог**, **поделиться ссылкой** (состояние в URL hash).
- Экспорт **PDF** (print-report), **CSV**, **JSON**.
- Шаринг в **VK**, **Telegram**, **WhatsApp**, **Max**.
- Копирайт и ссылки на разработчика/репозиторий в экспортах/итоге.

### Сессии, PWA, UX

- **Сессии и шаблоны** — сохранение/загрузка сессий, шаблоны участников (localStorage v2, миграция с v1).
- **PWA** — установка (иконка в шапке/футере при `beforeinstallprompt`), manifest, service worker, offline precache.
- **Адаптивный UI** — desktop + mobile, receipt-paper стиль, тёмная тема.
- **RU/EN**, тур «Как пользоваться», кнопка «Наверх».
- Политики privacy/cookies, SEO/OG/meta, 404 для GitHub Pages.

---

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
