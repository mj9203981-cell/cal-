import type { StickerId } from './vaultStorage';

export type MessageDeliveryStatus = 'sending' | 'sent' | 'failed';

export interface ChatMessage {
  id: string;
  clientId?: string;
  senderUid: string;
  senderName: string;
  text?: string;
  stickerId?: StickerId;
  mediaUrl?: string;
  mediaPublicId?: string;
  mediaType?: 'image' | 'video';
  createdAt: string; // ISO string (serverTimestamp converted)
  clientCreatedAt?: number; // Date.now() fallback for zero-jump ordering
  seen?: boolean;
  deliveryStatus?: MessageDeliveryStatus;
  errorMessage?: string;
}

export interface MemberPresence {
  uid: string;
  displayName: string;
  online: boolean;
  typing: boolean;
  isTyping?: boolean;
  lastSeen: string; // ISO string
}

export const ONLINE_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes
export const TYPING_DEBOUNCE_MS = 2000; // 2 seconds
export const MAX_CHAT_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_CHAT_VIDEO_BYTES = 40 * 1024 * 1024;

export function getMessageSortTime(msg: Pick<ChatMessage, 'createdAt' | 'clientCreatedAt'>): number {
  if (typeof msg.clientCreatedAt === 'number' && Number.isFinite(msg.clientCreatedAt) && msg.clientCreatedAt > 0) {
    return msg.clientCreatedAt;
  }
  const parsed = Date.parse(msg.createdAt || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortMessagesChronologically(items: readonly ChatMessage[]): ChatMessage[] {
  return [...items].sort((a, b) => {
    const tA = getMessageSortTime(a);
    const tB = getMessageSortTime(b);
    if (tA !== tB) return tA - tB;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Merges live Firestore messages with local optimistic messages, dropping any
 * optimistic entry once Firestore confirms it via matching id or clientId.
 */
export function mergeMessagesWithOptimistic(
  serverMessages: readonly ChatMessage[],
  optimisticMessages: readonly ChatMessage[]
): ChatMessage[] {
  if (optimisticMessages.length === 0) {
    return sortMessagesChronologically(serverMessages);
  }
  const confirmedIds = new Set<string>();
  const confirmedClientIds = new Set<string>();
  for (const msg of serverMessages) {
    confirmedIds.add(msg.id);
    if (msg.clientId) confirmedClientIds.add(msg.clientId);
  }

  const remainingOptimistic = optimisticMessages.filter(
    (opt) => !confirmedIds.has(opt.id) && !(opt.clientId && confirmedClientIds.has(opt.clientId))
  );

  return sortMessagesChronologically([...serverMessages, ...remainingOptimistic]);
}

export function formatChatTime(isoTimestamp: string, fallbackMs?: number): string {
  const date = isoTimestamp ? new Date(isoTimestamp) : new Date(fallbackMs || 0);
  if (Number.isNaN(date.getTime())) {
    if (typeof fallbackMs === 'number' && fallbackMs > 0) {
      return new Date(fallbackMs).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
    return '';
  }
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatPresenceStatus(
  partner: MemberPresence | null | undefined,
  mode: 'firebase' | 'local',
  now: Date = new Date()
): { label: string; isOnline: boolean; isTyping: boolean } {
  if (mode === 'local' && !partner) {
    return { label: 'Local mode', isOnline: false, isTyping: false };
  }
  if (!partner) {
    return { label: 'Offline', isOnline: false, isTyping: false };
  }
  if (partner.isTyping ?? partner.typing) {
    return { label: 'typing...', isOnline: true, isTyping: true };
  }
  const lastMs = Date.parse(partner.lastSeen || '');
  if (partner.online && Number.isFinite(lastMs) && now.getTime() - lastMs <= ONLINE_THRESHOLD_MS) {
    return { label: 'Online', isOnline: true, isTyping: false };
  }
  if (!Number.isFinite(lastMs)) {
    return { label: 'Offline', isOnline: false, isTyping: false };
  }
  const lastDate = new Date(lastMs);
  const sameDay =
    lastDate.getFullYear() === now.getFullYear() &&
    lastDate.getMonth() === now.getMonth() &&
    lastDate.getDate() === now.getDate();

  if (sameDay) {
    return {
      label: `Last seen ${formatChatTime(partner.lastSeen)}`,
      isOnline: false,
      isTyping: false,
    };
  }
  return {
    label: `Last seen ${lastDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
    isOnline: false,
    isTyping: false,
  };
}

export function validateChatMediaFile(file: { type: string; size: number; name: string }): {
  valid: boolean;
  kind?: 'image' | 'video';
  error?: string;
} {
  const mime = (file.type || '').toLowerCase();
  const isImage = mime.startsWith('image/');
  const isVideo = mime.startsWith('video/');
  if (!isImage && !isVideo) {
    return { valid: false, error: `"${file.name}" must be a photo or video.` };
  }
  if (isImage && file.size > MAX_CHAT_IMAGE_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 15 MB photo limit.` };
  }
  if (isVideo && file.size > MAX_CHAT_VIDEO_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 40 MB video limit.` };
  }
  return { valid: true, kind: isVideo ? 'video' : 'image' };
}

export function isSafeChatMediaUrl(url?: string): boolean {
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
