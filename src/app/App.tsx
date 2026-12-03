import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Participant,
  Payment,
  Receipt,
  ReceiptGroup,
  ReceiptItem,
} from '../domain/model/types';
import { createId } from '../shared/lib/id';
import { rublesToCents, sumCents } from '../domain/money/cents';
import { calculateSettlement } from '../domain/split/calculateSettlement';
import { parsePlatformaOfdHtml } from '../adapters/receipt/ofd-html/parsePlatformaOfdHtml';
import { parsePdf } from '../adapters/receipt/pdf/parsePdf';
import { parseReceiptImage } from '../adapters/receipt/image/parseReceiptImage';
import { parseCsv } from '../adapters/receipt/csv/parseCsv';
import {
  buildPlatformaChequeUrl,
  parseQrPayload,
  receiptFromQrPayload,
} from '../adapters/receipt/qr/parseQrPayload';
import {
  isPlatformaOfdUrl,
  parseOfdLink,
  parseOfdRuPageHtml,
} from '../adapters/receipt/ofd-link/parseOfdLink';
import {
  clearState,
  loadState,
  loadStorageV2,
  upsertCurrentSession,
  createSession,
  deleteSession,
  renameSession,
  setCurrentSession as setCurrentSessionId,
  saveParticipantTemplate,
  deleteParticipantTemplate,
  type ParticipantTemplate,
  type StorageV2,
} from '../adapters/storage/localStorage';
import { settlementToText } from '../adapters/export/exporters';
import { openPrintReport } from '../adapters/export/printReport';
import { createReceiptApiClient } from '../adapters/receipt/api/ReceiptApiClient';
import { I18nContext, makeT, type Lang } from '../shared/lib/i18n';

import {
  decodeHashState,
  decodeQrImage,
  encodeHashState,
  mkParticipant,
  type ImportPreview,
} from './lib/helpers';
import { ScrollTopButton } from './components/ScrollTopButton';
import { PolicyModal } from './components/PolicyModal';
import { TourOverlay } from './components/TourOverlay';
import { SessionsModal } from './components/SessionsModal';
import { SiteFooter } from './components/SiteFooter';
import { LoadedReceiptsSection } from './components/LoadedReceiptsSection';
import { HeroHeader } from './components/HeroHeader';
import { ResultsSection } from './components/ResultsSection';
import { PaymentsSection } from './components/PaymentsSection';
import { ItemsSection } from './components/ItemsSection';
import { SetupSection } from './components/SetupSection';

