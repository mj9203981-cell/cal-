export type MediaCategory = 'All' | 'Selfies' | 'Trips' | 'Dates' | 'Special' | 'Notes';
export type UploadableCategory = Exclude<MediaCategory, 'All'>;
export type MediaType = 'image' | 'video' | 'note';

export const MEMORY_CATEGORIES: readonly MediaCategory[] = [
  'All',
  'Selfies',
  'Trips',
  'Dates',
  'Special',
  'Notes',
] as const;

export const UPLOADABLE_CATEGORIES: readonly UploadableCategory[] = [
  'Selfies',
  'Trips',
  'Dates',
  'Special',
  'Notes',
] as const;

export interface MediaItem {
  id: string;
  secure_url: string;
  public_id: string;
  type: MediaType;
  category: UploadableCategory;
  title?: string;
  caption: string;
  dateTag: string; // YYYY-MM-DD
  duration?: number; // seconds for videos
  aspectHint?: 'tall' | 'square' | 'compact';
  uploadedBy: string;
  uploadedByUid?: string;
  uploadedByAvatar?: string;
  createdAt: string; // ISO string
  source?: 'cloudinary' | 'seed' | 'local';
}

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB

export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isSafeMediaUrl(url: string): boolean {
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

export function filterMediaItems(
  items: readonly MediaItem[],
  category: MediaCategory,
  searchQuery = ''
): MediaItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    if (category !== 'All' && item.category !== category) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [item.title, item.caption, item.category, item.uploadedBy, item.dateTag]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function splitIntoMasonryColumns(items: readonly MediaItem[]): [MediaItem[], MediaItem[]] {
  const left: MediaItem[] = [];
  const right: MediaItem[] = [];
  let leftWeight = 0;
  let rightWeight = 0;

  for (const item of items) {
    const weight =
      item.type === 'note'
        ? 0.85
        : item.aspectHint === 'tall'
          ? 1.35
          : item.aspectHint === 'compact'
            ? 0.9
            : 1.05;

    if (leftWeight <= rightWeight) {
      left.push(item);
      leftWeight += weight;
    } else {
      right.push(item);
      rightWeight += weight;
    }
  }

  return [left, right];
}

export function formatVideoDuration(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const rounded = Math.floor(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatMediaDate(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const [y, m, d] = parts;
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateMediaFile(file: { type: string; size: number; name: string }): {
  valid: boolean;
  kind?: 'image' | 'video';
  error?: string;
} {
  const mime = (file.type || '').toLowerCase();
  const isImage = mime.startsWith('image/');
  const isVideo = mime.startsWith('video/');

  if (!isImage && !isVideo) {
    return {
      valid: false,
      error: `"${file.name}" is not a supported photo or video file.`,
    };
  }

  if (isImage && file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 15 MB photo limit.`,
    };
  }

  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 60 MB video limit.`,
    };
  }

  return { valid: true, kind: isVideo ? 'video' : 'image' };
}

export function buildDownloadFilename(item: Pick<MediaItem, 'title' | 'category' | 'dateTag' | 'secure_url' | 'type'>): string {
  const base = (item.title || item.category || 'memory')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'memory';
  const datePart = item.dateTag ? item.dateTag.slice(0, 10) : 'calcplus';

  const extMatch = item.secure_url.split('?')[0].match(/\.([a-zA-Z0-9]{2,5})$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : item.type === 'video' ? 'mp4' : 'jpg';
  return `calcplus-${base}-${datePart}.${ext}`;
}

export function getMediaCounts(items: readonly MediaItem[]): {
  total: number;
  mediaCount: number;
  noteCount: number;
  subtitle: string;
} {
  const noteCount = items.filter((i) => i.type === 'note').length;
  const mediaCount = items.length - noteCount;
  if (items.length === 0) {
    return {
      total: 0,
      mediaCount: 0,
      noteCount: 0,
      subtitle: 'No memories backed up yet',
    };
  }
  const photoWord = mediaCount === 1 ? 'photo or video' : 'photos & videos';
  const noteSuffix = noteCount > 0 ? ` · ${noteCount} ${noteCount === 1 ? 'note' : 'notes'}` : '';
  return {
    total: items.length,
    mediaCount,
    noteCount,
    subtitle: `${mediaCount} ${photoWord}${noteSuffix}`,
  };
}
