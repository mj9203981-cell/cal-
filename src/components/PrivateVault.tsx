import { useEffect, useState } from 'react';
import {
  Calculator,
  Home,
  Images,
  MessageCircle,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type { CoupleRoom, UserProfile } from '../services/vaultService';
import {
  ChatMessage,
  MemberPresence,
  formatPresenceStatus,
} from '../utils/chatLogic';
import type { SpecialDay } from '../utils/coupleLogic';
import type { MediaCategory, MediaItem, UploadableCategory } from '../utils/memoriesLogic';
import type { MomentCaptureMode, MomentCheckIn } from '../utils/momentsLogic';
import { ChatTab } from './ChatTab';
import { HomeDashboard } from './HomeDashboard';
import { MemoriesVault } from './MemoriesVault';
import { MemoryLightbox } from './MemoryLightbox';
import { MemoryUploadModal } from './MemoryUploadModal';
import { MomentCaptureSheet } from './MomentCaptureSheet';
import { MomentsFeed } from './MomentsFeed';
import { VaultSettingsPanel } from './VaultSettingsPanel';

export type VaultTab = 'home' | 'memories' | 'moments' | 'chat';

interface PrivateVaultProps {
  user: UserProfile;
  room: CoupleRoom;
  specialDays: SpecialDay[];
  secretPin: string;
  autoLockEnabled: boolean;
  messages: ChatMessage[];
  partnerPresence: MemberPresence | null;
  mediaItems: MediaItem[];
  moments: MomentCheckIn[];
  errorBanner?: string | null;
  onDismissError?: () => void;
  onSendMessage: (
    payload: Omit<ChatMessage, 'id' | 'senderUid' | 'senderName' | 'createdAt'>
  ) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
  onMarkSeen: (messageIds: string[]) => void;
  onSuspendAutoLock: () => void;
  onTypingChange: (typing: boolean) => void;
  onClearNotes: () => void;
  onUpdateAnniversary: (isoDate: string) => Promise<void>;
  onUpdatePinnedNote: (text: string) => Promise<void>;
  onSaveSpecialDay: (day: SpecialDay) => Promise<void>;
  onDeleteSpecialDay: (id: string) => Promise<void>;
  onAddMedia: (item: Omit<MediaItem, 'id'>) => Promise<MediaItem>;
  onDeleteMedia: (id: string) => Promise<void>;
  onAddMoment: (item: Omit<MomentCheckIn, 'id'>) => Promise<MomentCheckIn>;
  onToggleMomentLike: (moment: MomentCheckIn) => Promise<void>;
  onDeleteMoment: (id: string) => Promise<void>;
  onChangePin: (newPin: string) => Promise<void>;
  onToggleAutoLock: (enabled: boolean) => void;
  onSignOut: () => void;
  onLock: () => void;
}

const NAV_ITEMS: Array<{ id: VaultTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'memories', label: 'Photos', icon: Images },
  { id: 'moments', label: 'Moments', icon: Sparkles },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
];

