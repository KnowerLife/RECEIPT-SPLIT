import { useMemo, useRef, useState } from 'react';
import type { Receipt, ReceiptGroup } from '../../domain/model/types';
import { createId } from '../../shared/lib/id';
import { parsePlatformaOfdHtml } from '../../adapters/receipt/ofd-html/parsePlatformaOfdHtml';
import { parsePdf } from '../../adapters/receipt/pdf/parsePdf';
import { parseReceiptImage } from '../../adapters/receipt/image/parseReceiptImage';
import { parseCsv } from '../../adapters/receipt/csv/parseCsv';
import {
  buildPlatformaChequeUrl,
  parseQrPayload,
  receiptFromQrPayload,
} from '../../adapters/receipt/qr/parseQrPayload';
import {
  isPlatformaOfdUrl,
  parseOfdLink,
  parseOfdRuPageHtml,
} from '../../adapters/receipt/ofd-link/parseOfdLink';
import { createReceiptApiClient } from '../../adapters/receipt/api/ReceiptApiClient';
import { decodeQrImage, type ImportPreview } from '../lib/helpers';

interface Deps {
  receiptGroups: ReceiptGroup[];
  setItems: (updater: any) => void;
  setPayments: (updater: any) => void;
  setReceiptGroups: (updater: any) => void;
  setActiveReceiptId: (id: string) => void;
  lang: 'ru' | 'en';
  t: (key: any, vars?: any) => string;
  pushHistory?: () => void;
}

export function useImportFlow({
  receiptGroups,
  setItems,
  setPayments,
  setReceiptGroups,
  setActiveReceiptId,
  lang,
  t,
  pushHistory,
}: Deps) {
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [ofdText, setOfdText] = useState('');
  const [qrText, setQrText] = useState('');
  const [importNotice, setImportNotice] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const apiClient = useMemo(() => createReceiptApiClient(), []);

  function applyPreview(mode: 'append' | 'replace' = 'append') {
    if (!preview) return;
    pushHistory?.();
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
      setItems((prev: any[]) => [...prev, ...incomingItems]);
      setPayments((prev: any[]) => [...prev, ...incomingPayments]);
      setReceiptGroups((prev: any[]) => [...prev, group]);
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
    return { receipt, sourceLabel, notice: hasApi ? t('apiFail') : t('noPositions') };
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

  function resetImport() {
    setPreview(null);
    setImportNotice('');
  }

  return {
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
    resetImport,
  };
}
