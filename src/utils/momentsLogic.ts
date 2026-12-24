export type MomentCaptureMode = 'video' | 'gif';
export type MomentMediaType = 'video' | 'gif';

export interface MomentCheckIn {
  id: string;
  secure_url: string;
  public_id: string;
  type: MomentMediaType;
  caption: string;
  uploadedBy: string;
  uploadedByUid: string;
  uploadedByAvatar?: string;
  timestamp: string; // ISO string
  dateKey: string; // YYYY-MM-DD (local date)
  duration?: number; // seconds for 3s clips
  likedBy: string[]; // array of user UIDs (or display labels) who reacted
  source?: 'cloudinary' | 'seed' | 'local';
}

export interface MomentDayGroup {
  dateKey: string;
  label: string; // "Today", "Yesterday", or "Oct 28, 2026"
  items: MomentCheckIn[];
}

export const MOMENT_VIDEO_DURATION_MS = 3000;
export const MOMENT_GIF_FRAME_COUNT = 4;
export const MOMENT_GIF_INTERVAL_MS = 400;
export const MOMENT_GIF_FRAME_DELAY_MS = 360;

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMomentDayLabel(dateKey: string, now: Date = new Date()): string {
  const todayKey = getLocalDateKey(now);
  if (dateKey === todayKey) return 'Today';

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (dateKey === getLocalDateKey(yesterday)) return 'Yesterday';

  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateKey;
  }
  const [y, m, d] = parts;
  const parsed = new Date(y, m - 1, d);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatCheckInBadge(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Check-In';
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${timeStr} Check-In`;
}

export function sortMomentsNewestFirst(items: readonly MomentCheckIn[]): MomentCheckIn[] {
  return [...items].sort((a, b) => {
    const tA = Date.parse(a.timestamp || '') || 0;
    const tB = Date.parse(b.timestamp || '') || 0;
    return tB - tA;
  });
}

export function groupMomentsByDay(
  items: readonly MomentCheckIn[],
  now: Date = new Date()
): MomentDayGroup[] {
  const sorted = sortMomentsNewestFirst(items);
  const map = new Map<string, MomentCheckIn[]>();

  for (const item of sorted) {
    const key = item.dateKey || getLocalDateKey(new Date(item.timestamp));
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      map.set(key, [item]);
    }
  }

  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([dateKey, groupItems]) => ({
      dateKey,
      label: formatMomentDayLabel(dateKey, now),
      items: groupItems,
    }));
}

/**
 * Returns true when both the current user and at least one distinct partner
 * have posted a check-in on today's dateKey.
 */
export function hasBothCheckedInToday(
  items: readonly MomentCheckIn[],
  currentUserUid: string,
  now: Date = new Date()
): boolean {
  const todayKey = getLocalDateKey(now);
  const todays = items.filter((m) => m.dateKey === todayKey);
  if (todays.length < 2) return false;

  const hasCurrentUser = todays.some((m) => m.uploadedByUid === currentUserUid);
  const hasPartner = todays.some((m) => m.uploadedByUid && m.uploadedByUid !== currentUserUid);
  return hasCurrentUser && hasPartner;
}

export function getTodayCheckInSummary(
  items: readonly MomentCheckIn[],
  currentUserUid: string,
  partnerName = 'Partner',
  now: Date = new Date()
): {
  bothCheckedIn: boolean;
  userCheckedIn: boolean;
  partnerCheckedIn: boolean;
  prompt: string;
} {
  const todayKey = getLocalDateKey(now);
  const todays = items.filter((m) => m.dateKey === todayKey);
  const userCheckedIn = todays.some((m) => m.uploadedByUid === currentUserUid);
  const partnerCheckedIn = todays.some((m) => m.uploadedByUid && m.uploadedByUid !== currentUserUid);
  const bothCheckedIn = userCheckedIn && partnerCheckedIn;

  let prompt = 'Send a 3-second hello';
  if (bothCheckedIn) {
    prompt = `You and ${partnerName} both shared a moment today`;
  } else if (partnerCheckedIn && !userCheckedIn) {
    prompt = `${partnerName} checked in — send yours back`;
  } else if (userCheckedIn && !partnerCheckedIn) {
    prompt = `Waiting for ${partnerName}'s check-in`;
  }

  return { bothCheckedIn, userCheckedIn, partnerCheckedIn, prompt };
}

export function toggleMomentLike(likedBy: readonly string[], userUid: string): string[] {
  if (!userUid) return [...likedBy];
  if (likedBy.includes(userUid)) {
    return likedBy.filter((uid) => uid !== userUid);
  }
  return [...likedBy, userUid];
}

export function getLatestPerPartner(items: readonly MomentCheckIn[]): MomentCheckIn[] {
  const seen = new Set<string>();
  const latest: MomentCheckIn[] = [];
  for (const item of sortMomentsNewestFirst(items)) {
    const key = item.uploadedByUid || item.uploadedBy;
    if (!seen.has(key)) {
      seen.add(key);
      latest.push(item);
    }
  }
  return latest;
}

export function pickSupportedRecorderMimeType(
  isTypeSupported?: (mime: string) => boolean
): string | undefined {
  if (typeof isTypeSupported !== 'function') return undefined;
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((mime) => {
    try {
      return isTypeSupported(mime);
    } catch {
      return false;
    }
  });
}

export function isSafeMomentUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/assets/')) return true;
  if (url.startsWith('blob:')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getRecorderFileExtension(mimeType?: string): string {
  const normalized = (mimeType || '').toLowerCase();
  if (normalized.includes('mp4')) return 'mp4';
  if (normalized.includes('quicktime') || normalized.includes('mov')) return 'mov';
  return 'webm';
}