export function PrivateVault({
  user,
  room,
  specialDays,
  secretPin,
  autoLockEnabled,
  messages,
  partnerPresence,
  mediaItems,
  moments,
  errorBanner,
  onDismissError,
  onSendMessage,
  onDeleteMessage,
  onMarkSeen,
  onSuspendAutoLock,
  onTypingChange,
  onClearNotes,
  onUpdateAnniversary,
  onUpdatePinnedNote,
  onSaveSpecialDay,
  onDeleteSpecialDay,
  onAddMedia,
  onDeleteMedia,
  onAddMoment,
  onToggleMomentLike,
  onDeleteMoment,
  onChangePin,
  onToggleAutoLock,
  onSignOut,
  onLock,
}: PrivateVaultProps) {
  const [activeTab, setActiveTab] = useState<VaultTab>('home');
  const [showStickers, setShowStickers] = useState(false);
  const [showSettingsSheet, setShowSettingsSheet] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadInitialCategory, setUploadInitialCategory] = useState<UploadableCategory>('Trips');
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [captureSheetOpen, setCaptureSheetOpen] = useState(false);
  const [captureInitialMode, setCaptureInitialMode] = useState<MomentCaptureMode>('video');

  const handleOpenUpload = (suggested?: MediaCategory) => {
    setUploadInitialCategory(suggested && suggested !== 'All' ? suggested : 'Trips');
    setUploadModalOpen(true);
  };

  const handleOpenCapture = (mode: MomentCaptureMode) => {
    setCaptureInitialMode(mode);
    setCaptureSheetOpen(true);
  };

  const partnerName = user.partnerName || room.partnerName || 'Partner';
  const presence = formatPresenceStatus(partnerPresence, user.mode);
  const unreadChatCount =
    activeTab === 'chat'
      ? 0
      : messages.filter((m) => m.senderUid !== user.uid && !m.seen).length;
  const headerTitles: Record<VaultTab, string> = {
    home: `${user.displayName} & ${partnerName}`,
    memories: 'Photos',
    moments: 'Moments',
    chat: partnerName,
  };

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (selectedMedia) return;
      if (captureSheetOpen) {
        setCaptureSheetOpen(false);
        return;
      }
      if (uploadModalOpen) {
        setUploadModalOpen(false);
        return;
      }
      if (showSettingsSheet) {
        setShowSettingsSheet(false);
        return;
      }
      if (showStickers) {
        setShowStickers(false);
        return;
      }
      onLock();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [captureSheetOpen, onLock, selectedMedia, showSettingsSheet, showStickers, uploadModalOpen]);

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden overflow-x-hidden bg-[#141118] text-[#FFF1F2]"
      data-testid="private-vault"
    >
      {/* Compact mobile header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#3D2C33]/80 bg-[#141118]/95 px-4 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4F2039] font-display text-base font-semibold text-[#F7B3D1]">
            {(user.displayName[0] || 'C').toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-semibold leading-tight text-[#FFF1F2]">
              {headerTitles[activeTab]}
            </h1>
            {activeTab === 'chat' ? (
              <p
                className={`flex items-center gap-1.5 truncate text-[11px] leading-tight ${
                  presence.isTyping ? 'text-[#F472B6]' : 'text-[#F7B3D1]/90'
                }`}
                data-testid="chat-presence-status"
              >
                {presence.isOnline && (
                  <span
                    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#4ADE80]"
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{presence.label}</span>
              </p>
            ) : (
              <p className="truncate text-[11px] leading-tight text-[#F7B3D1]/90">
                Private<span className="mx-1" aria-hidden="true">·</span>Synced
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettingsSheet(true)}
            aria-label="Open vault settings"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#1E1926] text-[#FFF1F2] transition-colors hover:bg-[#282133]"
          >
            <Settings className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={onLock}
            aria-label="Lock vault and return to calculator"
            title="Lock and return to calculator"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#544249] bg-[#1E1926] text-[#FFF1F2] transition-colors hover:bg-[#4F2039]"
            data-testid="panic-lock-button"
          >
            <Calculator className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>

      {/* Dismissible global sync/network error banner */}
      {errorBanner && (
        <div
          role="alert"
          data-testid="vault-error-banner"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-[#F87171]/30 bg-[#F87171]/12 px-4 py-2 text-xs text-[#F87171]"
        >
          <span className="min-w-0 flex-1 leading-snug">{errorBanner}</span>
          {onDismissError && (
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-[#F87171]/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Active tab content */}
      <main
        className={`flex-1 overflow-x-hidden ${
          activeTab === 'chat' ? 'overflow-hidden' : 'vault-scroll overflow-y-auto'
        }`}
      >
        <div
          key={activeTab}
          className={`${activeTab === 'chat' ? 'h-full' : 'min-h-full'} animate-[fadeIn_160ms_ease-out]`}
        >
          {activeTab === 'home' && (
            <HomeDashboard
              room={room}
              displayName={user.displayName}
              specialDays={specialDays}
              memoriesCount={mediaItems.length}
              momentsCount={moments.length}
              messages={messages}
              onUpdateAnniversary={onUpdateAnniversary}
              onUpdatePinnedNote={onUpdatePinnedNote}
              onSaveSpecialDay={onSaveSpecialDay}
              onDeleteSpecialDay={onDeleteSpecialDay}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'memories' && (
            <MemoriesVault
              items={mediaItems}
              onSelectItem={setSelectedMedia}
              onOpenUpload={handleOpenUpload}
            />
          )}

          {activeTab === 'moments' && (
            <MomentsFeed
              items={moments}
              currentUserUid={user.uid}
              partnerName={partnerName}
              onOpenCapture={handleOpenCapture}
              onToggleLike={onToggleMomentLike}
              onDeleteMoment={onDeleteMoment}
            />
          )}

          {activeTab === 'chat' && (
            <ChatTab
              user={user}
              partnerName={partnerName}
              roomCode={room.code}
              messages={messages}
              partnerTyping={presence.isTyping}
              onSendMessage={onSendMessage}
              onDeleteMessage={onDeleteMessage}
              onMarkSeen={onMarkSeen}
              onSuspendAutoLock={onSuspendAutoLock}
              onTypingChange={onTypingChange}
              showStickers={showStickers}
              onToggleStickers={setShowStickers}
            />
          )}
        </div>
      </main>

      {/* Fixed Bottom Navigation Bar */}
      <nav
        className="grid shrink-0 grid-cols-4 border-t border-[#3D2C33]/80 bg-[#1E1926]/85 backdrop-blur-xl pb-[env(safe-area-inset-bottom,0px)]"
        aria-label="Vault navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (item.id !== 'chat') setShowStickers(false);
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[58px] cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#F472B6]' : 'text-[#D8C7D1]/65 hover:text-[#FFF1F2]'
              }`}
            >
              <span className="relative">
                <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
                {item.id === 'chat' && unreadChatCount > 0 && (
                  <span
                    data-testid="chat-unread-badge"
                    className="absolute -right-2 -top-1 flex min-w-[16px] items-center justify-center rounded-full bg-[#F472B6] px-1 font-mono text-[9px] font-bold leading-[16px] text-[#3D0026] tabular-nums"
                  >
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating + Upload pill button on Memories tab */}
      {activeTab === 'memories' && !uploadModalOpen && !selectedMedia && !showSettingsSheet && (
        <button
          type="button"
          onClick={() => handleOpenUpload('Trips')}
          data-testid="memories-upload-fab"
          aria-label="Upload photo or video"
          className="absolute right-4 bottom-[calc(72px+env(safe-area-inset-bottom,0px))] z-30 inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-full bg-[#F472B6] px-5 text-sm font-semibold text-[#3D0026] shadow-xl transition-transform duration-150 hover:bg-[#F7B3D1] active:scale-95"
        >
          <Plus className="h-5 w-5 stroke-[2.25]" aria-hidden="true" />
          Upload
        </button>
      )}

      {/* Upload Memory Sheet */}
      {uploadModalOpen && (
        <MemoryUploadModal
          user={user}
          initialCategory={uploadInitialCategory}
          onAddMedia={onAddMedia}
          onSuspendAutoLock={onSuspendAutoLock}
          onClose={() => setUploadModalOpen(false)}
        />
      )}

      {/* Fullscreen Lightbox Viewer */}
      {selectedMedia && (
        <MemoryLightbox
          item={selectedMedia}
          onDelete={async (id) => {
            await onDeleteMedia(id);
            setSelectedMedia(null);
          }}
          onClose={() => setSelectedMedia(null)}
          onLock={() => {
            setSelectedMedia(null);
            onLock();
          }}
        />
      )}

      {/* In-App Moment Camera / Capture Sheet */}
      {captureSheetOpen && (
        <MomentCaptureSheet
          user={user}
          initialMode={captureInitialMode}
          onAddMoment={onAddMoment}
          onSuspendAutoLock={onSuspendAutoLock}
          onClose={() => setCaptureSheetOpen(false)}
        />
      )}

      {/* Slide-up Vault Settings Sheet */}
      {showSettingsSheet && (
        <div
          className="absolute inset-0 z-40 flex items-end bg-black/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Vault settings"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSettingsSheet(false);
          }}
        >
          <div className="vault-scroll max-h-[88dvh] w-full overflow-y-auto animate-[slideUp_200ms_cubic-bezier(0.16,1,0.3,1)]">
            <VaultSettingsPanel
              isSheet
              user={user}
              room={room}
              secretPin={secretPin}
              autoLockEnabled={autoLockEnabled}
              messageCount={messages.length}
              onChangePin={onChangePin}
              onToggleAutoLock={onToggleAutoLock}
              onClearNotes={onClearNotes}
              onSignOut={() => {
                setShowSettingsSheet(false);
                onSignOut();
              }}
              onLock={() => {
                setShowSettingsSheet(false);
                onLock();
              }}
              onClose={() => setShowSettingsSheet(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
