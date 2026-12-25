import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ImagePlus,
  Loader2,
  RotateCcw,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import type { UserProfile } from '../services/vaultService';
import {
  ChatMessage,
  TYPING_DEBOUNCE_MS,
  formatChatTime,
  isSafeChatMediaUrl,
  mergeMessagesWithOptimistic,
  validateChatMediaFile,
} from '../utils/chatLogic';
import { uploadToCloudinary } from '../utils/cloudinaryUpload';
import type { StickerCategory, StickerId } from '../utils/vaultStorage';
import { STICKER_CATEGORIES, STICKER_LABELS, StickerArt } from './StickerArt';

interface ChatTabProps {
  user: UserProfile;
  partnerName: string;
  roomCode: string;
  messages: ChatMessage[];
  partnerTyping: boolean;
  onSendMessage: (
    payload: Omit<ChatMessage, 'id' | 'senderUid' | 'senderName' | 'createdAt'>
  ) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
  onMarkSeen?: (messageIds: string[]) => void;
  onSuspendAutoLock?: () => void;
  onTypingChange: (typing: boolean) => void;
  showStickers: boolean;
  onToggleStickers: (open: boolean) => void;
}

const STICKER_TABS: StickerCategory[] = ['Hearts', 'Hugs', 'Moods', 'Goodnight'];

