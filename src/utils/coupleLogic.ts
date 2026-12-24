export type SpecialDayCategory = 'Anniversary' | 'First Met' | 'Trip' | 'Birthday' | 'Other';

export interface SpecialDay {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: SpecialDayCategory;
  note: string;
  recurringAnnual: boolean;
  createdBy?: string;
  updatedAt?: string;
}

export interface SpecialDayStatus {
  label: string;
  days: number;
  isUpcoming: boolean;
  isToday: boolean;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

function toLocalMidnight(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

function todayLocalMidnight(reference?: Date): Date {
  const now = reference ?? new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function calculateDaysTogether(anniversaryDate: string, reference?: Date): number {
  const start = toLocalMidnight(anniversaryDate);
  if (!start) return 0;
  const today = todayLocalMidnight(reference);
  const diffDays = Math.floor((today.getTime() - start.getTime()) / 86_400_000);
  return Math.max(0, diffDays);
}

export function getSpecialDayStatus(
  isoDate: string,
  recurringAnnual: boolean,
  reference?: Date
): SpecialDayStatus {
  const target = toLocalMidnight(isoDate);
  if (!target) {
    return { label: 'Set date', days: 0, isUpcoming: false, isToday: false };
  }

  const today = todayLocalMidnight(reference);

  if (recurringAnnual) {
    let next = new Date(today.getFullYear(), target.getMonth(), target.getDate());
    // Handle Feb 29 on non-leap years gracefully
    if (target.getMonth() === 1 && target.getDate() === 29 && next.getMonth() !== 1) {
      next = new Date(today.getFullYear(), 1, 28);
    }
    if (next.getTime() < today.getTime()) {
      next = new Date(today.getFullYear() + 1, target.getMonth(), target.getDate());
      if (target.getMonth() === 1 && target.getDate() === 29 && next.getMonth() !== 1) {
        next = new Date(today.getFullYear() + 1, 1, 28);
      }
    }
    const diff = Math.round((next.getTime() - today.getTime()) / 86_400_000);
    if (diff === 0) {
      return { label: 'Today', days: 0, isUpcoming: true, isToday: true };
    }
    return {
      label: `In ${diff} ${diff === 1 ? 'day' : 'days'}`,
      days: diff,
      isUpcoming: true,
      isToday: false,
    };
  }

  const diff = Math.round((target.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) {
    return { label: 'Today', days: 0, isUpcoming: true, isToday: true };
  }
  if (diff > 0) {
    return {
      label: `In ${diff} ${diff === 1 ? 'day' : 'days'}`,
      days: diff,
      isUpcoming: true,
      isToday: false,
    };
  }
  const ago = Math.abs(diff);
  return {
    label: `${ago} ${ago === 1 ? 'day' : 'days'} ago`,
    days: ago,
    isUpcoming: false,
    isToday: false,
  };
}

export function formatReadableDate(isoDate: string): string {
  const dt = toLocalMidnight(isoDate);
  if (!dt) return isoDate;
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validatePassword(password: string): string | null {
  if (password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

export function validateDisplayName(name: string): string | null {
  if (!name.trim()) {
    return 'Please enter your name.';
  }
  return null;
}
