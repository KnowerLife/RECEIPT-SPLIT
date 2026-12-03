import { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import type {
  Participant,
  Payment,
  Receipt,
  ReceiptGroup,
  ReceiptItem,
} from '../domain/model/types';
import { createId } from '../shared/lib/id';
import { formatRub, rublesToCents, sumCents } from '../domain/money/cents';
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
import {
  downloadBlob,
  exportReceiptJson,
  exportSettlementCsv,
  settlementToText,
} from '../adapters/export/exporters';
import { openPrintReport } from '../adapters/export/printReport';
import { createReceiptApiClient } from '../adapters/receipt/api/ReceiptApiClient';
import { I18nContext, makeT, type Lang } from '../shared/lib/i18n';

const TONE_COUNT = 8;
const toneClass = (i: number) => `tone-${i % TONE_COUNT}`;
const mkParticipant = (name: string, colorIndex: number): Participant => ({
  id: createId('p'),
  name: name.trim(),
  colorIndex,
});

interface ImportPreview {
  receipt: Receipt;
  sourceLabel: string;
}

function encodeHashState(state: unknown): string {
  return encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(state)))));
}
function decodeHashState(hash: string): any | null {
  try {
    const raw = hash.replace(/^#/, '');
    if (!raw.startsWith('state=')) return null;
    return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(raw.slice(6))))));
  } catch {
    return null;
  }
}

