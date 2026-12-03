# Contributing to RECEIPT-SPLIT

Спасибо за интерес к проекту! Любые улучшения приветствуются: баги, UX, импорт чеков, тесты, документация.

## Быстрый старт

```bash
git clone https://github.com/KnowerLife/RECEIPT-SPLIT.git
cd RECEIPT-SPLIT
npm install
npm run dev
```

## Перед PR

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run build
```

Для e2e (опционально локально):

```bash
npm run test:e2e:install
npm run test:e2e
```

## Правила разработки

- **Деньги — только в integer cents.** Никакой float-арифметики в расчётах.
- **Static-first.** Приложение должно работать на GitHub Pages без обязательного backend.
- **Секреты не попадают в frontend.** API-ключи только в server/proxy env.
- **Ненадёжный ввод (OFD/HTML/QR/файлы) парсить безопасно.** DOMParser/sanitization, без рендера сырого HTML.
- **Маленькие модули.** Логика — в `domain/`, адаптеры — в `adapters/`, UI — в `features/`/`app/components/`.
- **Тесты.** Для фикса бага — регрессионный тест. Для парсера — fixture/contract тест где уместно.

## Структура

- `src/domain/` — чистая модель и расчёт (без DOM/React).
- `src/adapters/` — импорт/экспорт/хранилище/API.
- `src/app/` — состояние приложения, композиция секций.
- `src/app/components/` — UI-компоненты/модалки.
- `tests/unit` — Vitest.
- `tests/e2e` — Playwright smoke/axe.

## Коммиты / PR

- Один PR — одна понятная цель.
- В описании: что изменилось, как проверить, скриншот для UI.
- Не коммитьте `dist`, `node_modules`, секреты, личные данные чеков.

## Сообщить о баге / идее

Создайте issue: https://github.com/KnowerLife/RECEIPT-SPLIT/issues
