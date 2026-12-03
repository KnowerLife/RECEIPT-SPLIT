<div align="center">

<img src="./public/og-image.png" alt="RECEIPT-SPLIT — разделить чек без лишнего шума" width="100%" />

# RECEIPT-SPLIT

**Бесплатный сервис для честного разделения чека между друзьями, коллегами и компанией.**

[![Deploy to GitHub Pages](https://github.com/KnowerLife/RECEIPT-SPLIT/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/KnowerLife/RECEIPT-SPLIT/actions/workflows/deploy-pages.yml)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0b1f2a)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PWA](https://img.shields.io/badge/PWA-ready-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Tests](https://img.shields.io/badge/tests-Vitest%20%2B%20Playwright-6E9F18)](#-тесты)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

[**Открыть сайт**](https://receipt-split.ru/) · [**Репозиторий**](https://github.com/KnowerLife/RECEIPT-SPLIT) · [**Баг/идея**](https://github.com/KnowerLife/RECEIPT-SPLIT/issues) · [**Архитектура**](./ARCHITECTURE.md)

</div>

---

## ✨ Возможности

### 📥 Импорт чеков

- **Фото/OCR** — распознавание чека с изображения через `tesseract.js` (rus+eng), поддержка нескольких фото одного чека.
- **PDF** — извлечение текста и позиций через `pdfjs-dist`.
- **QR / ссылка ОФД** — парсинг payload `t,s,fn,i,fp,n`, ссылки Platforma OFD / OFD.ru, попытка получить данные через API/публичную страницу.
- **OFD HTML** — локальный парсинг HTML-чека Platforma OFD (DOMParser, без рендера сырого HTML).
- **CSV** — автоопределение разделителя и заголовков.
- **Ручной ввод** — добавление и редактирование позиций вручную.
- **Несколько чеков** — импорт по очереди, добавление/замена, фильтр по чеку, переименование чека.

### 🧮 Расчёт

- Участники с цветовыми метками.
- Назначение позиции конкретным людям или пометка «Общая».
- Назначение участников на весь чек сразу.
- Несколько плательщиков, кнопка «Оплатил всё».
- Раздельные оплаты по каждому чеку.
- Деньги считаются в **целых копейках** (integer cents), без float-ошибок.
- Алгоритм минимальных переводов (min-cash-flow).
- Предупреждения: расхождение оплаты/итога, неназначенные позиции.

### 📤 Результат и экспорт

- Понятный итог: кто сколько потратил/заплатил, баланс, кому и сколько перевести.
- Статистика: средний чек, % оплачено, самая дорогая/общая позиция, «кто и что оформил из чека».
- **Копировать итог**, **поделиться ссылкой** (состояние в URL hash).
- Экспорт **PDF** (красивый print-report), **CSV**, **JSON**.
- Шаринг в **VK**, **Telegram**, **WhatsApp**, **Max**.
- Во все экспорты/текст итога добавлены копирайт и ссылки на разработчика/репозиторий.

### 📱 UX / PWA

- Адаптивный интерфейс: desktop + отдельная проработка mobile.
- Светлая/тёмная тема.
- RU/EN переключение языка.
- Пошаговый тур «Как пользоваться».
- Установка как **PWA** (manifest, service worker, offline precache).
- Локальное сохранение в `localStorage` — без серверной БД.

---

## 🚀 Быстрый старт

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

## 📜 Скрипты

| Команда                    | Описание                             |
| -------------------------- | ------------------------------------ |
| `npm run dev`              | Запуск dev-сервера Vite              |
| `npm run build`            | TypeScript build + production сборка |
| `npm run preview`          | Предпросмотр production сборки       |
| `npm run test`             | Unit/smoke тесты Vitest              |
| `npm run test:watch`       | Vitest в watch-режиме                |
| `npm run test:e2e:install` | Установка Chromium для Playwright    |
| `npm run test:e2e`         | E2E smoke тесты Playwright           |
| `npm run typecheck`        | Проверка TypeScript                  |

---

## 🧩 Стек

| Слой      | Технологии                                      |
| --------- | ----------------------------------------------- |
| Frontend  | React 19, TypeScript, Vite 6                    |
| Тесты     | Vitest, Testing Library, Playwright             |
| PWA       | `vite-plugin-pwa`, Workbox                      |
| Импорт    | `pdfjs-dist`, `jsqr`, `tesseract.js`, DOMParser |
| Валидация | Zod                                             |
| Деплой    | GitHub Pages, GitHub Actions                    |

---

## 📁 Структура проекта

```text
.
├── .github/workflows/      # CI/CD (GitHub Pages deploy)
├── api/                    # Пример serverless/proxy для внешнего API (без секретов во фронте)
├── public/                 # Иконки, OG, robots, sitemap, CNAME
├── src/
│   ├── adapters/           # Импорт/экспорт/API адаптеры
│   │   ├── export/         # CSV/JSON/print-report
│   │   └── receipt/        # OFD HTML, PDF, QR, image OCR, OFD link, CSV, API
│   ├── app/                # Главный UI/App state
│   ├── domain/             # Модели, деньги (cents), settlement engine
│   └── shared/             # i18n, стили, утилиты
├── tests/
│   ├── unit/               # Vitest unit/smoke
│   ├── e2e/                # Playwright smoke
│   └── fixtures/           # Фикстуры чеков/скриншотов
├── ARCHITECTURE.md
└── README.md
```

---

## ⚙️ Переменные окружения

| Переменная             | Назначение                                                                   | По умолчанию                                   |
| ---------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------- |
| `VITE_RECEIPT_API_URL` | URL внешнего API/прокси для получения данных чека (ОФД-провайдеры с ключами) | не задан (используется `NoopReceiptApiClient`) |

> ⚠️ **Важно:** секретные API-ключи нельзя хранить во фронтенде. Используйте серверный proxy/serverless (пример: `api/receipt-proxy.example.ts`).

---

## 🌐 Деплой

Проект — **static-first** и готов к деплою на GitHub Pages.

- Workflow: `.github/workflows/deploy-pages.yml`
- Триггер: push в `main` или ручной `workflow_dispatch`
- Pipeline: `npm ci` → `npm run test` → `npm run build` → deploy `dist`
- Кастомный домен: `public/CNAME` (`receipt-split.ru`)

---

## 🔒 Приватность и безопасность

- Расчёты и настройки сохраняются **локально в браузере** (`localStorage`).
- Сервис **не хранит чеки на собственном сервере**.
- Импортированный OFD/HTML **парсится**, но не рендерится как сырой HTML.
- При шаринге ссылкой состояние может кодироваться в hash URL — передаётся только тем, кому вы отправили ссылку.
- Внешние запросы возможны только при импорте по внешним ссылкам/OFD или при настроенном `VITE_RECEIPT_API_URL`.
- Cookies для трекинга/рекламы не используются; для PWA может использоваться Cache Storage/Service Worker.

---

## ✅ Тесты

```bash
# Unit / smoke
npm run test

# E2E (требуется Chromium)
npm run test:e2e:install
npm run test:e2e
```

---

## 🤝 Вклад

1. Форкните репозиторий.
2. Создайте ветку: `git checkout -b feat/my-feature`
3. Внесите изменения и добавьте тесты при необходимости.
4. Проверьте: `npm run typecheck && npm run test && npm run build`
5. Откройте Pull Request с понятным описанием.

---

## 📄 Лицензия

Распространяется по лицензии [MIT](./LICENSE).

---

<div align="center">

Сделано с вниманием к деталям · [KnowerLife](https://github.com/KnowerLife) · [RECEIPT-SPLIT](https://github.com/KnowerLife/RECEIPT-SPLIT)

</div>
