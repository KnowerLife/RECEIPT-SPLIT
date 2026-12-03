import { createContext, useContext } from 'react';

export type Lang = 'ru' | 'en';

export const translations = {
  ru: {
    appTitle: 'RECEIPT-SPLIT — разделить чек между друзьями онлайн',
    eyebrow: 'RECEIPT-SPLIT · static-first',
    h1a: 'Разделить чек',
    h1b: 'без лишнего шума.',
    lead: 'Бесплатный сервис для разделения чека между друзьями, коллегами или компанией. Импортируйте чек из фото, PDF, QR или OFD, назначьте позиции участникам и сразу получите расчёт — кто кому и сколько должен перевести.',
    themeLight: '☀ Светлая',
    themeDark: '☾ Тёмная',
    copySummary: 'Копировать итог',
    share: 'Поделиться',
    reset: 'Сброс',
    copied: 'Скопировано',
    copyFailed: 'Не удалось скопировать',
    linkCopied: 'Ссылка скопирована',
    participants: 'Участники',
    participantsHint: 'Добавьте тех, кто делит чек.',
    name: 'Имя',
    add: 'Добавить',
    remove: 'Удалить',
    importReceipt: 'Импорт чека',
    importHint: 'Загрузите один или несколько чеков — фото, PDF, HTML, CSV, QR или ссылка OFD.',
    importBtn: 'Импортировать чек',
    openPreview: 'Открыть preview',
    importModalTitle: 'Импорт чека',
    importModalHint:
      'Можно добавить несколько чеков подряд. После preview нажмите «Добавить к чеку».',
    close: 'Закрыть',
    chooseFiles: 'Выбрать файлы',
    canSelectMultiple: 'Можно выбрать несколько файлов',
    qrPlaceholder: 'QR payload / ссылка OFD',
    qrLabel: 'QR payload или ссылка OFD',
    load: 'Загрузить',
    pasteHtmlApi: 'Вставить HTML чека / API',
    pasteHtmlPlaceholder: 'Вставьте HTML чека OFD...',
    previewHtml: 'Preview HTML',
    requestApi: 'Запросить через API',
    addToReceipt: 'Добавить к чеку',
    replaceAll: 'Заменить всё',
    cancel: 'Отмена',
    positions: 'Позиции',
    positionsHint:
      'Строки — позиции, столбцы — участники. В шапке чека выберите «На всех» или конкретных участников. Длинные названия можно читать и редактировать прямо в ячейке (растяните по высоте).',
    itemName: 'Название позиции',
    qty: 'Кол-во',
    pricePerUnit: 'Цена за ед.',
    priceRub: 'Цена, ₽',
    addItem: '+ Добавить',
    allReceipts: 'Все чеки',
    noItems: 'Пока нет позиций',
    noItemsHint: 'Импортируйте чек через кнопку выше или добавьте позицию вручную.',
    expandReceipt: 'Развернуть чек',
    collapseReceipt: 'Свернуть чек',
    rename: 'Переименовать',
    receiptName: 'Название чека',
    posCount: 'поз.',
    toAll: 'На всех',
    deleteReceipt: 'Удалить чек',
    forReceipt: 'Кому чек:',
    assignToAll: 'Назначить {name} на весь чек',
    removeFromAll: 'Убрать {name} из всего чека',
    itemTitle: 'Название',
    price: 'Цена',
    sum: 'Сумма',
    shared: 'Общая',
    sharedItem: 'Общая позиция для всех',
    sharedPos: 'Общая позиция',
    toWhom: 'Кому:',
    notAssigned: 'не назначено',
    payments: 'Оплаты',
    paymentsHint:
      'Для каждого чека выберите, кто оплатил. Можно нажать на участника — он оплатит весь чек.',
    addReceiptFirst: 'Сначала добавьте чек.',
    whoPaidWhole: 'Кто оплатил весь чек:',
    splitPayment: 'Разделить оплату между несколькими',
    paymentNotSet: 'Оплата не указана.',
    paymentMismatch: 'Сумма оплаты не совпадает с суммой чека.',
    otherPayments: 'Прочие оплаты',
    totalReceipts: 'Итого чеков:',
    totalPayments: 'Итого оплат:',
    totalsMismatch: 'Общие оплаты не сходятся с итогом.',
    result: 'Итог',
    resultHint: 'Баланс по каждому участнику и минимальные переводы.',
    totalSum: 'Общая сумма',
    spent: 'Потратил(а/и)',
    paid: 'Заплатил(а/и)',
    balance: 'Баланс',
    whoTransfers: 'Кто кому переводит',
    noTransfers: 'Нет переводов — все рассчитались.',
    stats: 'Статистика',
    statsHint: 'Подробное разделение по участникам и полезные метрики.',
    whoOrdered: 'Кто и что оформил из чека',
    distributed: 'распределённых позиций',
    addParticipantsItems: 'Добавьте участника и позиции, чтобы увидеть баланс.',
    noAssigned: 'Нет назначенных позиций',
    more: '+ ещё',
    avgCheck: 'Средний чек на участника',
    paidPct: 'Оплачено от счета',
    mostExpensive: 'Самая дорогая позиция',
    mostShared: 'Самая общая позиция',
    people: 'чел.',
    resetConfirm: 'Очистить всех участников, позиции и оплаты?',
    pasteQr: 'Вставьте QR payload.',
    receiptReplaced: 'Чек заменён: {n} позиций ({src}).',
    receiptAdded: 'Добавлено: {n} позиций ({src}). Всего чеков: {total}.',
    pasteOfd: 'Вставьте HTML чека OFD или ссылку.',
    apiGot: 'Чек получен через API.',
    apiGotByLink: 'Чек получен через API по ссылке OFD.',
    platformaGot: 'Чек получен с Platforma OFD.',
    apiFail: 'Не удалось получить позиции. Проверьте API/proxy.',
    noPositions:
      'Позиции не расшифрованы: нужен настроенный API/proxy (VITE_RECEIPT_API_URL) или импорт HTML чека. Сумма импортирована как плейсхолдер — отредактируйте позиции вручную.',
    qrError: 'Ошибка QR payload',
    apiError: 'Ошибка API',
    formatPhoto: 'Фото / скрин',
    formatPhotoDesc:
      'JPG, PNG, WebP. OCR распознаёт позиции. Можно загрузить несколько фото одного чека.',
    formatQr: 'QR-код',
    formatQrDesc: 'Изображение QR или текст `t=...&s=...&fn=...&i=...&fp=...&n=...`.',
    formatPdf: 'PDF / HTML',
    formatPdfDesc: 'Электронный чек OFD/Platforma в PDF или HTML.',
    formatLink: 'Ссылка OFD',
    formatLinkDesc: '`ofd.ru/c/...`, `platformaofd.ru/...`, ссылки с fn/fp/i.',
    formatCsv: 'CSV',
    formatCsvDesc: 'Таблица с колонками названия, цены/суммы, количества.',
    formatApi: 'API (опц.)',
    formatApiDesc: 'Если задан `VITE_RECEIPT_API_URL`, можно получить позиции по QR/OFD.',
    preview: 'Preview',
    andMore: '...и ещё',
    delete: 'Удалить',
    loadedReceipts: 'Загруженные чеки',
    loadedReceiptsHint: 'Исходные позиции загруженных чеков.',
    noLoadedReceipts: 'Пока нет загруженных чеков.',
    receiptTotal: 'Итого по чеку',
    source: 'Источник',
    downloadPdf: 'Скачать PDF',
    shareResult: 'Поделиться итогом',
    footerRights: 'Все права защищены.',
    footerDev: 'Разработчик',
    footerRepo: 'Репозиторий',
    footerPrivacy: 'Политика конфиденциальности',
    footerCookies: 'Политика cookie',
    footerNoStorage:
      'Сайт не хранит ваши данные на сервере: расчёты и настройки сохраняются только в вашем браузере (localStorage).',
    privacyTitle: 'Политика конфиденциальности',
    privacyText: `1. Общие положения
RECEIPT-SPLIT — статический веб-сервис для разделения чеков. Сервис работает в браузере пользователя и не имеет собственного сервера для хранения пользовательских данных.

2. Какие данные обрабатываются
- Данные чека, участники, назначения и оплаты, которые вы вводите вручную или импортируете.
- Настройки интерфейса (язык, тема).
- Технические данные, которые ваш браузер/хостинг могут обрабатывать стандартно (IP-адрес, логи веб-сервера) — это зависит от инфраструктуры GitHub Pages/CDN, а не от логики приложения.

3. Где хранятся данные
Введённые данные и настройки сохраняются локально в вашем браузере в localStorage. При использовании функции «Поделиться» состояние может кодироваться в ссылке (hash) — такая ссылка передаётся только тем, кому вы её отправили.

4. Передача третьим лицам
Приложение не отправляет ваши чеки на сервер RECEIPT-SPLIT, так как серверной части для хранения данных нет. При импорте по внешним ссылкам/OFD или при использовании внешнего API (если вы его настроили) запросы могут уходить к соответствующим внешним сервисам.

5. Cookies
Приложение RECEIPT-SPLIT не использует cookies для отслеживания или рекламы. Могут использоваться технические механизмы браузера (localStorage, cache storage для PWA).

6. Ваши права
Вы можете очистить данные в любой момент кнопкой «Сброс» или очистив данные сайта в браузере.

7. Контакты
Разработчик: https://github.com/KnowerLife
Репозиторий: https://github.com/KnowerLife/RECEIPT-SPLIT`,
    cookiesTitle: 'Политика cookie',
    cookiesText: `RECEIPT-SPLIT не устанавливает собственные cookies для аналитики, рекламы или отслеживания.

Используются локальные технологии браузера:
- localStorage — для сохранения чека, участников, настроек языка/темы.
- Cache Storage/Service Worker — для работы PWA и офлайн-кэширования статических файлов (если поддерживается браузером).

Вы можете удалить эти данные через настройки браузера («Очистить данные сайта») или кнопкой «Сброс» в интерфейсе.`,

    tour: 'Как пользоваться',
    installApp: 'Установить приложение',
    scrollToTop: 'Наверх',
    tourNext: 'Далее',
    tourBack: 'Назад',
    tourDone: 'Готово',
    tourClose: 'Закрыть',
    tourStep1Title: '1. Добавьте участников',
    tourStep1Text:
      'Введите имена людей, которые делят чек. Можно добавить или убрать участника в любой момент.',
    tourStep2Title: '2. Импортируйте чек',
    tourStep2Text:
      'Загрузите фото, PDF, QR, HTML или CSV чек. После preview проверьте позиции и добавьте их в расчёт.',
    tourStep3Title: '3. Назначьте позиции',
    tourStep3Text:
      'Для каждой позиции выберите, кто её ел/брал, или отметьте как общую. Можно назначить участников на весь чек сразу.',
    tourStep4Title: '4. Укажите оплаты',
    tourStep4Text:
      'Отметьте, кто оплатил каждый чек полностью или разделите оплату между несколькими людьми.',
    tourStep5Title: '5. Получите итог',
    tourStep5Text:
      'Смотрите баланс, минимальные переводы, статистику, делитесь результатом, скачайте PDF или экспортируйте CSV/JSON.',
    sessions: 'Сессии',
    sessionsTemplates: 'Сессии и шаблоны',
    savedSessions: 'Сохранённые сессии',
    saveSession: 'Сохранить сессию',
    sessionName: 'Название сессии',
    noSavedSessions: 'Нет сохранённых сессий',
    current: 'Текущая',
    participantTemplates: 'Шаблоны участников',
    templateName: 'Название шаблона',
    saveParticipantsTemplate: 'Сохранить участников',
    applyTemplate: 'Применить',
    noTemplates: 'Нет шаблонов',
    sessionSaved: 'Сессия сохранена',
    templateSaved: 'Шаблон сохранён',
  },
  en: {
    appTitle: 'RECEIPT-SPLIT — split bills with friends online',
    eyebrow: 'RECEIPT-SPLIT · static-first',
    h1a: 'Split the bill',
    h1b: 'without the noise.',
    lead: 'A free service for splitting bills with friends, colleagues, or a group. Import a receipt from photo, PDF, QR, or OFD, assign items to people, and instantly get who owes whom and how much.',
    themeLight: '☀ Light',
    themeDark: '☾ Dark',
    copySummary: 'Copy summary',
    share: 'Share',
    reset: 'Reset',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    linkCopied: 'Link copied',
    participants: 'Participants',
    participantsHint: 'Add people splitting the bill.',
    name: 'Name',
    add: 'Add',
    remove: 'Remove',
    importReceipt: 'Import receipt',
    importHint: 'Upload one or more receipts — photo, PDF, HTML, CSV, QR, or OFD link.',
    importBtn: 'Import receipt',
    openPreview: 'Open preview',
    importModalTitle: 'Import receipt',
    importModalHint:
      'You can add multiple receipts in a row. After preview, click "Add to receipt".',
    close: 'Close',
    chooseFiles: 'Choose files',
    canSelectMultiple: 'You can select multiple files',
    qrPlaceholder: 'QR payload / OFD link',
    qrLabel: 'QR payload or OFD link',
    load: 'Load',
    pasteHtmlApi: 'Paste receipt HTML / API',
    pasteHtmlPlaceholder: 'Paste OFD receipt HTML...',
    previewHtml: 'Preview HTML',
    requestApi: 'Request via API',
    addToReceipt: 'Add to receipt',
    replaceAll: 'Replace all',
    cancel: 'Cancel',
    positions: 'Items',
    positionsHint:
      'Rows are items, columns are participants. In the receipt header choose "All" or specific participants. Long names are readable and editable in the cell (resize vertically).',
    itemName: 'Item name',
    qty: 'Qty',
    pricePerUnit: 'Unit price',
    priceRub: 'Price, ₽',
    addItem: '+ Add',
    allReceipts: 'All receipts',
    noItems: 'No items yet',
    noItemsHint: 'Import a receipt using the button above or add an item manually.',
    expandReceipt: 'Expand receipt',
    collapseReceipt: 'Collapse receipt',
    rename: 'Rename',
    receiptName: 'Receipt name',
    posCount: 'items',
    toAll: 'To all',
    deleteReceipt: 'Delete receipt',
    forReceipt: 'For receipt:',
    assignToAll: 'Assign {name} to whole receipt',
    removeFromAll: 'Remove {name} from whole receipt',
    itemTitle: 'Name',
    price: 'Price',
    sum: 'Total',
    shared: 'Shared',
    sharedItem: 'Shared item for all',
    sharedPos: 'Shared item',
    toWhom: 'For:',
    notAssigned: 'not assigned',
    payments: 'Payments',
    paymentsHint:
      'For each receipt choose who paid. Click a participant to make them pay the whole receipt.',
    addReceiptFirst: 'Add a receipt first.',
    whoPaidWhole: 'Who paid the whole receipt:',
    splitPayment: 'Split payment between multiple',
    paymentNotSet: 'Payment not set.',
    paymentMismatch: 'Payment total does not match receipt total.',
    otherPayments: 'Other payments',
    totalReceipts: 'Receipts total:',
    totalPayments: 'Payments total:',
    totalsMismatch: 'Overall payments do not match the total.',
    result: 'Result',
    resultHint: 'Balance per participant and minimal transfers.',
    totalSum: 'Total amount',
    spent: 'Spent',
    paid: 'Paid',
    balance: 'Balance',
    whoTransfers: 'Who transfers to whom',
    noTransfers: 'No transfers — all settled.',
    stats: 'Statistics',
    statsHint: 'Detailed breakdown by participant and useful metrics.',
    whoOrdered: 'Who got what from the receipt',
    distributed: 'assigned items',
    addParticipantsItems: 'Add participants and items to see the breakdown.',
    noAssigned: 'No assigned items',
    more: '+ more',
    avgCheck: 'Average per participant',
    paidPct: 'Paid of total',
    mostExpensive: 'Most expensive item',
    mostShared: 'Most shared item',
    people: 'ppl',
    resetConfirm: 'Clear all participants, items and payments?',
    pasteQr: 'Paste QR payload.',
    receiptReplaced: 'Receipt replaced: {n} items ({src}).',
    receiptAdded: 'Added: {n} items ({src}). Total receipts: {total}.',
    pasteOfd: 'Paste OFD receipt HTML or link.',
    apiGot: 'Receipt received via API.',
    apiGotByLink: 'Receipt received via API by OFD link.',
    platformaGot: 'Receipt received from Platforma OFD.',
    apiFail: 'Could not get items. Check API/proxy.',
    noPositions:
      'Items not decoded: configure API/proxy (VITE_RECEIPT_API_URL) or import receipt HTML. Total imported as placeholder — edit items manually.',
    qrError: 'QR payload error',
    apiError: 'API error',
    formatPhoto: 'Photo / screenshot',
    formatPhotoDesc:
      'JPG, PNG, WebP. OCR recognizes items. You can upload multiple photos of one receipt.',
    formatQr: 'QR code',
    formatQrDesc: 'QR image or text `t=...&s=...&fn=...&i=...&fp=...&n=...`.',
    formatPdf: 'PDF / HTML',
    formatPdfDesc: 'Electronic OFD/Platforma receipt in PDF or HTML.',
    formatLink: 'OFD link',
    formatLinkDesc: '`ofd.ru/c/...`, `platformaofd.ru/...`, links with fn/fp/i.',
    formatCsv: 'CSV',
    formatCsvDesc: 'Table with name, price/total, quantity columns.',
    formatApi: 'API (opt.)',
    formatApiDesc: 'If `VITE_RECEIPT_API_URL` is set, items can be fetched by QR/OFD.',
    preview: 'Preview',
    andMore: '...and',
    delete: 'Delete',
    loadedReceipts: 'Loaded receipts',
    loadedReceiptsHint: 'Original items from loaded receipts.',
    noLoadedReceipts: 'No loaded receipts yet.',
    receiptTotal: 'Receipt total',
    source: 'Source',
    downloadPdf: 'Download PDF',
    shareResult: 'Share result',
    footerRights: 'All rights reserved.',
    footerDev: 'Developer',
    footerRepo: 'Repository',
    footerPrivacy: 'Privacy Policy',
    footerCookies: 'Cookie Policy',
    footerNoStorage:
      'This site does not store your data on a server: calculations and settings are saved only in your browser (localStorage).',
    privacyTitle: 'Privacy Policy',
    privacyText: `1. General
RECEIPT-SPLIT is a static web service for splitting receipts. It runs in your browser and has no backend server for storing user data.

2. Data processed
- Receipt data, participants, assignments, and payments you enter or import.
- Interface settings (language, theme).
- Technical data your browser/hosting may process by default (IP address, web server logs) depends on GitHub Pages/CDN infrastructure, not the app logic.

3. Where data is stored
Entered data and settings are stored locally in your browser localStorage. When using "Share", state may be encoded in a link hash — that link is shared only with people you send it to.

4. Third parties
The app does not send your receipts to a RECEIPT-SPLIT server because there is no data storage backend. When importing from external links/OFD or using an external API (if configured), requests may go to those external services.

5. Cookies
RECEIPT-SPLIT does not use cookies for tracking or advertising. Browser technical mechanisms may be used (localStorage, cache storage for PWA).

6. Your rights
You can clear data anytime using "Reset" or by clearing site data in your browser.

7. Contacts
Developer: https://github.com/KnowerLife
Repository: https://github.com/KnowerLife/RECEIPT-SPLIT`,
    cookiesTitle: 'Cookie Policy',
    cookiesText: `RECEIPT-SPLIT does not set its own cookies for analytics, advertising, or tracking.

Local browser technologies used:
- localStorage — to save receipt, participants, language/theme settings.
- Cache Storage/Service Worker — for PWA and offline caching of static files (if supported by browser).

You can remove this data via browser settings ("Clear site data") or the "Reset" button in the interface.`,

    tour: 'How to use',
    installApp: 'Install app',
    scrollToTop: 'Back to top',
    tourNext: 'Next',
    tourBack: 'Back',
    tourDone: 'Done',
    tourClose: 'Close',
    tourStep1Title: '1. Add participants',
    tourStep1Text:
      'Enter names of people splitting the bill. You can add or remove participants anytime.',
    tourStep2Title: '2. Import receipt',
    tourStep2Text:
      'Upload a photo, PDF, QR, HTML, or CSV receipt. Review items in preview and add them to the calculation.',
    tourStep3Title: '3. Assign items',
    tourStep3Text:
      'For each item choose who had it, or mark as shared. You can assign participants to the whole receipt at once.',
    tourStep4Title: '4. Set payments',
    tourStep4Text: 'Mark who paid each receipt in full, or split payment between multiple people.',
    tourStep5Title: '5. Get result',
    tourStep5Text:
      'See balances, minimal transfers, stats, share the result, download a PDF, or export CSV/JSON.',
    sessions: 'Sessions',
    sessionsTemplates: 'Sessions & templates',
    savedSessions: 'Saved sessions',
    saveSession: 'Save session',
    sessionName: 'Session name',
    noSavedSessions: 'No saved sessions',
    current: 'Current',
    participantTemplates: 'Participant templates',
    templateName: 'Template name',
    saveParticipantsTemplate: 'Save participants',
    applyTemplate: 'Apply',
    noTemplates: 'No templates',
    sessionSaved: 'Session saved',
    templateSaved: 'Template saved',
  },
} as const;

export type TKey = keyof typeof translations.ru;

export interface I18n {
  lang: Lang;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
}

export const I18nContext = createContext<I18n>({
  lang: 'ru',
  t: (k) => translations.ru[k],
});

export function useI18n() {
  return useContext(I18nContext);
}

export function makeT(lang: Lang) {
  return (key: TKey, vars?: Record<string, string | number>) => {
    let s: string = translations[lang][key] ?? translations.ru[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}
