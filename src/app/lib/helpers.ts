import jsQR from 'jsqr';
import type { Participant, Receipt } from '../../domain/model/types';
import { parseShareState } from '../../domain/model/schemas';
import { createId } from '../../shared/lib/id';

export const TONE_COUNT = 8;
export const toneClass = (i: number) => `tone-${i % TONE_COUNT}`;

export const mkParticipant = (name: string, colorIndex: number): Participant => ({
  id: createId('p'),
  name: name.trim(),
  colorIndex,
});

export interface ImportPreview {
  receipt: Receipt;
  sourceLabel: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(s.length / 4) * 4, '=');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function compressString(text: string): Promise<string> {
  if (typeof CompressionStream === 'undefined') throw new Error('CompressionStream unavailable');
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = await new Response(stream).arrayBuffer();
  return toBase64Url(new Uint8Array(buf));
}

async function decompressString(encoded: string): Promise<string> {
  if (typeof DecompressionStream === 'undefined') throw new Error('Decompression unavailable');
  const bytes = fromBase64Url(encoded);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}

export function encodeHashStateLegacy(state: unknown): string {
  return encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(state)))));
}

function minifyState(state: any) {
  const participants = Array.isArray(state?.participants) ? state.participants : [];
  const groups = Array.isArray(state?.receiptGroups) ? state.receiptGroups : [];
  const items = Array.isArray(state?.items) ? state.items : [];
  const payments = Array.isArray(state?.payments) ? state.payments : [];

  const pIdx = new Map(participants.map((p: any, i: number) => [p.id, i]));
  const gIdx = new Map(groups.map((g: any, i: number) => [g.id, i]));

  return {
    v: 2,
    p: participants.map((p: any) => [p.name ?? '', p.colorIndex ?? 0]),
    r: groups.map((g: any) => [g.title ?? '', g.sourceLabel ?? '']),
    i: items.map((it: any) => [
      it.name ?? '',
      Number(it.quantity) || 1,
      Number(it.priceCents) || 0,
      it.isShared ? 1 : 0,
      it.isShared
        ? []
        : Array.isArray(it.consumers)
          ? it.consumers.map((c: string) => pIdx.get(c)).filter((x: any) => x !== undefined)
          : [],
      gIdx.get(it.receiptId) ?? 0,
    ]),
    y: payments
      .filter((pm: any) => pm && pm.participantId)
      .map((pm: any) => [
        pIdx.get(pm.participantId) ?? -1,
        Number(pm.amountCents) || 0,
        gIdx.get(pm.receiptId) ?? 0,
      ])
      .filter((pm: any) => pm[0] >= 0 && pm[1] > 0),
  };
}

function expandState(min: any) {
  if (!min || min.v !== 2) return min;
  const participants = (Array.isArray(min.p) ? min.p : []).map((p: any, i: number) => ({
    id: `sp${i}`,
    name: String(p?.[0] ?? ''),
    colorIndex: Number(p?.[1]) || 0,
  }));
  const receiptGroups = (Array.isArray(min.r) ? min.r : []).map((g: any, i: number) => ({
    id: `sr${i}`,
    title: String(g?.[0] ?? ''),
    sourceLabel: String(g?.[1] ?? ''),
  }));
  const items = (Array.isArray(min.i) ? min.i : []).map((it: any, i: number) => {
    const quantity = Number(it?.[1]) || 1;
    const priceCents = Number(it?.[2]) || 0;
    const isShared = !!it?.[3];
    const consumers = isShared
      ? []
      : (Array.isArray(it?.[4]) ? it[4] : [])
          .map((idx: number) => participants[idx]?.id)
          .filter(Boolean);
    const rgIdx = Number(it?.[5]) || 0;
    return {
      id: `si${i}`,
      receiptId: receiptGroups[rgIdx]?.id ?? receiptGroups[0]?.id,
      name: String(it?.[0] ?? ''),
      quantity,
      priceCents,
      totalCents: Math.round(quantity * priceCents),
      consumers,
      isShared,
    };
  });
  const payments = (Array.isArray(min.y) ? min.y : [])
    .map((pm: any, i: number) => {
      const pIdx = Number(pm?.[0]);
      return {
        id: `sy${i}`,
        participantId: participants[pIdx]?.id ?? '',
        amountCents: Number(pm?.[1]) || 0,
        receiptId: receiptGroups[Number(pm?.[2]) || 0]?.id,
      };
    })
    .filter((pm: any) => pm.participantId && pm.amountCents > 0);

  return { participants, items, payments, receiptGroups };
}

export async function encodeHashState(state: unknown): Promise<string> {
  const minified = minifyState(state);
  const json = JSON.stringify(minified);
  try {
    return 's=' + (await compressString(json));
  } catch {
    return 'state=' + encodeHashStateLegacy(state);
  }
}

export function decodeHashStateSync(hash: string): any | null {
  try {
    const raw = hash.replace(/^#/, '');
    if (!raw.startsWith('state=')) return null;
    const parsed = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(raw.slice(6))))));
    return parseShareState(parsed) ?? parsed;
  } catch {
    return null;
  }
}

export async function decodeHashState(hash: string): Promise<any | null> {
  try {
    const raw = hash.replace(/^#/, '');
    if (raw.startsWith('s=')) {
      const json = await decompressString(raw.slice(2));
      const parsed = JSON.parse(json);
      const expanded = parsed?.v === 2 ? expandState(parsed) : parsed;
      return parseShareState(expanded) ?? expanded;
    }
    if (raw.startsWith('state=')) return decodeHashStateSync(hash);
    return null;
  } catch {
    return null;
  }
}

export async function decodeQrImage(file: File): Promise<string> {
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
