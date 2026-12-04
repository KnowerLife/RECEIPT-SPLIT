import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Participant,
  Payment,
  Receipt,
  ReceiptGroup,
  ReceiptItem,
} from '../../domain/model/types';
import { createId } from '../../shared/lib/id';
import { rublesToCents, sumCents } from '../../domain/money/cents';
import { calculateSettlement } from '../../domain/split/calculateSettlement';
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
} from '../../adapters/storage/localStorage';
import { settlementToText } from '../../adapters/export/exporters';
import { openPrintReport } from '../../adapters/export/printReport';
import { makeT, type Lang } from '../../shared/lib/i18n';
import { usePwaInstall } from './usePwaInstall';
import { useScrollTop } from './useScrollTop';
import { useTour } from './useTour';
import { useImportFlow } from './useImportFlow';
import {
  decodeHashState,
  decodeHashStateSync,
  encodeHashState,
  mkParticipant,
} from '../lib/helpers';

function cloneSnapshot<T>(s: T): T {
  if (typeof structuredClone === 'function') return structuredClone(s);
  return JSON.parse(JSON.stringify(s)) as T;
}

export function useReceiptApp() {
  const rawHash = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '';
  const initialHashSync =
    typeof window !== 'undefined' && rawHash.startsWith('state=')
      ? decodeHashStateSync(window.location.hash)
      : null;
  const initialStorage = typeof window !== 'undefined' ? loadStorageV2() : null;
  const initialSession =
    initialStorage?.sessions.find((s) => s.id === initialStorage.currentSessionId) ||
    initialStorage?.sessions[0] ||
    null;
  const initial =
    initialHashSync ??
    initialSession?.state ??
    (typeof window !== 'undefined' ? loadState() : null);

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
  const resolvedActiveReceiptId =
    activeReceiptId !== 'all' && !receiptGroups.some((g) => g.id === activeReceiptId)
      ? 'all'
      : activeReceiptId;
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupTitle, setEditingGroupTitle] = useState('');
  const { tourStep, setTourStep } = useTour();
  const [policyModal, setPolicyModal] = useState<'privacy' | 'cookies' | null>(null);
  const { deferredPrompt, installApp: handleInstallApp } = usePwaInstall();
  const [storageV2, setStorageV2State] = useState<StorageV2 | null>(initialStorage);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [newTemplateName, setNewTemplateName] = useState('');
  const showScrollTop = useScrollTop();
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
  const [copyNotice, setCopyNotice] = useState('');

  type Snapshot = {
    participants: Participant[];
    items: ReceiptItem[];
    payments: Payment[];
    receiptGroups: ReceiptGroup[];
  };
  const MAX_HISTORY = 100;
  const HISTORY_CONTINUOUS_MS = 800;
  const historyPastRef = useRef<Snapshot[]>([]);
  const historyFutureRef = useRef<Snapshot[]>([]);
  const lastHistoryPushAtRef = useRef(0);
  const snapshotRef = useRef<Snapshot>({ participants, items, payments, receiptGroups });
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  useEffect(() => {
    snapshotRef.current = { participants, items, payments, receiptGroups };
  });
  function currentSnapshot(): Snapshot {
    return { participants, items, payments, receiptGroups };
  }

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyPastRef.current.length > 0);
    setCanRedo(historyFutureRef.current.length > 0);
  }, []);
  function pushHistory(opts?: { continuous?: boolean }) {
    const now = Date.now();
    if (opts?.continuous && now - lastHistoryPushAtRef.current < HISTORY_CONTINUOUS_MS) {
      historyFutureRef.current = [];
      syncHistoryFlags();
      return;
    }
    historyPastRef.current.push(cloneSnapshot(currentSnapshot()));
    if (historyPastRef.current.length > MAX_HISTORY) historyPastRef.current.shift();
    historyFutureRef.current = [];
    lastHistoryPushAtRef.current = now;
    syncHistoryFlags();
  }
  const clearHistory = useCallback(() => {
    historyPastRef.current = [];
    historyFutureRef.current = [];
    syncHistoryFlags();
  }, [syncHistoryFlags]);
  const restoreSnapshot = useCallback(
    (s: Snapshot) => {
      setParticipants(s.participants);
      setItems(s.items);
      setPayments(s.payments);
      setReceiptGroups(s.receiptGroups);
    },
    [setParticipants, setItems, setPayments, setReceiptGroups],
  );

  const undo = useCallback(() => {
    const prev = historyPastRef.current.pop();
    if (!prev) return;
    historyFutureRef.current.push(cloneSnapshot(snapshotRef.current));
    restoreSnapshot(prev);
    syncHistoryFlags();
  }, [restoreSnapshot, syncHistoryFlags]);

  const redo = useCallback(() => {
    const next = historyFutureRef.current.pop();
    if (!next) return;
    historyPastRef.current.push(cloneSnapshot(snapshotRef.current));
    restoreSnapshot(next);
    syncHistoryFlags();
  }, [restoreSnapshot, syncHistoryFlags]);

  const {
    importModalOpen,
    setImportModalOpen,
    ofdText,
    setOfdText,
    qrText,
    setQrText,
    importNotice,
    setImportNotice,
    preview,
    setPreview,
    fileRef,
    applyPreview,
    handleImportHtml,
    handleFiles,
    handleQrPayloadImport,
    handleQrApiResolve,
  } = useImportFlow({
    receiptGroups,
    setItems,
    setPayments,
    setReceiptGroups,
    setActiveReceiptId,
    lang,
    t,
    pushHistory,
  });

  useEffect(() => {
    const raw = window.location.hash.replace(/^#/, '');
    if (!raw.startsWith('s=')) return;
    let cancelled = false;
    decodeHashState(window.location.hash).then((state) => {
      if (cancelled || !state) return;
      const groups: ReceiptGroup[] =
        (state.receiptGroups?.length ? state.receiptGroups : null) ??
        ((state.items?.length
          ? [{ id: 'rg-default', title: 'Чек 1', sourceLabel: 'Import' }]
          : []) as ReceiptGroup[]);
      const its: ReceiptItem[] = (state.items ?? []).map((it: ReceiptItem) => ({
        ...it,
        receiptId: it.receiptId ?? groups[0]?.id,
      }));
      clearHistory();
      if (state.participants?.length) setParticipants(state.participants);
      setItems(its);
      setPayments((state.payments ?? []).filter((p: Payment) => p.participantId));
      setReceiptGroups(groups);
      setActiveReceiptId('all');
    });
    return () => {
      cancelled = true;
    };
  }, [clearHistory]);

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
    pushHistory();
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
    pushHistory();
    setParticipants((prev) => [...prev, mkParticipant(name, prev.length)]);
    setNewParticipant('');
  }
  function removeParticipant(id: string) {
    pushHistory();
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    setItems((prev) =>
      prev.map((it) => ({ ...it, consumers: it.consumers.filter((c) => c !== id) })),
    );
    setPayments((prev) => prev.filter((p) => p.participantId !== id));
  }

  function ensureManualGroup(): string {
    const active = resolvedActiveReceiptId !== 'all' ? resolvedActiveReceiptId : null;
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
    const quantity = Math.max(1, Math.round(Number(itemQty.replace(',', '.')) || 1));
    if (!name || priceCents <= 0) return;
    pushHistory();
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
    pushHistory();
    setItems((prev) => prev.filter((i) => i.id !== id));
  }
  function updateItem(id: string, patch: Partial<ReceiptItem>) {
    pushHistory({ continuous: true });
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
    pushHistory();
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
    pushHistory();
    setItems((prev) =>
      prev.map((it) =>
        it.id !== itemId
          ? it
          : { ...it, isShared: !it.isShared, consumers: !it.isShared ? [] : it.consumers },
      ),
    );
  }

  function splitReceiptAll(receiptId: string) {
    pushHistory();
    setItems((prev) =>
      prev.map((it) =>
        it.receiptId === receiptId ? { ...it, isShared: true, consumers: [] } : it,
      ),
    );
  }

  function removeReceiptGroup(receiptId: string) {
    pushHistory();
    setItems((prev) => prev.filter((it) => it.receiptId !== receiptId));
    setPayments((prev) => prev.filter((p) => p.receiptId !== receiptId));
    setReceiptGroups((prev) => prev.filter((g) => g.id !== receiptId));
    if (resolvedActiveReceiptId === receiptId) setActiveReceiptId('all');
  }

  function startEditGroupTitle(group: ReceiptGroup) {
    setEditingGroupId(group.id);
    setEditingGroupTitle(group.title);
  }
  function saveGroupTitle(groupId: string) {
    const title = editingGroupTitle.trim();
    if (title) {
      pushHistory();
      setReceiptGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, title } : g)));
    }
    setEditingGroupId(null);
  }

  function toggleGroupCollapse(id: string) {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleReceiptParticipant(receiptId: string, participantId: string) {
    pushHistory();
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
    pushHistory();
    const amount = getReceiptTotal(receiptId);
    setPayments((prev) => {
      const next = prev.filter((p) => p.receiptId !== receiptId);
      if (participantId && amount > 0)
        next.push({ id: createId('pay'), participantId, amountCents: amount, receiptId });
      return next;
    });
  }

  function upsertReceiptPayment(receiptId: string, participantId: string, amountCents: number) {
    pushHistory({ continuous: true });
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

  function copySummary() {
    const text = settlementToText(participants, settlement, lang);
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopyNotice(t('copied')))
      .catch(() => setCopyNotice(t('copyFailed')));
    setTimeout(() => setCopyNotice(''), 1500);
  }
  async function getShareUrl() {
    const state = { participants, items, payments, receiptGroups };
    const hash = await encodeHashState(state);
    return `${location.origin}${location.pathname}#${hash}`;
  }
  async function shareLink() {
    try {
      const url = await getShareUrl();
      await navigator.clipboard?.writeText(url);
      setCopyNotice(t('linkCopied'));
    } catch {
      setCopyNotice(t('copyFailed'));
    }
    setTimeout(() => setCopyNotice(''), 1500);
  }
  async function shareToSocial(network: 'vk' | 'tg' | 'wa' | 'max') {
    // Open window synchronously to avoid mobile popup blockers after async work.
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const text = settlementToText(participants, settlement, lang);
      const url = await getShareUrl();
      const encodedText = encodeURIComponent(text);
      const encodedUrl = encodeURIComponent(url);
      const encodedBoth = encodeURIComponent(`${text}\n\n${url}`);
      if (network === 'max') {
        const payload = `${text}\n\n${url}`;
        // Inside MAX mini-app use native bridge share.
        const webApp = (window as any).WebApp;
        if (webApp?.shareMaxContent) {
          try {
            await webApp.shareMaxContent({ text: payload, link: url });
            if (win && !win.closed) win.close();
            return;
          } catch {
            // fall through to other strategies
          }
        }
        // Prefer native share sheet (includes MAX on mobile) — closest to "share window".
        if (navigator.share) {
          try {
            await navigator.share({ title: 'RECEIPT-SPLIT', text, url });
            if (win && !win.closed) win.close();
            return;
          } catch (err: any) {
            if (err?.name === 'AbortError') {
              if (win && !win.closed) win.close();
              return;
            }
            // fall through to clipboard + open MAX
          }
        }
        try {
          await navigator.clipboard?.writeText(payload);
          setCopyNotice(t('linkCopied'));
        } catch {
          setCopyNotice(t('copyFailed'));
        }
        setTimeout(() => setCopyNotice(''), 1500);
        const maxUrl = 'https://max.ru/';
        if (win && !win.closed) win.location.href = maxUrl;
        else window.location.assign(maxUrl);
        return;
      }
      const links: Record<string, string> = {
        vk: `https://vk.com/share.php?url=${encodedUrl}&title=${encodeURIComponent('RECEIPT-SPLIT')}&comment=${encodedText}`,
        tg: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
        wa: `https://wa.me/?text=${encodedBoth}`,
      };
      const target = links[network];
      if (win && !win.closed) win.location.href = target;
      else window.location.assign(target);
    } catch {
      if (win && !win.closed) win.close();
      setCopyNotice(t('copyFailed'));
      setTimeout(() => setCopyNotice(''), 1500);
    }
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
    clearHistory();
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

  function handleSaveTemplate() {
    const name = newTemplateName.trim() || `Template ${(storageV2?.templates.length || 0) + 1}`;
    const next = saveParticipantTemplate(name, participants);
    setStorageV2State(next);
    setNewTemplateName('');
  }

  function handleApplyTemplate(tpl: ParticipantTemplate) {
    pushHistory();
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
    clearHistory();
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

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable)
        return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return {
    lang,
    t,
    theme,
    setTheme,
    changeLang,
    participants,
    items,
    payments,
    receiptGroups,
    activeReceiptId: resolvedActiveReceiptId,
    setActiveReceiptId,
    collapsedGroups,
    importModalOpen,
    setImportModalOpen,
    editingGroupId,
    editingGroupTitle,
    setEditingGroupTitle,
    setEditingGroupId,
    tourStep,
    setTourStep,
    policyModal,
    setPolicyModal,
    deferredPrompt,
    storageV2,
    sessionModalOpen,
    setSessionModalOpen,
    newSessionName,
    setNewSessionName,
    newTemplateName,
    setNewTemplateName,
    showScrollTop,
    canUndo,
    canRedo,
    undo,
    redo,
    copyNotice,
    newParticipant,
    setNewParticipant,
    itemName,
    setItemName,
    itemPrice,
    setItemPrice,
    itemQty,
    setItemQty,
    ofdText,
    setOfdText,
    qrText,
    setQrText,
    importNotice,
    preview,
    setPreview,
    fileRef,
    totalCents,
    paymentsTotal,
    receipt,
    settlement,
    addParticipant,
    removeParticipant,
    addItem,
    removeItem,
    updateItem,
    toggleConsumer,
    toggleShared,
    splitReceiptAll,
    removeReceiptGroup,
    startEditGroupTitle,
    saveGroupTitle,
    toggleGroupCollapse,
    toggleReceiptParticipant,
    getReceiptTotal,
    setReceiptSinglePayer,
    upsertReceiptPayment,
    applyPreview,
    handleImportHtml,
    handleFiles,
    handleQrPayloadImport,
    handleQrApiResolve,
    copySummary,
    shareLink,
    shareToSocial,
    downloadPdfReport,
    handleSaveSession,
    handleLoadSession,
    handleDeleteSession,
    handleRenameSession,
    handleInstallApp,
    handleSaveTemplate,
    handleApplyTemplate,
    handleDeleteTemplate,
    resetAll,
    setStorageV2State,
    loadStorageV2,
  };
}