export function App() {
  const initialHash = typeof window !== 'undefined' ? decodeHashState(window.location.hash) : null;
  const initialStorage = typeof window !== 'undefined' ? loadStorageV2() : null;
  const initialSession =
    initialStorage?.sessions.find((s) => s.id === initialStorage.currentSessionId) ||
    initialStorage?.sessions[0] ||
    null;
  const initial =
    initialHash ?? initialSession?.state ?? (typeof window !== 'undefined' ? loadState() : null);

  const initialGroups: ReceiptGroup[] =
    (initial?.receiptGroups?.length ? initial.receiptGroups : null) ??
    ((initial?.items?.length
      ? [{ id: 'rg-default', title: 'Чек 1', sourceLabel: 'Import' }]
      : []) as ReceiptGroup[]);
  const initialItems: ReceiptItem[] = (initial?.items ?? []).map((it: ReceiptItem) => ({
    ...it,
    receiptId: it.receiptId ?? initialGroups[0]?.id,
  }));

  const initialLang: Lang = (() => {
    if (typeof window === 'undefined') return 'ru';
    try {
      const s = window.localStorage?.getItem('receiptsplit:lang');
      if (s === 'en' || s === 'ru') return s;
    } catch {
      /* ignore */
    }
    return navigator.language?.toLowerCase().startsWith('en') ? 'en' : 'ru';
  })();
  const [participants, setParticipants] = useState<Participant[]>(
    initial?.participants?.length
      ? initial.participants
      : [
          mkParticipant(initialLang === 'en' ? 'Participant 1' : 'Участник 1', 0),
          mkParticipant(initialLang === 'en' ? 'Participant 2' : 'Участник 2', 1),
        ],
  );
  const [items, setItems] = useState<ReceiptItem[]>(initialItems);
  const [payments, setPayments] = useState<Payment[]>(
    (initial?.payments ?? []).filter((p: Payment) => p.participantId),
  );
  const [receiptGroups, setReceiptGroups] = useState<ReceiptGroup[]>(initialGroups);
  const [activeReceiptId, setActiveReceiptId] = useState<string>('all');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupTitle, setEditingGroupTitle] = useState('');
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [, setTourTick] = useState(0);
  const [policyModal, setPolicyModal] = useState<'privacy' | 'cookies' | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [storageV2, setStorageV2State] = useState<StorageV2 | null>(initialStorage);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [newTemplateName, setNewTemplateName] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    try {
      const saved = window.localStorage?.getItem('receiptsplit:theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      /* ignore */
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = useMemo(() => makeT(lang), [lang]);
  const [newParticipant, setNewParticipant] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [ofdText, setOfdText] = useState('');
  const [qrText, setQrText] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [copyNotice, setCopyNotice] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const apiClient = useMemo(() => createReceiptApiClient(), []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage?.setItem('receiptsplit:theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t('appTitle');
    try {
      window.localStorage?.setItem('receiptsplit:lang', lang);
    } catch {
      /* ignore */
    }
  }, [lang, t]);

  useEffect(() => {
    const state = { participants, items, payments, payerId: '', receiptGroups };
    upsertCurrentSession(state);
  }, [participants, items, payments, receiptGroups]);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => setDeferredPrompt(null);
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (tourStep === null) return;
    const stepsSel = [
      '[aria-labelledby="setup-title"]',
      '#import-block',
      '[aria-labelledby="items-title"]',
      '[aria-labelledby="payment-title"]',
      '[aria-labelledby="result-title"]',
    ];
    const el = document.querySelector(stepsSel[tourStep] || '') as HTMLElement | null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const update = () => setTourTick((n) => n + 1);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const tmr = setTimeout(update, 350);
    return () => {
      clearTimeout(tmr);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [tourStep]);

  const totalCents = useMemo(() => sumCents(items.map((i) => i.totalCents)), [items]);
  const paymentsTotal = useMemo(
    () => sumCents(payments.filter((p) => p.participantId).map((p) => p.amountCents)),
    [payments],
  );
  const receipt = useMemo<Receipt>(
    () => ({
      id: 'receipt-current',
      title: lang === 'en' ? 'Current receipt' : 'Текущий чек',
      currency: 'RUB',
      meta: { source: 'manual' },
      items,
      payments: payments.filter((p) => p.participantId),
    }),
    [items, payments, lang],
  );
  const settlement = useMemo(() => {
    // Calculate per receipt group so payments are attributed to the right receipt.
    const groupIds = receiptGroups.map((g) => g.id);
    const itemGroupIds = Array.from(new Set(items.map((i) => i.receiptId || '__none__')));
    const payGroupIds = Array.from(new Set(payments.map((p) => p.receiptId || '__none__')));
    const allIds = Array.from(new Set([...groupIds, ...itemGroupIds, ...payGroupIds]));
    if (allIds.length <= 1) {
      return calculateSettlement(receipt, participants);
    }
    const aggConsumed = new Map<string, number>();
    const aggPaid = new Map<string, number>();
    for (const p of participants) {
      aggConsumed.set(p.id, 0);
      aggPaid.set(p.id, 0);
    }
    let total = 0;
    const warnings: string[] = [];
    const unassignedItemIds: string[] = [];
    for (const gid of allIds) {
      const gItems = items.filter((i) => (i.receiptId || '__none__') === gid);
      const gPayments = payments.filter(
        (p) => (p.receiptId || '__none__') === gid && p.participantId,
      );
      if (gItems.length === 0 && gPayments.length === 0) continue;
      const gReceipt: Receipt = {
        id: gid,
        title:
          receiptGroups.find((g) => g.id === gid)?.title || (lang === 'en' ? 'Receipt' : 'Чек'),
        currency: 'RUB',
        meta: { source: 'manual' },
        items: gItems,
        payments: gPayments,
      };
      const res = calculateSettlement(gReceipt, participants);
      total += res.totalCents;
      const label = receiptGroups.find((g) => g.id === gid)?.title;
      for (const w of res.warnings) warnings.push(label ? `[${label}] ${w}` : w);
      for (const id of res.unassignedItemIds) unassignedItemIds.push(id);
      for (const b of res.balances) {
        aggConsumed.set(b.participantId, (aggConsumed.get(b.participantId) ?? 0) + b.consumedCents);
        aggPaid.set(b.participantId, (aggPaid.get(b.participantId) ?? 0) + b.paidCents);
      }
    }
    const balances = participants.map((p) => {
      const consumedCents = aggConsumed.get(p.id) ?? 0;
      const paidCents = aggPaid.get(p.id) ?? 0;
      return {
        participantId: p.id,
        consumedCents,
        paidCents,
        balanceCents: paidCents - consumedCents,
      };
    });
    // Recompute transfers from aggregated balances
    const debtors = balances
      .filter((b) => b.balanceCents < 0)
      .map((b) => ({ id: b.participantId, amount: -b.balanceCents }))
      .sort((a, b) => b.amount - a.amount);
    const creditors = balances
      .filter((b) => b.balanceCents > 0)
      .map((b) => ({ id: b.participantId, amount: b.balanceCents }))
      .sort((a, b) => b.amount - a.amount);
    const transfers = [];
    let i = 0,
      j = 0;
    while (i < debtors.length && j < creditors.length) {
      const amount = Math.min(debtors[i].amount, creditors[j].amount);
      if (amount > 0)
        transfers.push({
          fromParticipantId: debtors[i].id,
          toParticipantId: creditors[j].id,
          amountCents: amount,
        });
      debtors[i].amount -= amount;
      creditors[j].amount -= amount;
      if (debtors[i].amount === 0) i++;
      if (creditors[j].amount === 0) j++;
    }
    return { totalCents: total, balances, transfers, warnings, unassignedItemIds };
  }, [receipt, participants, items, payments, receiptGroups, lang]);

  function changeLang(next: Lang) {
    setLang(next);
    setParticipants((prev) =>
      prev.map((p) => {
        const m = p.name.match(/^(Участник|Participant)\s+(\d+)$/);
        if (!m) return p;
        return { ...p, name: `${next === 'en' ? 'Participant' : 'Участник'} ${m[2]}` };
      }),
    );
    setReceiptGroups((prev) =>
      prev.map((g) => {
        if (g.title === 'Ручной ввод' || g.title === 'Manual')
          return {
            ...g,
            title: next === 'en' ? 'Manual' : 'Ручной ввод',
            sourceLabel: next === 'en' ? 'Manual' : 'Ручной ввод',
          };
        return g;
      }),
    );
  }

  function addParticipant() {
    const name = newParticipant.trim();
    if (!name) return;
    if (participants.some((p) => p.name.toLowerCase() === name.toLowerCase())) return;
    setParticipants((prev) => [...prev, mkParticipant(name, prev.length)]);
    setNewParticipant('');
  }
  function removeParticipant(id: string) {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    setItems((prev) =>
      prev.map((it) => ({ ...it, consumers: it.consumers.filter((c) => c !== id) })),
    );
    setPayments((prev) => prev.filter((p) => p.participantId !== id));
  }

  function ensureManualGroup(): string {
    const active = activeReceiptId !== 'all' ? activeReceiptId : null;
    if (active && receiptGroups.some((g) => g.id === active)) return active;
    const existing = receiptGroups.find(
      (g) => g.sourceLabel === 'Ручной ввод' || g.sourceLabel === 'Manual',
    );
    if (existing) return existing.id;
    const g: ReceiptGroup = {
      id: createId('rg'),
      title: lang === 'en' ? 'Manual' : 'Ручной ввод',
      sourceLabel: lang === 'en' ? 'Manual' : 'Ручной ввод',
    };
    setReceiptGroups((prev) => [...prev, g]);
    return g.id;
  }

  function addItem() {
    const name = itemName.trim();
    const priceCents = rublesToCents(itemPrice);
    const quantity = Math.max(0.001, Number(itemQty.replace(',', '.')) || 1);
    if (!name || priceCents <= 0) return;
    const totalCents = Math.round(priceCents * quantity);
    const receiptId = ensureManualGroup();
    setItems((prev) => [
      ...prev,
      {
        id: createId('item'),
        name,
        priceCents,
        quantity,
        totalCents,
        consumers: [],
        isShared: false,
        receiptId,
      },
    ]);
    setItemName('');
    setItemPrice('');
    setItemQty('1');
  }
  function removeItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }
  function updateItem(id: string, patch: Partial<ReceiptItem>) {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const next = { ...it, ...patch };
        if (patch.priceCents !== undefined || patch.quantity !== undefined) {
          next.totalCents = Math.round(next.priceCents * next.quantity);
        }
        return next;
      }),
    );
  }
  function toggleConsumer(itemId: string, participantId: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id !== itemId
          ? it
          : {
              ...it,
              isShared: false,
              consumers: it.consumers.includes(participantId)
                ? it.consumers.filter((c) => c !== participantId)
                : [...it.consumers, participantId],
            },
      ),
    );
  }
  function toggleShared(itemId: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.id !== itemId
          ? it
          : { ...it, isShared: !it.isShared, consumers: !it.isShared ? [] : it.consumers },
      ),
    );
  }

  function splitReceiptAll(receiptId: string) {
    setItems((prev) =>
      prev.map((it) =>
        it.receiptId === receiptId ? { ...it, isShared: true, consumers: [] } : it,
      ),
    );
  }

  function removeReceiptGroup(receiptId: string) {
    setItems((prev) => prev.filter((it) => it.receiptId !== receiptId));
    setPayments((prev) => prev.filter((p) => p.receiptId !== receiptId));
    setReceiptGroups((prev) => prev.filter((g) => g.id !== receiptId));
    if (activeReceiptId === receiptId) setActiveReceiptId('all');
  }

  function startEditGroupTitle(group: ReceiptGroup) {
    setEditingGroupId(group.id);
    setEditingGroupTitle(group.title);
  }
  function saveGroupTitle(groupId: string) {
    const title = editingGroupTitle.trim();
    if (title)
      setReceiptGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, title } : g)));
    setEditingGroupId(null);
  }

  function toggleGroupCollapse(id: string) {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleReceiptParticipant(receiptId: string, participantId: string) {
    setItems((prev) => {
      const rItems = prev.filter((it) => it.receiptId === receiptId);
      const allHave =
        rItems.length > 0 &&
        rItems.every((it) => !it.isShared && it.consumers.includes(participantId));
      return prev.map((it) => {
        if (it.receiptId !== receiptId) return it;
        if (allHave)
          return {
            ...it,
            isShared: false,
            consumers: it.consumers.filter((c) => c !== participantId),
          };
        return {
          ...it,
          isShared: false,
          consumers: it.consumers.includes(participantId)
            ? it.consumers
            : [...it.consumers, participantId],
        };
      });
    });
  }

  function getReceiptTotal(receiptId: string): number {
    return sumCents(items.filter((i) => i.receiptId === receiptId).map((i) => i.totalCents));
  }

  function setReceiptSinglePayer(receiptId: string, participantId: string) {
    const amount = getReceiptTotal(receiptId);
    setPayments((prev) => {
      const next = prev.filter((p) => p.receiptId !== receiptId);
      if (participantId && amount > 0)
        next.push({ id: createId('pay'), participantId, amountCents: amount, receiptId });
      return next;
    });
  }

  function upsertReceiptPayment(receiptId: string, participantId: string, amountCents: number) {
    setPayments((prev) => {
      const next = prev.filter(
        (p) =>
          !(p.receiptId === receiptId && (p.participantId === participantId || !p.participantId)),
      );
      if (amountCents > 0)
        next.push({ id: createId('pay'), participantId, amountCents, receiptId });
      return next;
    });
  }

  function applyPreview(mode: 'append' | 'replace' = 'append') {
    if (!preview) return;
    const groupId = createId('rg');
    const group: ReceiptGroup = {
      id: groupId,
      title: preview.receipt.title || preview.sourceLabel,
      sourceLabel: preview.sourceLabel,
    };
    const incomingItems = preview.receipt.items.map((it) => ({
      ...it,
      id: createId('item'),
      receiptId: groupId,
    }));
    const incomingPayments = preview.receipt.payments
      .filter((p) => p.participantId)
      .map((p) => ({ ...p, id: createId('pay'), receiptId: groupId }));
    if (mode === 'replace') {
      setItems(incomingItems);
      setPayments(incomingPayments);
      setReceiptGroups([group]);
      setActiveReceiptId(groupId);
      setImportNotice(t('receiptReplaced', { n: incomingItems.length, src: preview.sourceLabel }));
    } else {
      setItems((prev) => [...prev, ...incomingItems]);
      setPayments((prev) => [...prev, ...incomingPayments]);
      setReceiptGroups((prev) => [...prev, group]);
      setActiveReceiptId('all');
      setImportNotice(
        t('receiptAdded', {
          n: incomingItems.length,
          src: preview.sourceLabel,
          total: receiptGroups.length + 1,
        }),
      );
    }
    setPreview(null);
  }

  async function handleImportHtml() {
    try {
      const raw = ofdText.trim();
      if (!raw) {
        setImportNotice(t('pasteOfd'));
        return;
      }
      if (isPlatformaOfdUrl(raw)) {
        const result = await resolveQrReceipt(raw, 'OFD link');
        setPreview({ receipt: result.receipt, sourceLabel: result.sourceLabel });
        setImportNotice(result.notice);
        return;
      }
      const ofdRu = parseOfdRuPageHtml(raw);
      if (ofdRu && ofdRu.items.length > 0) {
        setPreview({ receipt: ofdRu, sourceLabel: 'OFD.ru HTML' });
        return;
      }
      const receipt = parsePlatformaOfdHtml(raw);
      if (!receipt.items.length) {
        setImportNotice(
          lang === 'en'
            ? 'No items found in HTML. If this is an OFD.ru page, copy the full page HTML (Ctrl+U) or use a link with configured proxy.'
            : 'Позиции не найдены в HTML. Если это страница OFD.ru, скопируйте полный HTML страницы (Ctrl+U → сохранить/скопировать) или используйте ссылку с настроенным proxy.',
        );
        return;
      }
      setPreview({ receipt, sourceLabel: 'OFD HTML' });
    } catch (e) {
      setImportNotice(
        e instanceof Error
          ? e.message
          : lang === 'en'
            ? 'HTML import error'
            : 'Ошибка импорта HTML',
      );
    }
  }

  async function handleFiles(fileList: FileList | File[] | null) {
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    setImportNotice(
      files.some((f) => f.type.startsWith('image/'))
        ? lang === 'en'
          ? 'Recognizing image(s), this may take a while...'
          : 'Распознаю изображение(я), это может занять время...'
        : lang === 'en'
          ? 'Importing files...'
          : 'Импортирую файлы...',
    );
    const receipts: Receipt[] = [];
    const labels: string[] = [];
    const notices: string[] = [];
    for (const file of files) {
      const name = file.name.toLowerCase();
      try {
        if (name.endsWith('.csv') || file.type === 'text/csv') {
          const text = await file.text();
          receipts.push(parseCsv(text));
          labels.push(`CSV: ${file.name}`);
        } else if (name.endsWith('.html') || name.endsWith('.htm') || file.type === 'text/html') {
          const text = await file.text();
          setOfdText(text);
          const ofdRu = parseOfdRuPageHtml(text);
          if (ofdRu && ofdRu.items.length > 0) {
            receipts.push(ofdRu);
            labels.push(`OFD.ru HTML: ${file.name}`);
          } else {
            receipts.push(parsePlatformaOfdHtml(text));
            labels.push(`HTML: ${file.name}`);
          }
        } else if (name.endsWith('.pdf') || file.type === 'application/pdf') {
          const buf = await file.arrayBuffer();
          receipts.push(await parsePdf(buf));
          labels.push(`PDF: ${file.name}`);
        } else if (file.type.startsWith('image/')) {
          let qrData: string | null = null;
          try {
            qrData = await decodeQrImage(file);
          } catch {
            /* no QR */
          }
          if (qrData) {
            setQrText(qrData);
            const result = await resolveQrReceipt(qrData, `QR image: ${file.name}`);
            receipts.push(result.receipt);
            labels.push(result.sourceLabel);
            notices.push(result.notice);
          } else {
            const receipt = await parseReceiptImage(file);
            receipts.push(receipt);
            labels.push(`OCR: ${file.name}`);
          }
        } else {
          const text = await file.text();
          setOfdText(text);
          notices.push(
            lang === 'en'
              ? `File ${file.name} loaded as text.`
              : `Файл ${file.name} загружен как текст.`,
          );
        }
      } catch (e) {
        notices.push(
          `${file.name}: ${e instanceof Error ? e.message : lang === 'en' ? 'error' : 'ошибка'}`,
        );
      }
    }
    if (!receipts.length) {
      setImportNotice(
        notices.join(' ') ||
          (lang === 'en' ? 'Could not import files.' : 'Не удалось импортировать файлы.'),
      );
      return;
    }
    const merged: Receipt = {
      id: createId('receipt'),
      title:
        receipts.length === 1
          ? receipts[0].title
          : lang === 'en'
            ? `Import (${receipts.length} receipts)`
            : `Импорт (${receipts.length} чеков)`,
      currency: 'RUB',
      meta: receipts[0].meta,
      items: receipts.flatMap((r) => r.items),
      payments: receipts.flatMap((r) => r.payments),
    };
    setPreview({ receipt: merged, sourceLabel: labels.join(', ') });
    if (notices.length) setImportNotice(notices.join(' '));
  }

  async function resolveQrReceipt(
    raw: string,
    sourceLabel: string,
  ): Promise<{ receipt: Receipt; sourceLabel: string; notice: string }> {
    const trimmed = raw.trim();
    if (isPlatformaOfdUrl(trimmed)) {
      const hasApi = Boolean(import.meta.env.VITE_RECEIPT_API_URL);
      try {
        const receipt = await parseOfdLink(trimmed);
        if (receipt.items.length > 0)
          return {
            receipt,
            sourceLabel: `${sourceLabel} → OFD link`,
            notice: lang === 'en' ? 'Receipt received by OFD link.' : 'Чек получен по ссылке OFD.',
          };
        if (receipt.meta.fn || receipt.meta.fp || receipt.meta.fd) {
          if (hasApi) {
            try {
              const apiReceipt = await apiClient.getByQr(
                parseQrPayload(
                  `t=${receipt.meta.date ?? ''}&s=${(receipt.payments[0]?.amountCents ?? 0) / 100}&fn=${receipt.meta.fn ?? ''}&i=${receipt.meta.fd ?? ''}&fp=${receipt.meta.fp ?? ''}&n=1`,
                ),
              );
              return {
                receipt: apiReceipt,
                sourceLabel: `${sourceLabel} → API`,
                notice:
                  lang === 'en'
                    ? 'Receipt received via API from OFD link data.'
                    : 'Чек получен через API по данным из ссылки OFD.',
              };
            } catch {
              /* fall back */
            }
          }
          return {
            receipt,
            sourceLabel,
            notice:
              lang === 'en'
                ? 'OFD link recognized, but items unavailable without API/proxy or due to CORS. Try pasting receipt HTML or configure VITE_RECEIPT_API_URL.'
                : 'Ссылка OFD распознана, но позиции недоступны без API/proxy или CORS. Попробуйте вставить HTML чека или настроить VITE_RECEIPT_API_URL.',
          };
        }
      } catch (e) {
        if (hasApi) {
          try {
            const apiReceipt = await apiClient.getByUrl(trimmed);
            return {
              receipt: apiReceipt,
              sourceLabel: `${sourceLabel} → API`,
              notice: t('apiGotByLink'),
            };
          } catch {
            /* fall through */
          }
        }
        throw e;
      }
    }

    const payload = parseQrPayload(trimmed);
    const hasApi = Boolean(import.meta.env.VITE_RECEIPT_API_URL);
    if (hasApi) {
      try {
        const receipt = await apiClient.getByQr(payload);
        return { receipt, sourceLabel: `${sourceLabel} → API`, notice: t('apiGot') };
      } catch {
        /* fallback */
      }
    }
    const platformaUrl = buildPlatformaChequeUrl(payload);
    if (platformaUrl) {
      try {
        const res = await fetch(platformaUrl, { mode: 'cors' });
        if (res.ok) {
          const html = await res.text();
          const receipt = parsePlatformaOfdHtml(html);
          if (receipt.items.length > 0)
            return {
              receipt,
              sourceLabel: `${sourceLabel} → Platforma`,
              notice: t('platformaGot'),
            };
        }
      } catch {
        /* fallback */
      }
    }
    const receipt = receiptFromQrPayload(payload);
    return {
      receipt,
      sourceLabel,
      notice: hasApi ? t('apiFail') : t('noPositions'),
    };
  }

  async function handleQrPayloadImport() {
    try {
      if (!qrText.trim()) {
        setImportNotice(t('pasteQr'));
        return;
      }
      const result = await resolveQrReceipt(qrText, 'QR payload');
      setPreview({ receipt: result.receipt, sourceLabel: result.sourceLabel });
      setImportNotice(result.notice);
    } catch (e) {
      setImportNotice(e instanceof Error ? e.message : t('qrError'));
    }
  }

  async function handleQrApiResolve() {
    try {
      const payload = parseQrPayload(qrText);
      const receipt = await apiClient.getByQr(payload);
      setPreview({ receipt, sourceLabel: 'Receipt API' });
    } catch (e) {
      setImportNotice(e instanceof Error ? e.message : t('apiError'));
    }
  }

  function copySummary() {
    const text = settlementToText(participants, settlement, lang);
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopyNotice(t('copied')))
      .catch(() => setCopyNotice(t('copyFailed')));
    setTimeout(() => setCopyNotice(''), 1500);
  }
  function getShareUrl() {
    const state = { participants, items, payments, receiptGroups };
    return `${location.origin}${location.pathname}#state=${encodeHashState(state)}`;
  }
  function shareLink() {
    const url = getShareUrl();
    navigator.clipboard
      ?.writeText(url)
      .then(() => setCopyNotice(t('linkCopied')))
      .catch(() => setCopyNotice(t('copyFailed')));
    setTimeout(() => setCopyNotice(''), 1500);
  }
  function shareToSocial(network: 'vk' | 'tg' | 'wa' | 'max') {
    const text = settlementToText(participants, settlement, lang);
    const url = getShareUrl();
    const encodedText = encodeURIComponent(text);
    const encodedUrl = encodeURIComponent(url);
    const encodedBoth = encodeURIComponent(`${text}\n\n${url}`);
    const links: Record<string, string> = {
      vk: `https://vk.com/share.php?url=${encodedUrl}&title=${encodeURIComponent('RECEIPT-SPLIT')}&comment=${encodedText}`,
      tg: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      wa: `https://wa.me/?text=${encodedBoth}`,
      max: `https://max.ru/share?text=${encodedBoth}`,
    };
    window.open(links[network], '_blank', 'noopener,noreferrer');
  }
  function downloadPdfReport() {
    openPrintReport({ participants, settlement, items, receiptGroups, paymentsTotal, lang, t });
  }
  function applySessionState(state: {
    participants: Participant[];
    items: ReceiptItem[];
    payments: Payment[];
    receiptGroups?: ReceiptGroup[];
  }) {
    setParticipants(
      state.participants?.length
        ? state.participants
        : [mkParticipant(t('name') + ' 1', 0), mkParticipant(t('name') + ' 2', 1)],
    );
    setItems(state.items || []);
    setPayments((state.payments || []).filter((p) => p.participantId));
    setReceiptGroups(state.receiptGroups || []);
    setActiveReceiptId('all');
    setPreview(null);
    setImportNotice('');
  }

  function handleSaveSession() {
    const name = newSessionName.trim() || `Session ${(storageV2?.sessions.length || 0) + 1}`;
    const state = { participants, items, payments, payerId: '', receiptGroups };
    const next = createSession(name, state);
    setStorageV2State(next);
    setNewSessionName('');
  }

  function handleLoadSession(sessionId: string) {
    const next = setCurrentSessionId(sessionId);
    setStorageV2State(next);
    const session = next.sessions.find((s) => s.id === sessionId);
    if (session) applySessionState(session.state);
  }

  function handleDeleteSession(sessionId: string) {
    const next = deleteSession(sessionId);
    setStorageV2State(next);
    const current = next.sessions.find((s) => s.id === next.currentSessionId) || next.sessions[0];
    if (current) applySessionState(current.state);
  }

  function handleRenameSession(sessionId: string) {
    const session = storageV2?.sessions.find((s) => s.id === sessionId);
    const name = window.prompt(t('sessionName'), session?.name || '');
    if (!name || !name.trim()) return;
    const next = renameSession(sessionId, name.trim());
    setStorageV2State(next);
  }

  async function handleInstallApp() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice?.catch(() => {});
    setDeferredPrompt(null);
  }

  function handleSaveTemplate() {
    const name = newTemplateName.trim() || `Template ${(storageV2?.templates.length || 0) + 1}`;
    const next = saveParticipantTemplate(name, participants);
    setStorageV2State(next);
    setNewTemplateName('');
  }

  function handleApplyTemplate(tpl: ParticipantTemplate) {
    const mapped = tpl.participants.map((p, i) => mkParticipant(p.name, p.colorIndex ?? i));
    setParticipants(mapped);
    // Remap consumers/payments? Simple: clear assignments that no longer exist.
    const valid = new Set(mapped.map((p) => p.id));
    setItems((prev) =>
      prev.map((it) => ({ ...it, consumers: it.consumers.filter((c) => valid.has(c)) })),
    );
    setPayments((prev) => prev.filter((p) => valid.has(p.participantId)));
  }

  function handleDeleteTemplate(templateId: string) {
    const next = deleteParticipantTemplate(templateId);
    setStorageV2State(next);
  }

  function resetAll() {
    if (!confirm(t('resetConfirm'))) return;
    setParticipants([mkParticipant(t('name') + ' 1', 0), mkParticipant(t('name') + ' 2', 1)]);
    setItems([]);
    setPayments([]);
    setReceiptGroups([]);
    setActiveReceiptId('all');
    setPreview(null);
    setImportNotice('');
    clearState();
    setStorageV2State(loadStorageV2());
    history.replaceState(null, '', location.pathname);
  }

  return (
    <I18nContext.Provider value={{ lang, t }}>
      <div className="page">
        <HeroHeader
          lang={lang}
          theme={theme}
          canInstall={!!deferredPrompt}
          onInstall={handleInstallApp}
          onChangeLang={changeLang}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          onTour={() => setTourStep(0)}
          onSessions={() => {
            setStorageV2State(loadStorageV2());
            setSessionModalOpen(true);
          }}
          onReset={resetAll}
        />

        <main className="grid">
          <SetupSection
            participants={participants}
            newParticipant={newParticipant}
            setNewParticipant={setNewParticipant}
            onAddParticipant={addParticipant}
            onRemoveParticipant={removeParticipant}
            importModalOpen={importModalOpen}
            setImportModalOpen={setImportModalOpen}
            fileRef={fileRef}
            onFiles={handleFiles}
            qrText={qrText}
            setQrText={setQrText}
            ofdText={ofdText}
            setOfdText={setOfdText}
            onQrPayloadImport={handleQrPayloadImport}
            onImportHtml={handleImportHtml}
            onQrApiResolve={handleQrApiResolve}
            importNotice={importNotice}
            preview={preview}
            onApplyPreview={applyPreview}
            setPreview={setPreview}
          />
          <ItemsSection
            receiptGroups={receiptGroups}
            items={items}
            participants={participants}
            activeReceiptId={activeReceiptId}
            setActiveReceiptId={setActiveReceiptId}
            collapsedGroups={collapsedGroups}
            editingGroupId={editingGroupId}
            editingGroupTitle={editingGroupTitle}
            setEditingGroupTitle={setEditingGroupTitle}
            setEditingGroupId={setEditingGroupId}
            onStartEditGroupTitle={startEditGroupTitle}
            onSaveGroupTitle={saveGroupTitle}
            onToggleGroupCollapse={toggleGroupCollapse}
            onSplitReceiptAll={splitReceiptAll}
            onRemoveReceiptGroup={removeReceiptGroup}
            onToggleReceiptParticipant={toggleReceiptParticipant}
            onAddItem={addItem}
            onRemoveItem={removeItem}
            onUpdateItem={updateItem}
            onToggleConsumer={toggleConsumer}
            onToggleShared={toggleShared}
            itemName={itemName}
            setItemName={setItemName}
            itemQty={itemQty}
            setItemQty={setItemQty}
            itemPrice={itemPrice}
            setItemPrice={setItemPrice}
          />
          <PaymentsSection
            receiptGroups={receiptGroups}
            payments={payments}
            participants={participants}
            totalCents={totalCents}
            paymentsTotal={paymentsTotal}
            getReceiptTotal={getReceiptTotal}
            onSetSinglePayer={setReceiptSinglePayer}
            onUpsertPayment={upsertReceiptPayment}
          />
          <ResultsSection
            settlement={settlement}
            participants={participants}
            receipt={receipt}
            items={items}
            totalCents={totalCents}
            paymentsTotal={paymentsTotal}
            lang={lang}
            copyNotice={copyNotice}
            onCopySummary={copySummary}
            onShareLink={shareLink}
            onDownloadPdf={downloadPdfReport}
            onShareSocial={shareToSocial}
          />
          <LoadedReceiptsSection receiptGroups={receiptGroups} items={items} />{' '}
          <LoadedReceiptsSection receiptGroups={receiptGroups} items={items} />
          <SiteFooter
            canInstall={!!deferredPrompt}
            onInstall={handleInstallApp}
            onPolicy={setPolicyModal}
          />
          <SessionsModal
            open={sessionModalOpen}
            onClose={() => setSessionModalOpen(false)}
            storageV2={storageV2}
            newSessionName={newSessionName}
            setNewSessionName={setNewSessionName}
            newTemplateName={newTemplateName}
            setNewTemplateName={setNewTemplateName}
            onSaveSession={handleSaveSession}
            onLoadSession={handleLoadSession}
            onRenameSession={handleRenameSession}
            onDeleteSession={handleDeleteSession}
            onSaveTemplate={handleSaveTemplate}
            onApplyTemplate={handleApplyTemplate}
            onDeleteTemplate={handleDeleteTemplate}
          />
          <PolicyModal policyModal={policyModal} onClose={() => setPolicyModal(null)} />
          <TourOverlay tourStep={tourStep} setTourStep={setTourStep} />
          <ScrollTopButton visible={showScrollTop} />
        </main>
      </div>
    </I18nContext.Provider>
  );
}
