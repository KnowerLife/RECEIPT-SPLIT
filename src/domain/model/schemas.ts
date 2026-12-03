import { z } from 'zod';

const moneyCents = z
  .number()
  .finite()
  .transform((v) => Math.round(v));

export const participantSchema = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    colorIndex: z.number().int().finite().catch(0),
  })
  .passthrough();

export const receiptItemSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().catch(''),
    priceCents: moneyCents.catch(0),
    quantity: z.number().finite().positive().catch(1),
    totalCents: moneyCents.catch(0),
    vatRate: z.number().finite().nullable().optional(),
    consumers: z.array(z.string()).catch([]),
    isShared: z.boolean().catch(false),
    receiptId: z.string().optional(),
  })
  .passthrough();

export const paymentSchema = z
  .object({
    id: z.string().min(1),
    participantId: z.string().catch(''),
    amountCents: moneyCents.catch(0),
    receiptId: z.string().optional(),
  })
  .passthrough();

export const receiptGroupSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().catch(''),
    sourceLabel: z.string().catch(''),
  })
  .passthrough();

export const storedStateSchema = z
  .object({
    participants: z.array(participantSchema).catch([]),
    items: z.array(receiptItemSchema).catch([]),
    payments: z.array(paymentSchema).catch([]),
    payerId: z.string().catch(''),
    receiptGroups: z.array(receiptGroupSchema).catch([]),
  })
  .passthrough();

export type ParsedStoredState = z.infer<typeof storedStateSchema>;

export function parseStoredState(raw: unknown): ParsedStoredState | null {
  if (!raw || typeof raw !== 'object') return null;
  const result = storedStateSchema.safeParse(raw);
  return result.success ? result.data : null;
}

export const shareStateSchema = z
  .object({
    participants: z.array(participantSchema).catch([]),
    items: z.array(receiptItemSchema).catch([]),
    payments: z.array(paymentSchema).catch([]),
    receiptGroups: z.array(receiptGroupSchema).optional().catch([]),
  })
  .passthrough();

export function parseShareState(raw: unknown): ParsedStoredState | null {
  if (!raw || typeof raw !== 'object') return null;
  const result = shareStateSchema.safeParse(raw);
  if (!result.success) return null;
  return {
    participants: result.data.participants,
    items: result.data.items,
    payments: result.data.payments,
    payerId: '',
    receiptGroups: result.data.receiptGroups ?? [],
  };
}