async function decodeQrImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas недоступен');
  ctx.drawImage(bitmap, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const code = jsQR(imageData.data, imageData.width, imageData.height);
  if (!code?.data) throw new Error('QR-код не найден на изображении');
  return code.data;
}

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
        <header className="hero">
          {deferredPrompt ? (
            <button
              type="button"
              className="hero-install"
              onClick={handleInstallApp}
              aria-label={t('installApp')}
              title={t('installApp')}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </button>
          ) : null}
          <div className="hero-main">
            <p className="eyebrow">{t('eyebrow')}</p>
            <div className="hero-brand">
              <img src="./icon.svg" alt="" width="52" height="52" className="hero-logo" />
              <h1>
                {t('h1a')}
                <br />
                {t('h1b')}
              </h1>
            </div>
            <p className="lead">{t('lead')}</p>
          </div>
          <div className="hero-actions">
            <button
              className="btn ghost sm"
              type="button"
              onClick={() => changeLang(lang === 'ru' ? 'en' : 'ru')}
              aria-label="Switch language"
            >
              {lang === 'ru' ? 'EN' : 'RU'}
            </button>
            <button
              className="btn ghost sm"
              type="button"
              onClick={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
              aria-label={lang === 'en' ? 'Toggle theme' : 'Переключить тему'}
            >
              {theme === 'dark' ? t('themeLight') : t('themeDark')}
            </button>
            <button className="btn ghost sm" type="button" onClick={() => setTourStep(0)}>
              {t('tour')}
            </button>

            <button
              className="btn ghost sm"
              type="button"
              onClick={() => {
                setStorageV2State(loadStorageV2());
                setSessionModalOpen(true);
              }}
            >
              {t('sessions')}
            </button>
            <button className="btn ghost sm" type="button" onClick={resetAll}>
              {t('reset')}
            </button>
          </div>
        </header>

        <main className="grid">
          <section className="section full" aria-labelledby="setup-title">
            <div className="setup-grid">
              <div>
                <h2 id="setup-title">{t('participants')}</h2>
                <p className="hint">{t('participantsHint')}</p>
                <div className="row" style={{ gap: 8 }}>
                  <input
                    type="text"
                    value={newParticipant}
                    onChange={(e) => setNewParticipant(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addParticipant()}
                    placeholder={t('name')}
                    aria-label={t('name')}
                    style={{ maxWidth: 220 }}
                  />
                  <button className="btn secondary sm" type="button" onClick={addParticipant}>
                    {t('add')}
                  </button>
                </div>
                <div className="chips" style={{ marginTop: 10 }}>
                  {participants.map((p) => (
                    <span key={p.id} className={`chip ${toneClass(p.colorIndex)}`}>
                      {p.name}
                      <button
                        type="button"
                        aria-label={`${t('remove')} ${p.name}`}
                        onClick={() => removeParticipant(p.id)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div id="import-block">
                <h2 id="import-title">{t('importReceipt')}</h2>
                <p className="hint">{t('importHint')}</p>
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn" type="button" onClick={() => setImportModalOpen(true)}>
                    {t('importBtn')}
                  </button>
                  {preview ? (
                    <button
                      className="btn secondary sm"
                      type="button"
                      onClick={() => setImportModalOpen(true)}
                    >
                      {t('openPreview')}
                    </button>
                  ) : null}
                </div>
                {importNotice ? (
                  <p className="small" role="status" style={{ marginTop: 8 }}>
                    {importNotice}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {importModalOpen ? (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="import-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setImportModalOpen(false);
              }}
            >
              <div className="modal">
                <div className="modal-head">
                  <div>
                    <h2 id="import-modal-title">{t('importModalTitle')}</h2>
                    <p className="small" style={{ margin: '4px 0 0' }}>
                      {t('importModalHint')}
                    </p>
                  </div>
                  <button
                    className="btn ghost sm icon modal-close"
                    type="button"
                    aria-label={t('close')}
                    onClick={() => setImportModalOpen(false)}
                  >
                    ×
                  </button>
                </div>

                <div className="format-grid">
                  <div className="format-card">
                    <strong>{t('formatPhoto')}</strong>
                    {t('formatPhotoDesc')}
                  </div>
                  <div className="format-card">
                    <strong>{t('formatQr')}</strong>
                    {t('formatQrDesc')}
                  </div>
                  <div className="format-card">
                    <strong>{t('formatPdf')}</strong>
                    {t('formatPdfDesc')}
                  </div>
                  <div className="format-card">
                    <strong>{t('formatLink')}</strong>
                    {t('formatLinkDesc')}
                  </div>
                  <div className="format-card">
                    <strong>{t('formatCsv')}</strong>
                    {t('formatCsvDesc')}
                  </div>
                  <div className="format-card">
                    <strong>{t('formatApi')}</strong>
                    {t('formatApiDesc')}
                  </div>
                </div>

                <div className="stack" style={{ gap: 10 }}>
                  <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                    <label className="file-btn btn secondary sm" htmlFor="file-import">
                      {t('chooseFiles')}
                      <input
                        id="file-import"
                        ref={fileRef}
                        type="file"
                        multiple
                        accept=".html,.htm,text/html,.csv,text/csv,.pdf,application/pdf,image/*"
                        onChange={(e) => {
                          void handleFiles(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <span className="small">{t('canSelectMultiple')}</span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <input
                      id="qr-text"
                      type="text"
                      value={qrText}
                      onChange={(e) => setQrText(e.target.value)}
                      placeholder={t('qrPlaceholder')}
                      aria-label={t('qrLabel')}
                    />
                    <button
                      className="btn secondary sm"
                      type="button"
                      onClick={() => {
                        void handleQrPayloadImport();
                      }}
                    >
                      {t('load')}
                    </button>
                  </div>
                  <details className="compact">
                    <summary>{t('pasteHtmlApi')}</summary>
                    <div className="stack" style={{ gap: 8, marginTop: 8 }}>
                      <textarea
                        id="ofd-text"
                        value={ofdText}
                        onChange={(e) => setOfdText(e.target.value)}
                        placeholder={t('pasteHtmlPlaceholder')}
                        aria-label="OFD HTML"
                      />
                      <div className="row" style={{ gap: 8 }}>
                        <button
                          className="btn secondary sm"
                          type="button"
                          onClick={() => {
                            void handleImportHtml();
                          }}
                        >
                          {t('previewHtml')}
                        </button>
                        <button
                          className="btn ghost sm"
                          type="button"
                          onClick={() => {
                            void handleQrApiResolve();
                          }}
                        >
                          {t('requestApi')}
                        </button>
                      </div>
                    </div>
                  </details>
                  {importNotice ? (
                    <p className="small" role="status" style={{ margin: 0 }}>
                      {importNotice}
                    </p>
                  ) : null}
                </div>

                {preview ? (
                  <div className="preview-box">
                    <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <strong
                          style={{
                            fontSize: 13,
                            textTransform: 'uppercase',
                            letterSpacing: '.06em',
                          }}
                        >
                          {t('preview')}: {preview.sourceLabel}
                        </strong>
                        <div className="small">
                          {preview.receipt.items.length} {t('posCount')} ·{' '}
                          {formatRub(
                            sumCents(preview.receipt.items.map((i) => i.totalCents)) ||
                              preview.receipt.payments[0]?.amountCents ||
                              0,
                          )}
                        </div>
                      </div>
                      <div className="row" style={{ gap: 8 }}>
                        <button
                          className="btn sm"
                          type="button"
                          onClick={() => {
                            applyPreview('append');
                            setImportModalOpen(false);
                          }}
                        >
                          {t('addToReceipt')}
                        </button>
                        <button
                          className="btn secondary sm"
                          type="button"
                          onClick={() => {
                            applyPreview('replace');
                            setImportModalOpen(false);
                          }}
                        >
                          {t('replaceAll')}
                        </button>
                        <button
                          className="btn ghost sm"
                          type="button"
                          onClick={() => setPreview(null)}
                        >
                          {t('cancel')}
                        </button>
                      </div>
                    </div>
                    <div className="preview-items">
                      {preview.receipt.items.slice(0, 12).map((it) => (
                        <div key={it.id} className="preview-item">
                          <span>{it.name}</span>
                          <strong>{formatRub(it.totalCents)}</strong>
                        </div>
                      ))}
                      {preview.receipt.items.length > 12 ? (
                        <div className="small">
                          {t('andMore')} {preview.receipt.items.length - 12}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <section className="section full" aria-labelledby="items-title">
            <h2 id="items-title">{t('positions')}</h2>
            <p className="hint">{t('positionsHint')}</p>
            <div
              className="row"
              style={{
                gap: 8,
                padding: '12px 0',
                borderBottom: '1px dashed var(--border)',
                marginBottom: 4,
              }}
            >
              <input
                type="text"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={t('itemName')}
                aria-label={t('itemName')}
                style={{ flex: '1 1 220px' }}
              />
              <input
                type="number"
                min="0"
                step="0.001"
                value={itemQty}
                onChange={(e) => setItemQty(e.target.value)}
                placeholder={t('qty')}
                aria-label={t('qty')}
                style={{ width: 100 }}
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                placeholder={t('priceRub')}
                aria-label={t('pricePerUnit')}
                style={{ width: 120 }}
              />
              <button className="btn secondary sm" type="button" onClick={addItem}>
                {t('addItem')}
              </button>
            </div>

            {receiptGroups.length > 0 && (
              <div
                className="receipt-filter"
                role="tablist"
                aria-label={lang === 'en' ? 'Receipts' : 'Чеки'}
              >
                <button
                  type="button"
                  className={`chip selectable ${activeReceiptId === 'all' ? 'selected muted' : 'muted'}`}
                  onClick={() => setActiveReceiptId('all')}
                >
                  {t('allReceipts')} ({items.length})
                </button>
                {receiptGroups.map((g) => {
                  const count = items.filter((i) => i.receiptId === g.id).length;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`chip selectable ${activeReceiptId === g.id ? 'selected muted' : 'muted'}`}
                      onClick={() => setActiveReceiptId(g.id)}
                    >
                      {g.title} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {items.length === 0 ? (
              <div
                style={{
                  marginTop: 16,
                  padding: 24,
                  border: '1px dashed var(--border)',
                  borderRadius: 4,
                  background: 'var(--surface-soft)',
                  textAlign: 'center',
                }}
              >
                <p style={{ margin: 0, fontWeight: 600 }}>{t('noItems')}</p>
                <p className="small" style={{ margin: '6px 0 0' }}>
                  {t('noItemsHint')}
                </p>
              </div>
            ) : (
              <div style={{ marginTop: 12, display: 'grid', gap: 12 }}>
                {(activeReceiptId === 'all'
                  ? receiptGroups
                  : receiptGroups.filter((g) => g.id === activeReceiptId)
                ).map((group) => {
                  const gItems = items.filter((it) => it.receiptId === group.id);
                  const gTotal = sumCents(gItems.map((i) => i.totalCents));
                  const allShared = gItems.length > 0 && gItems.every((it) => it.isShared);
                  const collapsed = !!collapsedGroups[group.id];
                  return (
                    <div key={group.id} className="receipt-group-block">
                      <div
                        className="receipt-row"
                        style={{
                          margin: 0,
                          borderBottom: collapsed ? 'none' : '1px dashed var(--border)',
                        }}
                      >
                        <div className="receipt-row-inner receipt-row-inner--grid">
                          <div className="receipt-row-top">
                            <div className="receipt-row-left">
                              <button
                                type="button"
                                className="btn ghost sm icon"
                                onClick={() => toggleGroupCollapse(group.id)}
                                aria-label={collapsed ? t('expandReceipt') : t('collapseReceipt')}
                                aria-expanded={!collapsed}
                              >
                                {collapsed ? '▸' : '▾'}
                              </button>
                              <div style={{ minWidth: 0 }}>
                                {editingGroupId === group.id ? (
                                  <input
                                    className="group-title-input"
                                    value={editingGroupTitle}
                                    onChange={(e) => setEditingGroupTitle(e.target.value)}
                                    onBlur={() => saveGroupTitle(group.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        saveGroupTitle(group.id);
                                      }
                                      if (e.key === 'Escape') setEditingGroupId(null);
                                    }}
                                    aria-label={t('receiptName')}
                                    autoFocus
                                  />
                                ) : (
                                  <div
                                    className="receipt-row-title"
                                    style={{ display: 'flex', gap: 6, alignItems: 'center' }}
                                  >
                                    <span>{group.title}</span>
                                    <button
                                      type="button"
                                      className="btn ghost sm icon"
                                      onClick={() => startEditGroupTitle(group)}
                                      aria-label={`${t('rename')} ${group.title}`}
                                      title={t('rename')}
                                    >
                                      ✎
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="receipt-row-summary">
                              <span className="receipt-row-meta">
                                <strong>{gItems.length}</strong> {t('posCount')}
                              </span>
                              <span className="receipt-row-total">{formatRub(gTotal)}</span>
                            </div>
                            <div className="receipt-row-actions">
                              <button
                                type="button"
                                className={`btn ${allShared ? '' : 'secondary'} sm`}
                                onClick={() => splitReceiptAll(group.id)}
                              >
                                {t('toAll')}
                              </button>
                              <button
                                type="button"
                                className="btn ghost sm"
                                onClick={() => removeReceiptGroup(group.id)}
                              >
                                {t('deleteReceipt')}
                              </button>
                            </div>
                          </div>
                          <div className="item-row-participants" style={{ paddingLeft: 0 }}>
                            <span className="label">{t('forReceipt')}</span>
                            {participants.map((p) => {
                              const allHave =
                                gItems.length > 0 &&
                                gItems.every((it) => !it.isShared && it.consumers.includes(p.id));
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  className={`item-chip ${allHave ? `${toneClass(p.colorIndex)} selected` : ''}`}
                                  onClick={() => toggleReceiptParticipant(group.id, p.id)}
                                  aria-pressed={allHave}
                                  title={
                                    allHave
                                      ? t('removeFromAll', { name: p.name })
                                      : t('assignToAll', { name: p.name })
                                  }
                                >
                                  {p.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {!collapsed && (
                        <div className="receipt-group-items">
                          <div className="item-row item-row-header" aria-hidden="true">
                            <div className="item-row-main">
                              <div className="small">{t('itemTitle')}</div>
                              <div className="small num">{t('qty')}</div>
                              <div className="small num">{t('price')}</div>
                              <div className="small num">{t('sum')}</div>
                              <div className="small center">{t('shared')}</div>
                              <div></div>
                            </div>
                          </div>
                          {gItems.map((item) => (
                            <div key={item.id} className="item-row">
                              <div className="item-row-main">
                                <div className="item-row-name name-cell">
                                  <textarea
                                    className="cell-input cell-name"
                                    rows={2}
                                    aria-label={`${t('itemTitle')} ${item.name}`}
                                    title={item.name}
                                    value={item.name}
                                    onChange={(e) => updateItem(item.id, { name: e.target.value })}
                                  />
                                </div>
                                <div className="item-row-qty">
                                  <input
                                    className="cell-num"
                                    type="number"
                                    min="0.001"
                                    step="0.001"
                                    value={item.quantity}
                                    onChange={(e) =>
                                      updateItem(item.id, {
                                        quantity: Math.max(0.001, Number(e.target.value) || 1),
                                      })
                                    }
                                    aria-label={`${t('qty')} ${item.name}`}
                                    title={t('qty')}
                                  />
                                </div>
                                <div className="item-row-price">
                                  <input
                                    className="cell-num"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={(item.priceCents / 100).toFixed(2)}
                                    onChange={(e) =>
                                      updateItem(item.id, {
                                        priceCents: rublesToCents(e.target.value),
                                      })
                                    }
                                    aria-label={`${t('price')} ${item.name}`}
                                    title={t('pricePerUnit')}
                                  />
                                </div>
                                <div className="item-row-total" title={t('sum')}>
                                  {formatRub(item.totalCents)}
                                </div>
                                <div className="item-row-shared center">
                                  <button
                                    type="button"
                                    className={`toggle-btn ${item.isShared ? 'shared on' : ''}`}
                                    onClick={() => toggleShared(item.id)}
                                    aria-pressed={item.isShared}
                                    aria-label={`${t('shared')}: ${item.name}`}
                                    title={t('sharedPos')}
                                  >
                                    {item.isShared ? '✓' : ''}
                                  </button>
                                </div>
                                <div className="item-row-actions">
                                  <button
                                    type="button"
                                    className="row-remove"
                                    aria-label={`${t('delete')} ${item.name}`}
                                    onClick={() => removeItem(item.id)}
                                  >
                                    ×
                                  </button>
                                </div>
                              </div>
                              <div className="item-row-participants">
                                <span className="label">{t('toWhom')}</span>
                                <button
                                  type="button"
                                  className={`item-chip ${item.isShared ? 'selected shared-selected' : ''}`}
                                  onClick={() => toggleShared(item.id)}
                                  aria-pressed={item.isShared}
                                >
                                  {t('shared')}
                                </button>
                                {participants.map((p) => {
                                  const on = !item.isShared && item.consumers.includes(p.id);
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      className={`item-chip ${on ? `${toneClass(p.colorIndex)} selected` : ''}`}
                                      onClick={() => toggleConsumer(item.id, p.id)}
                                      aria-pressed={on}
                                      disabled={item.isShared}
                                      title={p.name}
                                    >
                                      {p.name}
                                    </button>
                                  );
                                })}
                                {!item.isShared && item.consumers.length === 0 ? (
                                  <span className="warning" style={{ margin: 0, fontSize: 12 }}>
                                    {t('notAssigned')}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="section full" aria-labelledby="payment-title">
            <h2 id="payment-title">{t('payments')}</h2>
            <p className="hint">{t('paymentsHint')}</p>
            <div className="pay-grid">
              {receiptGroups.length === 0 ? (
                <p className="muted">{t('addReceiptFirst')}</p>
              ) : (
                receiptGroups.map((g) => {
                  const rTotal = getReceiptTotal(g.id);
                  const rPays = payments.filter((p) => p.receiptId === g.id && p.participantId);
                  const rPaid = sumCents(rPays.map((p) => p.amountCents));
                  const singlePayer =
                    rPays.length === 1 && rPays[0].amountCents === rTotal
                      ? rPays[0].participantId
                      : null;
                  const ok = rPaid === rTotal;
                  return (
                    <div key={g.id} className={`pay-card ${ok ? 'ok' : rPaid > 0 ? 'warn' : ''}`}>
                      <div className="pay-head">
                        <span className="pay-title">{g.title}</span>
                        <span className="pay-sum">
                          {formatRub(rPaid)} / {formatRub(rTotal)}
                        </span>
                      </div>
                      <div className="small" style={{ marginBottom: 8 }}>
                        {t('whoPaidWhole')}
                      </div>
                      <div className="chips" style={{ gap: 6 }}>
                        {participants.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className={`chip selectable ${toneClass(p.colorIndex)} ${singlePayer === p.id ? 'selected' : ''}`}
                            onClick={() =>
                              setReceiptSinglePayer(g.id, singlePayer === p.id ? '' : p.id)
                            }
                          >
                            {p.name}
                          </button>
                        ))}
                      </div>
                      <details className="compact" style={{ marginTop: 10 }}>
                        <summary>{t('splitPayment')}</summary>
                        <div className="stack" style={{ gap: 8, marginTop: 8 }}>
                          {participants.map((p) => {
                            const amt =
                              rPays.find((x) => x.participantId === p.id)?.amountCents ?? 0;
                            return (
                              <div
                                className="row"
                                key={p.id}
                                style={{ gap: 8, alignItems: 'center' }}
                              >
                                <span className="small" style={{ minWidth: 90 }}>
                                  {p.name}
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={(amt / 100).toFixed(2)}
                                  onChange={(e) =>
                                    upsertReceiptPayment(g.id, p.id, rublesToCents(e.target.value))
                                  }
                                  aria-label={`${t('payments')} ${p.name} — ${g.title}`}
                                  style={{ maxWidth: 130 }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </details>
                      {!ok ? (
                        <p className="warning" style={{ margin: '8px 0 0' }}>
                          {rPaid === 0 ? t('paymentNotSet') : t('paymentMismatch')}
                        </p>
                      ) : null}
                    </div>
                  );
                })
              )}
              {payments.some((p) => !p.receiptId) && (
                <div style={{ border: '1px dashed var(--border)', borderRadius: 4, padding: 10 }}>
                  <strong style={{ fontSize: 13 }}>{t('otherPayments')}</strong>
                  <p className="small">
                    {formatRub(
                      sumCents(payments.filter((p) => !p.receiptId).map((p) => p.amountCents)),
                    )}
                  </p>
                </div>
              )}
            </div>
            <p className="small" style={{ marginTop: 12 }}>
              {t('totalReceipts')} {formatRub(totalCents)} · {t('totalPayments')}{' '}
              {formatRub(paymentsTotal)}
            </p>
            {paymentsTotal !== totalCents ? <p className="warning">{t('totalsMismatch')}</p> : null}
          </section>

          <section className="section full" aria-labelledby="result-title">
            <h2 id="result-title">{t('result')}</h2>
            <p className="hint">{t('resultHint')}</p>
            <div className="total">
              <span className="label">{t('totalSum')}</span>
              <span className="total-amount">{formatRub(settlement.totalCents)}</span>
            </div>
            {settlement.warnings.map((w, i) => (
              <p className="warning" key={i}>
                {w}
              </p>
            ))}
            <div style={{ marginTop: 12 }}>
              {settlement.balances.map((b) => {
                const p = participants.find((x) => x.id === b.participantId);
                return (
                  <div className="balance-row" key={b.participantId}>
                    <div className="balance-name">{p?.name ?? b.participantId}</div>
                    <div className="balance-stats">
                      <div className="balance-stat">
                        <span className="label">{t('spent')}</span>
                        <span>{formatRub(b.consumedCents)}</span>
                      </div>
                      <div className="balance-stat">
                        <span className="label">{t('paid')}</span>
                        <span>{formatRub(b.paidCents)}</span>
                      </div>
                      <div className="balance-stat">
                        <span className="label">{t('balance')}</span>
                        <strong className={b.balanceCents >= 0 ? 'positive' : 'negative'}>
                          {b.balanceCents >= 0
                            ? `+${formatRub(b.balanceCents)}`
                            : formatRub(b.balanceCents)}
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <h3
              style={{
                margin: '20px 0 10px',
                fontSize: 12,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'var(--ink-muted)',
              }}
            >
              {t('whoTransfers')}
            </h3>
            {settlement.transfers.length ? (
              <div style={{ display: 'grid', gap: 8 }}>
                {settlement.transfers.map((tr, idx) => {
                  const fromP = participants.find((p) => p.id === tr.fromParticipantId);
                  const toP = participants.find((p) => p.id === tr.toParticipantId);
                  const from = fromP?.name ?? tr.fromParticipantId;
                  const to = toP?.name ?? tr.toParticipantId;
                  return (
                    <div className="transfer-row" key={idx}>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span
                          className={`chip ${fromP ? toneClass(fromP.colorIndex) : ''}`}
                          style={{ padding: '2px 8px', minHeight: 24, fontSize: 12 }}
                        >
                          {from}
                        </span>
                        <span className="small">→</span>
                        <span
                          className={`chip ${toP ? toneClass(toP.colorIndex) : ''}`}
                          style={{ padding: '2px 8px', minHeight: 24, fontSize: 12 }}
                        >
                          {to}
                        </span>
                      </span>
                      <strong>{formatRub(tr.amountCents)}</strong>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted">{t('noTransfers')}</p>
            )}

            <div className="share-bar">
              <div className="share-bar-title">{t('shareResult')}</div>
              <div className="share-bar-actions">
                <button type="button" className="btn secondary sm" onClick={copySummary}>
                  {t('copySummary')}
                </button>
                <button type="button" className="btn secondary sm" onClick={shareLink}>
                  {t('share')}
                </button>
                <button type="button" className="btn secondary sm" onClick={downloadPdfReport}>
                  {t('downloadPdf')}
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  onClick={() =>
                    downloadBlob(
                      'receipt-split.csv',
                      exportSettlementCsv(receipt, participants, settlement, lang),
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  CSV
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  onClick={() =>
                    downloadBlob(
                      'receipt-split.json',
                      exportReceiptJson(receipt, participants),
                      'application/json',
                    )
                  }
                >
                  JSON
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  onClick={() => shareToSocial('vk')}
                >
                  VK
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  onClick={() => shareToSocial('tg')}
                >
                  Telegram
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  onClick={() => shareToSocial('wa')}
                >
                  WhatsApp
                </button>
                <button
                  type="button"
                  className="btn secondary sm"
                  onClick={() => shareToSocial('max')}
                >
                  Max
                </button>
              </div>
              {copyNotice ? (
                <span className="small" role="status" style={{ width: '100%' }}>
                  {copyNotice}
                </span>
              ) : null}
            </div>
          </section>

          <section className="section full" aria-labelledby="stats-title">
            <h2 id="stats-title">{t('stats')}</h2>
            <p className="hint">{t('statsHint')}</p>

            {(() => {
              const assignedItems = items.filter((it) => it.isShared || it.consumers.length > 0);
              const avg =
                participants.length > 0 ? Math.round(totalCents / participants.length) : 0;
              const paidPct =
                totalCents > 0
                  ? Math.round((Math.min(paymentsTotal, totalCents) / totalCents) * 100)
                  : 0;
              const expensive = items.length
                ? [...items].sort((a, b) => b.totalCents - a.totalCents)[0]
                : null;
              const sharedSorted = [...items].sort((a, b) => {
                const ac = a.isShared ? participants.length : a.consumers.length;
                const bc = b.isShared ? participants.length : b.consumers.length;
                return bc - ac;
              });
              const mostShared =
                sharedSorted[0] &&
                (sharedSorted[0].isShared
                  ? participants.length
                  : sharedSorted[0].consumers.length) > 1
                  ? sharedSorted[0]
                  : null;

              return (
                <div className="stats-grid">
                  <div className="stats-card">
                    <h3 className="stats-card-title">{t('whoOrdered')}</h3>
                    <p className="small">
                      {assignedItems.length} {t('distributed')}
                    </p>
                    {participants.length === 0 || items.length === 0 ? (
                      <p className="muted" style={{ marginTop: 8 }}>
                        {t('addParticipantsItems')}
                      </p>
                    ) : (
                      <div className="stats-people">
                        {participants.map((p) => {
                          const myItems = items.filter(
                            (it) => it.isShared || it.consumers.includes(p.id),
                          );
                          return (
                            <div key={p.id} className="stats-person">
                              <div className="stats-person-name">
                                <span
                                  className={`chip ${toneClass(p.colorIndex)}`}
                                  style={{ padding: '2px 8px', minHeight: 24, fontSize: 12 }}
                                >
                                  {p.name}
                                </span>
                                <span className="small">
                                  {myItems.length} {t('posCount')}
                                </span>
                              </div>
                              {myItems.length ? (
                                <div className="small" style={{ marginTop: 4 }}>
                                  {myItems
                                    .slice(0, 4)
                                    .map((it) => it.name)
                                    .join(', ')}
                                  {myItems.length > 4 ? ` ${t('more')} ${myItems.length - 4}` : ''}
                                </div>
                              ) : (
                                <div className="small" style={{ marginTop: 4 }}>
                                  {t('noAssigned')}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="stats-metrics">
                    <div className="stats-metric">
                      <span className="label">{t('avgCheck')}</span>
                      <strong>{formatRub(avg)}</strong>
                    </div>
                    <div className="stats-metric">
                      <span className="label">{t('paidPct')}</span>
                      <strong>{paidPct}%</strong>
                    </div>
                    <div className="stats-metric">
                      <span className="label">{t('mostExpensive')}</span>
                      <strong title={expensive?.name}>
                        {expensive ? `${expensive.name} · ${formatRub(expensive.totalCents)}` : '—'}
                      </strong>
                    </div>
                    <div className="stats-metric">
                      <span className="label">{t('mostShared')}</span>
                      <strong title={mostShared?.name}>
                        {mostShared
                          ? `${mostShared.name} · ${mostShared.isShared ? participants.length : mostShared.consumers.length} {t('people')}`
                          : '—'}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>

          <section className="section full" aria-labelledby="receipts-title">
            <h2 id="receipts-title">{t('loadedReceipts')}</h2>
            <p className="hint">{t('loadedReceiptsHint')}</p>
            {receiptGroups.length === 0 ? (
              <p className="muted">{t('noLoadedReceipts')}</p>
            ) : (
              <div className="loaded-receipts-grid">
                {receiptGroups.map((g) => {
                  const gItems = items.filter((it) => it.receiptId === g.id);
                  const gTotal = sumCents(gItems.map((i) => i.totalCents));
                  return (
                    <article key={g.id} className="receipt-paper" aria-label={g.title}>
                      <div className="receipt-paper-inner">
                        <div className="receipt-paper-head">
                          <div className="receipt-paper-brand">RECEIPT-SPLIT</div>
                          <h3 className="receipt-paper-title">{g.title}</h3>
                          <div className="receipt-paper-meta">
                            {t('source')}: {g.sourceLabel}
                          </div>
                        </div>
                        <div className="receipt-paper-cut" />
                        <div className="receipt-paper-items">
                          {gItems.length === 0 ? (
                            <div className="receipt-paper-empty">{t('noItems')}</div>
                          ) : (
                            gItems.map((it, idx) => (
                              <div key={it.id} className="receipt-paper-item">
                                <div className="receipt-paper-item-top">
                                  <span className="receipt-paper-idx">{idx + 1}.</span>
                                  <span className="receipt-paper-name">{it.name}</span>
                                  <span className="receipt-paper-sum">
                                    {formatRub(it.totalCents)}
                                  </span>
                                </div>
                                <div className="receipt-paper-item-sub">
                                  {it.quantity} × {formatRub(it.priceCents)}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                        <div className="receipt-paper-cut" />
                        <div className="receipt-paper-total">
                          <span>{t('receiptTotal')}</span>
                          <strong>{formatRub(gTotal)}</strong>
                        </div>
                        <div className="receipt-paper-footer">* * * * *</div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <footer className="site-footer">
            <div className="site-footer-inner">
              <div className="site-footer-brand">
                © {new Date().getFullYear()} RECEIPT-SPLIT · {t('footerRights')}
              </div>
              <div className="site-footer-note">{t('footerNoStorage')}</div>
              <div className="site-footer-links">
                <a href="https://github.com/KnowerLife" target="_blank" rel="noopener noreferrer">
                  {t('footerDev')}
                </a>
                <a
                  href="https://github.com/KnowerLife/RECEIPT-SPLIT"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('footerRepo')}
                </a>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setPolicyModal('privacy')}
                >
                  {t('footerPrivacy')}
                </button>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setPolicyModal('cookies')}
                >
                  {t('footerCookies')}
                </button>
                {deferredPrompt ? (
                  <button
                    type="button"
                    className="footer-install"
                    onClick={handleInstallApp}
                    aria-label={t('installApp')}
                    title={t('installApp')}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </button>
                ) : null}
              </div>
            </div>
          </footer>

          {sessionModalOpen ? (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="sessions-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setSessionModalOpen(false);
              }}
            >
              <div className="modal" style={{ maxWidth: 760 }}>
                <div className="modal-head">
                  <h2 id="sessions-title">{t('sessionsTemplates')}</h2>
                  <button
                    className="btn ghost sm icon modal-close"
                    type="button"
                    aria-label={t('close')}
                    onClick={() => setSessionModalOpen(false)}
                  >
                    ×
                  </button>
                </div>

                <div style={{ display: 'grid', gap: 20 }}>
                  <section>
                    <h3
                      style={{
                        fontSize: 12,
                        letterSpacing: '.08em',
                        textTransform: 'uppercase',
                        margin: '0 0 8px',
                      }}
                    >
                      {t('savedSessions')}
                    </h3>
                    <div className="row" style={{ gap: 8, marginBottom: 10 }}>
                      <input
                        type="text"
                        value={newSessionName}
                        onChange={(e) => setNewSessionName(e.target.value)}
                        placeholder={t('sessionName')}
                        aria-label={t('sessionName')}
                        style={{ flex: 1 }}
                      />
                      <button
                        className="btn secondary sm"
                        type="button"
                        onClick={handleSaveSession}
                      >
                        {t('saveSession')}
                      </button>
                    </div>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {(storageV2?.sessions || []).length === 0 ? (
                        <p className="muted">{t('noSavedSessions')}</p>
                      ) : (
                        (storageV2?.sessions || []).map((s) => (
                          <div key={s.id} className="transfer-row" style={{ alignItems: 'center' }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                                {s.name}{' '}
                                {storageV2?.currentSessionId === s.id ? (
                                  <span className="small">({t('current')})</span>
                                ) : null}
                              </div>
                              <div className="small">{new Date(s.updatedAt).toLocaleString()}</div>
                            </div>
                            <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                              <button
                                className="btn ghost sm"
                                type="button"
                                onClick={() => handleLoadSession(s.id)}
                              >
                                {t('load')}
                              </button>
                              <button
                                className="btn ghost sm"
                                type="button"
                                onClick={() => handleRenameSession(s.id)}
                              >
                                {t('rename')}
                              </button>
                              <button
                                className="btn ghost sm"
                                type="button"
                                onClick={() => handleDeleteSession(s.id)}
                              >
                                {t('remove')}
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>

                  <section>
                    <h3
                      style={{
                        fontSize: 12,
                        letterSpacing: '.08em',
                        textTransform: 'uppercase',
                        margin: '0 0 8px',
                      }}
                    >
                      {t('participantTemplates')}
                    </h3>
                    <div className="row" style={{ gap: 8, marginBottom: 10 }}>
                      <input
                        type="text"
                        value={newTemplateName}
                        onChange={(e) => setNewTemplateName(e.target.value)}
                        placeholder={t('templateName')}
                        aria-label={t('templateName')}
                        style={{ flex: 1 }}
                      />
                      <button
                        className="btn secondary sm"
                        type="button"
                        onClick={handleSaveTemplate}
                      >
                        {t('saveParticipantsTemplate')}
                      </button>
                    </div>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {(storageV2?.templates || []).length === 0 ? (
                        <p className="muted">{t('noTemplates')}</p>
                      ) : (
                        (storageV2?.templates || []).map((tpl) => (
                          <div
                            key={tpl.id}
                            className="transfer-row"
                            style={{ alignItems: 'center' }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                                {tpl.name}
                              </div>
                              <div className="small">
                                {tpl.participants.map((p) => p.name).join(', ')}
                              </div>
                            </div>
                            <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                              <button
                                className="btn ghost sm"
                                type="button"
                                onClick={() => handleApplyTemplate(tpl)}
                              >
                                {t('applyTemplate')}
                              </button>
                              <button
                                className="btn ghost sm"
                                type="button"
                                onClick={() => handleDeleteTemplate(tpl.id)}
                              >
                                {t('remove')}
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          ) : null}

          {policyModal ? (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="policy-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) setPolicyModal(null);
              }}
            >
              <div className="modal" style={{ maxWidth: 760 }}>
                <div className="modal-head">
                  <h2 id="policy-title">
                    {policyModal === 'privacy' ? t('privacyTitle') : t('cookiesTitle')}
                  </h2>
                  <button
                    className="btn ghost sm icon modal-close"
                    type="button"
                    aria-label={t('close')}
                    onClick={() => setPolicyModal(null)}
                  >
                    ×
                  </button>
                </div>
                <div className="policy-text">
                  {policyModal === 'privacy' ? t('privacyText') : t('cookiesText')}
                </div>
              </div>
            </div>
          ) : null}
          {tourStep !== null &&
            (() => {
              const steps = [
                {
                  sel: '[aria-labelledby="setup-title"]',
                  title: t('tourStep1Title'),
                  text: t('tourStep1Text'),
                },
                { sel: '#import-block', title: t('tourStep2Title'), text: t('tourStep2Text') },
                {
                  sel: '[aria-labelledby="items-title"]',
                  title: t('tourStep3Title'),
                  text: t('tourStep3Text'),
                },
                {
                  sel: '[aria-labelledby="payment-title"]',
                  title: t('tourStep4Title'),
                  text: t('tourStep4Text'),
                },
                {
                  sel: '[aria-labelledby="result-title"]',
                  title: t('tourStep5Title'),
                  text: t('tourStep5Text'),
                },
              ];
              const step = steps[tourStep];
              const el = document.querySelector(step.sel) as HTMLElement | null;
              const r = el?.getBoundingClientRect();
              const pad = 8;
              const top = r ? Math.max(0, r.top - pad) : 80;
              const left = r ? Math.max(0, r.left - pad) : 20;
              const width = r
                ? Math.min(window.innerWidth - left - 8, r.width + pad * 2)
                : window.innerWidth - 40;
              const height = r ? r.height + pad * 2 : 120;
              const cardTop =
                top + height + 12 + 220 < window.innerHeight
                  ? top + height + 12
                  : Math.max(12, top - 220);
              return (
                <div
                  className="tour-overlay"
                  role="dialog"
                  aria-modal="true"
                  aria-label={step.title}
                >
                  <div className="tour-backdrop" onClick={() => setTourStep(null)} />
                  <div className="tour-highlight" style={{ top, left, width, height }} />
                  <div
                    className="tour-card"
                    style={{
                      top: cardTop,
                      left: Math.max(12, Math.min(left, window.innerWidth - 340)),
                    }}
                  >
                    <div className="tour-step">
                      {tourStep + 1} / {steps.length}
                    </div>
                    <div className="tour-title">{step.title}</div>
                    <div className="tour-text">{step.text}</div>
                    <div className="tour-actions">
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => setTourStep(null)}
                      >
                        {t('tourClose')}
                      </button>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn ghost sm"
                          onClick={() => setTourStep((s) => ((s ?? 0) > 0 ? (s ?? 0) - 1 : 0))}
                          disabled={tourStep === 0}
                        >
                          {t('tourBack')}
                        </button>
                        {tourStep < steps.length - 1 ? (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => setTourStep((s) => (s ?? 0) + 1)}
                          >
                            {t('tourNext')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => setTourStep(null)}
                          >
                            {t('tourDone')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

          <button
            type="button"
            className={`scroll-top${showScrollTop ? ' visible' : ''}`}
            aria-label={t('scrollToTop')}
            title={t('scrollToTop')}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        </main>
      </div>
    </I18nContext.Provider>
  );
}
