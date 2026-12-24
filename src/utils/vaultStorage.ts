import { validatePin } from './calculatorEngine';

export const DEFAULT_PIN = '1402';
export const PIN_STORAGE_KEY = 'calc_plus_secret_pin';
export const AUTO_LOCK_STORAGE_KEY = 'calc_plus_auto_lock';
export const NOTES_STORAGE_KEY = 'calc_plus_vault_notes';

export type StickerId =
  | 'heart-glow'
  | 'two-hearts'
  | 'spark-heart'
  | 'pulse-heart'
  | 'bear-hug'
  | 'twin-smile'
  | 'cozy-pair'
  | 'warm-cheek'
  | 'mood-blush'
  | 'mood-happy'
  | 'mood-dream'
  | 'mood-calm'
  | 'moon-stars'
  | 'sleep-cloud'
  | 'lantern-night'
  | 'pillow-hug';

export type StickerCategory = 'Hearts' | 'Hugs' | 'Moods' | 'Goodnight';

export interface VaultMessage {
  id: string;
  sender: 'me' | 'partner';
  text?: string;
  stickerId?: StickerId;
  timestamp: string;
  seen?: boolean;
}

const DEFAULT_MESSAGES: VaultMessage[] = [
  {
    id: 'seed-1',
    sender: 'partner',
    text: 'Saved our Kyoto lantern notes here. Still my favorite evening.',
    timestamp: '2:14 PM',
  },
  {
    id: 'seed-2',
    sender: 'me',
    text: 'Same. Picked up strawberries for tonight.',
    timestamp: '2:16 PM',
    seen: true,
  },
];

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSecretPin(): string {
  const stored = safeGetItem(PIN_STORAGE_KEY);
  if (stored && validatePin(stored)) {
    return stored;
  }
  safeSetItem(PIN_STORAGE_KEY, DEFAULT_PIN);
  return DEFAULT_PIN;
}

export function saveSecretPin(pin: string): boolean {
  if (!validatePin(pin)) return false;
  safeSetItem(PIN_STORAGE_KEY, pin);
  return true;
}

export function loadAutoLockEnabled(): boolean {
  const stored = safeGetItem(AUTO_LOCK_STORAGE_KEY);
  if (stored === null) return true;
  return stored === 'true';
}

export function saveAutoLockEnabled(enabled: boolean): void {
  safeSetItem(AUTO_LOCK_STORAGE_KEY, String(enabled));
}

export function loadVaultMessages(): VaultMessage[] {
  const raw = safeGetItem(NOTES_STORAGE_KEY);
  if (!raw) return DEFAULT_MESSAGES;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fall back to starter messages if corrupted
  }
  return DEFAULT_MESSAGES;
}

export function saveVaultMessages(messages: VaultMessage[]): void {
  safeSetItem(NOTES_STORAGE_KEY, JSON.stringify(messages));
}

export function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export interface MilestoneItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  body: string;
  dateLabel: string;
  tag: 'Note' | 'Place' | 'Date';
}

export interface MomentItem {
  id: string;
  mood: 'Warm' | 'Missing you' | 'Happy' | 'Sleepy' | 'Calm';
  caption: string;
  timestamp: string;
}

export const MILESTONES_STORAGE_KEY = 'calc_plus_milestones';
export const MEMORIES_STORAGE_KEY = 'calc_plus_memories';
export const MOMENTS_STORAGE_KEY = 'calc_plus_moments';

const DEFAULT_MILESTONES: MilestoneItem[] = [
  {
    id: 'ms-1',
    title: 'First Met',
    date: '2025-10-21',
    note: 'Rainy coffee shop downtown',
  },
  {
    id: 'ms-2',
    title: 'Kyoto Lantern Walk',
    date: '2026-04-12',
    note: 'Evening walk along the river',
  },
];

const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    title: 'Corner Table Coffee',
    body: 'We stayed past closing laughing over two half-cold lattes while it poured outside.',
    dateLabel: 'Oct 21, 2025',
    tag: 'Place',
  },
  {
    id: 'mem-2',
    title: 'Strawberries & Film',
    body: 'Bring the warm blanket and pick up late-night strawberries on the way home.',
    dateLabel: 'Tonight',
    tag: 'Date',
  },
];

const DEFAULT_MOMENTS: MomentItem[] = [
  {
    id: 'mom-1',
    mood: 'Warm',
    caption: 'Thinking about our quiet morning coffee before work.',
    timestamp: 'Today · 9:12 AM',
  },
  {
    id: 'mom-2',
    mood: 'Happy',
    caption: 'Counted down to the weekend together.',
    timestamp: 'Yesterday · 8:40 PM',
  },
];

export function loadMilestones(): MilestoneItem[] {
  const raw = safeGetItem(MILESTONES_STORAGE_KEY);
  if (!raw) return DEFAULT_MILESTONES;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore corrupted data
  }
  return DEFAULT_MILESTONES;
}

export function saveMilestones(items: MilestoneItem[]): void {
  safeSetItem(MILESTONES_STORAGE_KEY, JSON.stringify(items));
}

export function loadMemories(): MemoryItem[] {
  const raw = safeGetItem(MEMORIES_STORAGE_KEY);
  if (!raw) return DEFAULT_MEMORIES;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore corrupted data
  }
  return DEFAULT_MEMORIES;
}

export function saveMemories(items: MemoryItem[]): void {
  safeSetItem(MEMORIES_STORAGE_KEY, JSON.stringify(items));
}

export function loadMoments(): MomentItem[] {
  const raw = safeGetItem(MOMENTS_STORAGE_KEY);
  if (!raw) return DEFAULT_MOMENTS;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore corrupted data
  }
  return DEFAULT_MOMENTS;
}

export function saveMoments(items: MomentItem[]): void {
  safeSetItem(MOMENTS_STORAGE_KEY, JSON.stringify(items));
}

export function calculateDaysSince(isoDate: string): number {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - parsed.getTime();
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

export function formatReadableDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

