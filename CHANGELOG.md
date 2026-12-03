# Changelog

All notable changes to this project will be documented in this file.

## [0.2.1] - 2026-12-03

### Changed

- `src/app` дополнительно модульизирован: `App.tsx` превращён в тонкую композицию, логика вынесена в `hooks/` (`useReceiptApp`, `useImportFlow`, `usePwaInstall`, `useScrollTop`, `useTour`).

### Fixed

- Кнопка установки PWA: убрано смещение шапки/футера, кнопка возвращена в меню шапки (компактно на mobile) и в ряд ссылок футера.
- Исправлено дублирование секции «Загруженные чеки».

### Docs

- Обновлён README (структура проекта, hooks/modules).

## [0.2.0] - 2026-12-03

### Added

- **Сессии и шаблоны (v2 storage):** сохранение/загрузка сессий, история, шаблоны участников, миграция с v1.
- **PWA установка:** кнопка-иконка установки в шапке и футере (при `beforeinstallprompt`), manifest/service worker.
- **Кнопка «Наверх»** для быстрого возврата к шапке.
- **Экспорт/шаринг:** PDF, CSV, JSON, копирование, share-link, VK/Telegram/WhatsApp/Max; копирайт и ссылки в экспортах.
- **Импорт:** QR-изображение, OFD-ссылки, улучшенный PDF/OCR/HTML парсинг, preview перед применением.
- **UX/UI:** receipt-paper стиль, mobile rework, тёмная тема, RU/EN, тур, политики privacy/cookies, 404, SEO/meta/OG.
- **Качество:** ESLint + Prettier, CI (lint/typecheck/test/e2e/build), Playwright smoke+a11y, contract/broken-fixture тесты.
- **API proxy:** Cloudflare Worker пример (`api/worker`) с валидацией env, CORS allowlist, rate limit.

### Changed

- Крупный рефакторинг: `App.tsx` разбит на модули/компоненты, CSS и i18n разделены на части.
- Улучшена доступность, мобильная раскладка и визуальная консистентность.

### Fixed

- Исправлены e2e-селекторы/стабильность CI, проблема пустой production-страницы из-за неудачных deploy workflow, выравнивание шапки/кнопок, смещение шапки/футера при кнопке установки.

## [0.1.0] - 2026-12-02

### Added

- Первый публичный релиз: базовый импорт чеков, участники, назначение позиций, расчёт переводов, локальное сохранение, GitHub Pages deploy.
