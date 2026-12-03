import type { MoneyCents } from '../model/types';

export function rublesToCents(value: string | number): MoneyCents {
  if (typeof value === 'number') {
    return Math.round(value * 100);
  }
  const normalized = value
    .trim()
    .replace(/\s/g, '')
    .replace(',', '.')
    .replace(/[^\d.-]/g, '');
  if (!normalized || normalized === '-' || normalized === '.') return 0;
  const negative = normalized.startsWith('-');
  const abs = negative ? normalized.slice(1) : normalized;
  const [whole = '0', frac = ''] = abs.split('.');
  const fracPadded = (frac + '00').slice(0, 3); // keep 3rd for rounding
  const base = Number(whole) * 100 + Number(fracPadded.slice(0, 2));
  const roundDigit = Number(fracPadded[2] ?? '0');
  const cents = base + (roundDigit >= 5 ? 1 : 0);
  return negative ? -cents : cents;
}

export function formatCents(cents: MoneyCents): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

export function formatRub(cents: MoneyCents): string {
  return `${formatCents(cents)} ₽`;
}

export function splitCents(total: MoneyCents, parts: number): MoneyCents[] {
  if (parts <= 0) return [];
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const base = Math.floor(abs / parts);
  let remainder = abs - base * parts;
  return Array.from({ length: parts }, () => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return sign * (base + extra);
  });
}

export function sumCents(values: MoneyCents[]): MoneyCents {
  return values.reduce((a, b) => a + b, 0);
}
