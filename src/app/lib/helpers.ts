import jsQR from 'jsqr';
import type { Participant, Receipt } from '../../domain/model/types';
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

export async function encodeHashState(state: unknown): Promise<string> {
  const json = JSON.stringify(state);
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
    return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(raw.slice(6))))));
  } catch {
    return null;
  }
}

export async function decodeHashState(hash: string): Promise<any | null> {
  try {
    const raw = hash.replace(/^#/, '');
    if (raw.startsWith('s=')) {
      const json = await decompressString(raw.slice(2));
      return JSON.parse(json);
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