function createClientId(): string {
  return `cli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ChatTab({
  user,
  partnerName,
  roomCode,
  messages,
  partnerTyping,
  onSendMessage,
  onDeleteMessage,
  onMarkSeen,
  onSuspendAutoLock,
  onTypingChange,
  showStickers,
  onToggleStickers,
}: ChatTabProps) {
  const [draft, setDraft] = useState('');
  const [activeCategory, setActiveCategory] = useState<StickerCategory>('Hugs');
  const [optimisticMessages, setOptimisticMessages] = useState<ChatMessage[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [chatError, setChatError] = useState('');
  const [previewMedia, setPreviewMedia] = useState<ChatMessage | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; isOptimistic: boolean } | null>(
    null
  );

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);
  const onTypingChangeRef = useRef(onTypingChange);
  onTypingChangeRef.current = onTypingChange;
  const markedSeenIdsRef = useRef<Set<string>>(new Set());

  // Merge live Firestore messages with local optimistic messages (zero duplicates, zero jumps)
  const displayMessages = useMemo(
    () => mergeMessagesWithOptimistic(messages, optimisticMessages),
    [messages, optimisticMessages]
  );

  // Auto-prune optimistic entries once Firestore confirms matching clientId or id
  useEffect(() => {
    if (optimisticMessages.length === 0) return;
    const confirmedClientIds = new Set<string>();
    const confirmedIds = new Set<string>();
    for (const msg of messages) {
      confirmedIds.add(msg.id);
      if (msg.clientId) confirmedClientIds.add(msg.clientId);
    }
    setOptimisticMessages((prev) => {
      const next = prev.filter(
        (opt) =>
          opt.deliveryStatus === 'failed' ||
          (!confirmedIds.has(opt.id) &&
            !(opt.clientId && confirmedClientIds.has(opt.clientId)))
      );
      return next.length === prev.length ? prev : next;
    });
  }, [messages, optimisticMessages.length]);

  // Auto-scroll smoothly whenever a new message arrives or typing indicator toggles
  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages.length, partnerTyping]);

  // Mark partner messages as seen when chat thread is open and visible
  useEffect(() => {
    if (!onMarkSeen) return;
    const markVisible = () => {
      if (document.hidden) return;
      const unseenIds = messages
        .filter(
          (m) =>
            m.senderUid !== user.uid &&
            !m.seen &&
            m.deliveryStatus !== 'sending' &&
            !markedSeenIdsRef.current.has(m.id)
        )
        .map((m) => m.id);
      if (unseenIds.length === 0) return;
      for (const id of unseenIds) markedSeenIdsRef.current.add(id);
      onMarkSeen(unseenIds);
    };
    markVisible();
    document.addEventListener('visibilitychange', markVisible);
    return () => document.removeEventListener('visibilitychange', markVisible);
  }, [messages, user.uid, onMarkSeen]);

  // Close chat overlays on Escape before global vault panic lock runs
  useEffect(() => {
    if (!previewMedia && !pendingDelete) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (pendingDelete) setPendingDelete(null);
      else if (previewMedia) setPreviewMedia(null);
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [previewMedia, pendingDelete]);

  // Clear typing status only on true unmount
  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
      if (isTypingRef.current) {
        onTypingChangeRef.current(false);
      }
    };
  }, []);

  const stopTypingImmediately = () => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(false);
    }
  };

  const signalTyping = (value: string) => {
    const hasText = value.trim().length > 0;
    if (hasText && !isTypingRef.current) {
      isTypingRef.current = true;
      onTypingChange(true);
    }
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    if (hasText) {
      typingTimerRef.current = window.setTimeout(() => {
        isTypingRef.current = false;
        typingTimerRef.current = null;
        onTypingChange(false);
      }, TYPING_DEBOUNCE_MS);
    } else if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingChange(false);
    }
  };

  const dispatchOptimistic = async (
    clientId: string,
    clientCreatedAt: number,
    payload: Omit<ChatMessage, 'id' | 'senderUid' | 'senderName' | 'createdAt'>
  ) => {
    const optimisticEntry: ChatMessage = {
      id: clientId,
      clientId,
      senderUid: user.uid,
      senderName: user.displayName || 'You',
      createdAt: new Date(clientCreatedAt).toISOString(),
      clientCreatedAt,
      seen: false,
      deliveryStatus: 'sending',
      ...(payload.text ? { text: payload.text } : {}),
      ...(payload.stickerId ? { stickerId: payload.stickerId } : {}),
      ...(payload.mediaUrl ? { mediaUrl: payload.mediaUrl } : {}),
      ...(payload.mediaPublicId ? { mediaPublicId: payload.mediaPublicId } : {}),
      ...(payload.mediaType ? { mediaType: payload.mediaType } : {}),
    };

    setOptimisticMessages((prev) => {
      const exists = prev.some((m) => m.clientId === clientId);
      if (exists) {
        return prev.map((m) => (m.clientId === clientId ? optimisticEntry : m));
      }
      return [...prev, optimisticEntry];
    });

    try {
      await onSendMessage({
        ...payload,
        clientId,
        clientCreatedAt,
        seen: false,
      });
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not send message. Tap to retry.';
      setOptimisticMessages((prev) =>
        prev.map((m) =>
          m.clientId === clientId
            ? { ...m, deliveryStatus: 'failed', errorMessage: message }
            : m
        )
      );
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    // Clear input & stop typing immediately for instant responsiveness
    setChatError('');
    setDraft('');
    stopTypingImmediately();

    const clientId = createClientId();
    const clientCreatedAt = Date.now();
    void dispatchOptimistic(clientId, clientCreatedAt, { text: trimmed });
  };

  const handleSendSticker = (stickerId: StickerId) => {
    setChatError('');
    stopTypingImmediately();

    const clientId = createClientId();
    const clientCreatedAt = Date.now();
    void dispatchOptimistic(clientId, clientCreatedAt, { stickerId });
  };

  const handleRetryMessage = (msg: ChatMessage) => {
    const clientId = msg.clientId || msg.id;
    const clientCreatedAt = msg.clientCreatedAt || Date.now();
    void dispatchOptimistic(clientId, clientCreatedAt, {
      ...(msg.text ? { text: msg.text } : {}),
      ...(msg.stickerId ? { stickerId: msg.stickerId } : {}),
      ...(msg.mediaUrl ? { mediaUrl: msg.mediaUrl } : {}),
      ...(msg.mediaPublicId ? { mediaPublicId: msg.mediaPublicId } : {}),
      ...(msg.mediaType ? { mediaType: msg.mediaType } : {}),
    });
  };

  const handleAttachFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const check = validateChatMediaFile(file);
    if (!check.valid || !check.kind) {
      setChatError(check.error || 'Unsupported file type.');
      return;
    }

    setChatError('');
    setIsUploadingMedia(true);
    setUploadProgress(0);

    try {
      const uploaded = await uploadToCloudinary(file, (pct) => setUploadProgress(pct));
      const clientId = createClientId();
      const clientCreatedAt = Date.now();
      void dispatchOptimistic(clientId, clientCreatedAt, {
        mediaUrl: uploaded.secure_url,
        mediaPublicId: uploaded.public_id,
        mediaType: uploaded.type,
      });
    } catch (err) {
      setChatError(
        (err as Error)?.message ||
          'Media upload failed. Check your connection and Cloudinary preset.'
      );
    } finally {
      setUploadProgress(null);
      setIsUploadingMedia(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setChatError('');
    if (pendingDelete.isOptimistic) {
      setOptimisticMessages((prev) =>
        prev.filter((m) => m.id !== pendingDelete.id && m.clientId !== pendingDelete.id)
      );
      setPendingDelete(null);
      return;
    }
    try {
      await onDeleteMessage(pendingDelete.id);
    } catch (err) {
      setChatError((err as Error)?.message || 'Could not delete message.');
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="chat-tab">
      {/* Scrollable message thread */}
      <div className="vault-scroll flex-1 overflow-y-auto px-4 py-4">
        <p className="mb-3 text-center text-xs text-[#D8C7D1]/70">
          Room <span className="font-mono">{roomCode}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          Real-time sync
        </p>

        {displayMessages.length === 0 ? (
          <div
            className="my-10 rounded-3xl border border-[#3D2C33] bg-[#1E1926] p-6 text-center"
            data-testid="chat-empty-state"
          >
            <p className="font-display text-xl font-semibold text-[#FFF1F2]">
              Say hello to {partnerName}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#D8C7D1]">
              Send a message, tap a sticker, or share a photo just between you two.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {displayMessages.map((msg) => {
              const isMe = msg.senderUid === user.uid;
              const timeLabel = formatChatTime(msg.createdAt, msg.clientCreatedAt);
              const safeMedia = isSafeChatMediaUrl(msg.mediaUrl);
              const isSendingMsg = msg.deliveryStatus === 'sending';
              const isFailedMsg = msg.deliveryStatus === 'failed';
              const isOptimisticOnly = Boolean(isFailedMsg || (msg.clientId && msg.id === msg.clientId));

              return (
                <article
                  key={msg.clientId || msg.id}
                  data-testid={`chat-message-${msg.id}`}
                  className={`group flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex max-w-[84%] items-end gap-1.5">
                    {isMe && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ id: msg.id, isOptimistic: isOptimisticOnly })
                        }
                        aria-label={`Delete message from ${timeLabel}`}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 opacity-0 transition-opacity hover:bg-[#282133] hover:text-[#F87171] focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {msg.stickerId ? (
                      <div
                        className={`flex h-28 w-28 items-center justify-center rounded-3xl border bg-[#1E1926]/90 transition-opacity ${
                          isFailedMsg
                            ? 'border-[#F87171]/60'
                            : 'border-[#3D2C33]/70'
                        } ${isSendingMsg ? 'opacity-75' : 'opacity-100'}`}
                        aria-label={`Sticker: ${STICKER_LABELS[msg.stickerId] || msg.stickerId}`}
                      >
                        <StickerArt id={msg.stickerId} className="h-20 w-20" />
                      </div>
                    ) : msg.mediaUrl && safeMedia ? (
                      <button
                        type="button"
                        onClick={() => setPreviewMedia(msg)}
                        aria-label="Open shared chat media"
                        className={`block cursor-pointer overflow-hidden rounded-[22px] border bg-[#1E1926] transition-opacity ${
                          isMe ? 'rounded-br-md' : 'rounded-bl-md'
                        } ${isFailedMsg ? 'border-[#F87171]/60' : 'border-[#3D2C33]'} ${
                          isSendingMsg ? 'opacity-75' : 'opacity-100'
                        }`}
                      >
                        {msg.mediaType === 'video' ? (
                          <video
                            src={msg.mediaUrl}
                            muted
                            playsInline
                            loop
                            autoPlay
                            className="max-h-60 w-52 object-cover"
                          />
                        ) : (
                          <img
                            src={msg.mediaUrl}
                            alt={`Shared by ${msg.senderName}`}
                            loading="lazy"
                            className="max-h-64 w-52 object-cover"
                          />
                        )}
                      </button>
                    ) : (
                      <div
                        className={`rounded-3xl px-4 py-2.5 text-[15px] leading-relaxed text-pretty transition-opacity ${
                          isMe
                            ? isFailedMsg
                              ? 'rounded-br-md border border-[#F87171]/55 bg-[#4F2039]/80 text-[#FFF1F2]'
                              : 'rounded-br-md bg-[#4F2039] text-[#FFF1F2]'
                            : 'rounded-bl-md bg-[#282133] text-[#FFF1F2]'
                        } ${isSendingMsg ? 'opacity-80' : 'opacity-100'}`}
                      >
                        {msg.text}
                      </div>
                    )}

                    {!isMe && (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ id: msg.id, isOptimistic: false })
                        }
                        aria-label={`Delete message from ${timeLabel}`}
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-zinc-500 opacity-0 transition-opacity hover:bg-[#282133] hover:text-[#F87171] focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Timestamp + Delivery Status */}
                  <div
                    className={`mt-1 flex flex-col gap-0.5 px-1 ${
                      isMe ? 'items-end' : 'items-start'
                    }`}
                  >
                    {isMe && isFailedMsg ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRetryMessage(msg)}
                          data-testid={`retry-message-${msg.id}`}
                          className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-medium text-[#F87171] hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Failed · Tap to retry</span>
                        </button>
                        {msg.errorMessage && (
                          <span className="max-w-[260px] break-words text-right font-mono text-[10px] leading-snug text-[#F87171]/85">
                            <AlertCircle className="mr-1 inline h-2.5 w-2.5 align-middle" />
                            {msg.errorMessage}
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#D8C7D1]/70 tabular-nums">
                        <span>{timeLabel}</span>
                        {isMe && (
                          <>
                            <span aria-hidden="true">·</span>
                            {isSendingMsg ? (
                              <span
                                className="inline-flex items-center gap-1 text-[#F7B3D1]/80"
                                data-testid={`status-sending-${msg.id}`}
                              >
                                <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                Sending...
                              </span>
                            ) : (
                              <span className="text-[#F472B6]">
                                {msg.seen ? 'Seen' : 'Sent'}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Animated 3-dot typing indicator bubble */}
        {partnerTyping && (
          <div
            className="mt-3 flex items-center gap-2 text-xs text-[#F7B3D1]"
            aria-live="polite"
            data-testid="partner-typing-bubble"
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-[#282133] px-3 py-2">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F472B6]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F472B6] [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#F472B6] [animation-delay:240ms]" />
            </span>
            <span>{partnerName} is typing...</span>
          </div>
        )}

        <div ref={listEndRef} />
      </div>

      {/* Inline upload progress or error banner */}
      {uploadProgress !== null && (
        <div
          className="shrink-0 border-t border-[#3D2C33]/80 bg-[#1E1926] px-4 py-2"
          data-testid="chat-upload-progress"
        >
          <div className="flex items-center justify-between text-[11px] text-[#F7B3D1]">
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="h-3 w-3 animate-spin text-[#F472B6]" />
              Sending photo to cloud…
            </span>
            <span className="font-mono tabular-nums">{uploadProgress}%</span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#141118]">
            <div
              className="h-full rounded-full bg-[#F472B6] transition-[width] duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {chatError && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-2 border-t border-[#F87171]/30 bg-[#F87171]/12 px-4 py-2 text-xs text-[#F87171]"
        >
          <span className="min-w-0 flex-1 break-words font-mono text-[11px]">{chatError}</span>
          <button
            type="button"
            onClick={() => setChatError('')}
            aria-label="Dismiss chat error"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-[#F87171]/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer + Slide-up Sticker Drawer */}
      <div className="shrink-0 border-t border-[#3D2C33]/80 bg-[#141118] px-3 pb-2.5 pt-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          onChange={(e) => void handleAttachFile(e)}
          className="sr-only"
          data-testid="chat-media-input"
          aria-label="Attach photo or video"
        />

        <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isUploadingMedia}
            onClick={() => {
              onSuspendAutoLock?.();
              fileInputRef.current?.click();
            }}
            aria-label="Attach photo or video"
            data-testid="chat-attach-button"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#1E1926] text-[#D8C7D1] transition-colors hover:bg-[#282133] hover:text-[#FFF1F2] disabled:opacity-50"
          >
            <ImagePlus className="h-[19px] w-[19px]" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              signalTyping(e.target.value);
            }}
            placeholder="Write something sweet..."
            aria-label="Write a private message"
            data-testid="chat-message-input"
            className="min-h-[44px] min-w-0 flex-1 rounded-full border border-[#3D2C33] bg-[#1E1926] px-4 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
          />

          <button
            type="button"
            onClick={() => onToggleStickers(!showStickers)}
            aria-label="Toggle sticker picker"
            aria-expanded={showStickers}
            data-testid="chat-stickers-toggle"
            className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
              showStickers
                ? 'bg-[#4F2039] text-[#F472B6]'
                : 'bg-[#1E1926] text-[#D8C7D1] hover:bg-[#282133] hover:text-[#FFF1F2]'
            }`}
          >
            <Smile className="h-5 w-5" />
          </button>

          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            data-testid="chat-send-button"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F472B6] text-[#3D0026] transition-transform duration-100 hover:bg-[#F7B3D1] active:scale-95 disabled:opacity-45"
          >
            <Send className="h-[18px] w-[18px]" />
          </button>
        </form>

        {showStickers && (
          <div
            className="mt-2.5 border-t border-[#3D2C33]/80 pt-2.5 animate-[slideUp_180ms_cubic-bezier(0.16,1,0.3,1)]"
            data-testid="chat-sticker-drawer"
          >
            <div
              className="flex items-center justify-between gap-1"
              role="tablist"
              aria-label="Sticker categories"
            >
              {STICKER_TABS.map((category) => {
                const isActive = category === activeCategory;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(category)}
                    className={`min-h-[36px] flex-1 cursor-pointer whitespace-nowrap rounded-full px-2 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-[#4F2039] text-[#FFF1F2]'
                        : 'text-[#D8C7D1]/70 hover:text-[#FFF1F2]'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {STICKER_CATEGORIES[activeCategory].map((stickerId) => (
                <button
                  key={stickerId}
                  type="button"
                  onClick={() => handleSendSticker(stickerId)}
                  aria-label={`Send ${STICKER_LABELS[stickerId]} sticker`}
                  data-testid={`sticker-${stickerId}`}
                  className="flex h-[68px] cursor-pointer items-center justify-center rounded-2xl border border-[#3D2C33]/70 bg-[#1E1926] transition-transform duration-100 hover:bg-[#282133] active:scale-95"
                >
                  <StickerArt id={stickerId} className="h-11 w-11" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Chat Photo/Video Viewer */}
      {previewMedia && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-between bg-[#141118]/96 px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-label="Chat media viewer"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPreviewMedia(null)}
              aria-label="Close media preview"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#544249] bg-[#282133] text-[#FFF1F2]"
            >
              <X className="h-5 w-5" />
            </button>
            <span className="font-mono text-xs text-[#D8C7D1]">
              {previewMedia.senderName} ·{' '}
              {formatChatTime(previewMedia.createdAt, previewMedia.clientCreatedAt)}
            </span>
            <span className="h-11 w-11" aria-hidden="true" />
          </div>
          <div className="my-4 flex min-h-0 flex-1 items-center justify-center">
            {previewMedia.mediaType === 'video' ? (
              <video
                src={previewMedia.mediaUrl}
                controls
                autoPlay
                playsInline
                className="max-h-full w-full rounded-[20px] bg-black object-contain"
              />
            ) : (
              <img
                src={previewMedia.mediaUrl}
                alt={`Shared by ${previewMedia.senderName}`}
                className="max-h-full w-full rounded-[20px] object-contain"
              />
            )}
          </div>
          <div />
        </div>
      )}

      {/* In-app Delete Confirmation */}
      {pendingDelete && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-label="Delete message confirmation"
        >
          <div className="w-full max-w-[320px] rounded-[24px] border border-[#3D2C33] bg-[#1E1926] p-5 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#FFF1F2]">
              Delete message?
            </h3>
            <p className="mt-1 text-xs text-[#D8C7D1]">
              {pendingDelete.isOptimistic
                ? 'Remove this unsent message from your screen?'
                : 'This removes the message for both of you.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] cursor-pointer rounded-full border border-[#544249] bg-[#282133] text-sm font-medium text-[#FFF1F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] cursor-pointer rounded-full bg-[#F87171] text-sm font-semibold text-[#450A0A]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
