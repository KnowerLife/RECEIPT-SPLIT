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

export function encodeHashState(state: unknown): string {
  return encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(state)))));
}

export function decodeHashState(hash: string): any | null {
  try {
    const raw = hash.replace(/^#/, '');
    if (!raw.startsWith('state=')) return null;
    return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(raw.slice(6))))));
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
