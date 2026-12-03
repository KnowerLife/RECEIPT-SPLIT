import type { Participant, ReceiptItem, Payment, ReceiptGroup } from '../../domain/model/types';

const KEY = 'receiptsplit:v1';
const KEY_V2 = 'receiptsplit:v2';

export interface StoredState {
  participants: Participant[];
  items: ReceiptItem[];
  payments: Payment[];
  payerId: string;
  receiptGroups?: ReceiptGroup[];
}

export interface SavedSession {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  state: StoredState;
}

export interface ParticipantTemplate {
  id: string;
  name: string;
  participants: Array<{ name: string; colorIndex: number }>;
  createdAt: string;
}

export interface StorageV2 {
  version: 2;
  currentSessionId: string;
  sessions: SavedSession[];
  templates: ParticipantTemplate[];
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

function defaultSession(state: StoredState): SavedSession {
  const now = new Date().toISOString();
  return { id: uid('sess'), name: 'Session 1', createdAt: now, updatedAt: now, state };
}

function normalizeState(raw: any): StoredState | null {
  if (!raw || typeof raw !== 'object') return null;
  return {
    participants: Array.isArray(raw.participants) ? raw.participants : [],
    items: Array.isArray(raw.items) ? raw.items : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    payerId: typeof raw.payerId === 'string' ? raw.payerId : '',
    receiptGroups: Array.isArray(raw.receiptGroups) ? raw.receiptGroups : [],
  };
}

export function loadStorageV2(): StorageV2 {
  try {
    const rawV2 = localStorage.getItem(KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as StorageV2;
      if (parsed?.version === 2 && Array.isArray(parsed.sessions)) {
        return {
          version: 2,
          currentSessionId: parsed.currentSessionId || parsed.sessions[0]?.id || '',
          sessions: parsed.sessions.map((s) => ({
            ...s,
            state: normalizeState(s.state) || {
              participants: [],
              items: [],
              payments: [],
              payerId: '',
              receiptGroups: [],
            },
          })),
          templates: Array.isArray(parsed.templates) ? parsed.templates : [],
        };
      }
    }
  } catch {
    /* ignore */
  }

  // migrate v1
  const v1 = loadState();
  const session = defaultSession(
    v1 || { participants: [], items: [], payments: [], payerId: '', receiptGroups: [] },
  );
  const storage: StorageV2 = {
    version: 2,
    currentSessionId: session.id,
    sessions: [session],
    templates: [],
  };
  saveStorageV2(storage);
  return storage;
}

export function saveStorageV2(storage: StorageV2): void {
  try {
    localStorage.setItem(KEY_V2, JSON.stringify(storage));
    // keep v1 compat for older code paths / simple reload
    const current =
      storage.sessions.find((s) => s.id === storage.currentSessionId) || storage.sessions[0];
    if (current) localStorage.setItem(KEY, JSON.stringify(current.state));
  } catch {
    /* ignore */
  }
}

export function loadState(): StoredState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveState(state: StoredState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function clearState(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(KEY_V2);
  } catch {
    /* ignore */
  }
}

export function upsertCurrentSession(state: StoredState, name?: string): StorageV2 {
  const storage = loadStorageV2();
  const idx = storage.sessions.findIndex((s) => s.id === storage.currentSessionId);
  const now = new Date().toISOString();
  if (idx >= 0) {
    storage.sessions[idx] = {
      ...storage.sessions[idx],
      state,
      updatedAt: now,
      name: name ?? storage.sessions[idx].name,
    };
  } else {
    const session = {
      id: uid('sess'),
      name: name || `Session ${storage.sessions.length + 1}`,
      createdAt: now,
      updatedAt: now,
      state,
    };
    storage.sessions.unshift(session);
    storage.currentSessionId = session.id;
  }
  saveStorageV2(storage);
  return storage;
}

export function createSession(name: string, state: StoredState): StorageV2 {
  const storage = loadStorageV2();
  const now = new Date().toISOString();
  const session: SavedSession = { id: uid('sess'), name, createdAt: now, updatedAt: now, state };
  storage.sessions.unshift(session);
  storage.currentSessionId = session.id;
  saveStorageV2(storage);
  return storage;
}

export function deleteSession(sessionId: string): StorageV2 {
  const storage = loadStorageV2();
  storage.sessions = storage.sessions.filter((s) => s.id !== sessionId);
  if (storage.sessions.length === 0) {
    const now = new Date().toISOString();
    const session: SavedSession = {
      id: uid('sess'),
      name: 'Session 1',
      createdAt: now,
      updatedAt: now,
      state: { participants: [], items: [], payments: [], payerId: '', receiptGroups: [] },
    };
    storage.sessions = [session];
  }
  if (!storage.sessions.some((s) => s.id === storage.currentSessionId)) {
    storage.currentSessionId = storage.sessions[0].id;
  }
  saveStorageV2(storage);
  return storage;
}

export function renameSession(sessionId: string, name: string): StorageV2 {
  const storage = loadStorageV2();
  storage.sessions = storage.sessions.map((s) =>
    s.id === sessionId ? { ...s, name, updatedAt: new Date().toISOString() } : s,
  );
  saveStorageV2(storage);
  return storage;
}

export function setCurrentSession(sessionId: string): StorageV2 {
  const storage = loadStorageV2();
  if (storage.sessions.some((s) => s.id === sessionId)) storage.currentSessionId = sessionId;
  saveStorageV2(storage);
  return storage;
}

export function saveParticipantTemplate(name: string, participants: Participant[]): StorageV2 {
  const storage = loadStorageV2();
  const tpl: ParticipantTemplate = {
    id: uid('tpl'),
    name,
    participants: participants.map((p) => ({ name: p.name, colorIndex: p.colorIndex })),
    createdAt: new Date().toISOString(),
  };
  storage.templates.unshift(tpl);
  saveStorageV2(storage);
  return storage;
}

export function deleteParticipantTemplate(templateId: string): StorageV2 {
  const storage = loadStorageV2();
  storage.templates = storage.templates.filter((t) => t.id !== templateId);
  saveStorageV2(storage);
  return storage;
}
