import { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Heart,
  Maximize2,
  Sparkles,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  MomentCaptureMode,
  MomentCheckIn,
  formatCheckInBadge,
  getTodayCheckInSummary,
  groupMomentsByDay,
  isSafeMomentUrl,
} from '../utils/momentsLogic';

interface MomentsFeedProps {
  items: MomentCheckIn[];
  currentUserUid: string;
  partnerName: string;
  onOpenCapture: (mode: MomentCaptureMode) => void;
  onToggleLike: (moment: MomentCheckIn) => Promise<void>;
  onDeleteMoment: (id: string) => Promise<void>;
}

function MomentAvatar({ name, avatar }: { name: string; avatar?: string }) {
  if (avatar && isSafeMomentUrl(avatar)) {
    return (
      <img
        src={avatar}
        alt={name}
        className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[#282133]"
      />
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4F2039] font-display text-sm font-semibold text-[#F7B3D1] ring-2 ring-[#282133]">
      {(name[0] || 'U').toUpperCase()}
    </span>
  );
}

export function MomentsFeed({
  items,
  currentUserUid,
  partnerName,
  onOpenCapture,
  onToggleLike,
  onDeleteMoment,
}: MomentsFeedProps) {
  const [captureMode, setCaptureMode] = useState<MomentCaptureMode>('video');
  const [unmutedId, setUnmutedId] = useState<string | null>(null);
  const [fullscreenMoment, setFullscreenMoment] = useState<MomentCheckIn | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MomentCheckIn | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const summary = useMemo(
    () => getTodayCheckInSummary(items, currentUserUid, partnerName),
    [items, currentUserUid, partnerName]
  );

  const groups = useMemo(() => groupMomentsByDay(items), [items]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteMoment(pendingDelete.id);
      if (fullscreenMoment?.id === pendingDelete.id) {
        setFullscreenMoment(null);
      }
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4 px-4 pt-3.5 pb-10">
      {/* Mode Switcher + Personalized Prompt + Both Checked In Status */}
      <section className="space-y-3 rounded-[24px] border border-[#3D2C33] bg-[#1E1926] p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#FFF1F2]" data-testid="moments-prompt">
              {summary.prompt}
            </p>
            <p className="mt-0.5 text-xs text-[#D8C7D1]">
              Hourly 3s clips &amp; GIF selfies shared just between you two
            </p>
          </div>
          {summary.bothCheckedIn && (
            <span
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#4ADE80]/40 bg-[#4ADE80]/15 px-2.5 py-1 text-[11px] font-semibold text-[#4ADE80]"
              data-testid="both-checked-in-pill"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Both checked in
            </span>
          )}
        </div>

        {/* Clean Mode Switcher Pill */}
        <div
          className="grid grid-cols-2 gap-1 rounded-full border border-[#3D2C33] bg-[#141118] p-1"
          role="tablist"
          aria-label="Moment capture mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={captureMode === 'video'}
            data-testid="moments-mode-video"
            onClick={() => setCaptureMode('video')}
            className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
              captureMode === 'video'
                ? 'bg-[#F472B6] text-[#3D0026]'
                : 'text-[#D8C7D1] hover:text-[#FFF1F2]'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            3s Video
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={captureMode === 'gif'}
            data-testid="moments-mode-gif"
            onClick={() => setCaptureMode('gif')}
            className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
              captureMode === 'gif'
                ? 'bg-[#F472B6] text-[#3D0026]'
                : 'text-[#D8C7D1] hover:text-[#FFF1F2]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            GIF Selfie
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenCapture(captureMode)}
          data-testid="open-moment-capture"
          className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#4F2039] px-5 text-sm font-semibold text-[#FFECF2] transition-colors hover:bg-[#612746] active:scale-[0.985]"
        >
          <Camera className="h-4.5 w-4.5 text-[#F472B6]" />
          {captureMode === 'video' ? 'Record 3s Video' : 'Take GIF Selfie'}
        </button>
      </section>

      {/* Moments Timeline Feed Grouped by Day */}
      {groups.length === 0 ? (
        <div
          className="rounded-[24px] border border-[#3D2C33] bg-[#1E1926] px-6 py-10 text-center"
          data-testid="moments-empty-state"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#4F2039] text-[#F472B6]">
            <Camera className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold text-[#FFF1F2]">
            No check-ins yet
          </h2>
          <p className="mt-1.5 text-[13px] text-[#D8C7D1]">
            Send the first 3-second clip or GIF selfie to kick off your daily feed.
          </p>
        </div>
      ) : (
        <div className="space-y-5" data-testid="moments-timeline">
          {groups.map((group) => (
            <section key={group.dateKey} className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <h2 className="font-display text-lg font-semibold text-[#FFF1F2]">
                  {group.label}
                </h2>
                <span className="h-px flex-1 bg-[#3D2C33]/80" aria-hidden="true" />
              </div>

              {group.items.map((moment) => {
                const liked = (moment.likedBy || []).includes(currentUserUid);
                const likeCount = (moment.likedBy || []).length;
                const isVideo = moment.type === 'video';
                const isUnmuted = unmutedId === moment.id;
                const validUrl = isSafeMomentUrl(moment.secure_url);

                return (
                  <article
                    key={moment.id}
                    data-testid={`moment-card-${moment.id}`}
                    className="overflow-hidden rounded-[24px] border border-[#3D2C33] bg-[#1E1926]"
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2.5 px-3.5 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <MomentAvatar name={moment.uploadedBy} avatar={moment.uploadedByAvatar} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#FFF1F2]">
                            {moment.uploadedBy}
                          </p>
                          <p className="font-mono text-[11px] text-[#F7B3D1]/85 tabular-nums">
                            {formatCheckInBadge(moment.timestamp)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-[#282133] px-2.5 py-1 font-mono text-[11px] font-medium text-[#D8C7D1]">
                          {isVideo ? `${moment.duration ? Math.round(moment.duration) : 3}s` : 'GIF'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(moment)}
                          aria-label={`Delete check-in from ${moment.uploadedBy}`}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#D8C7D1]/60 hover:bg-[#282133] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Media Stage */}
                    <div className="relative bg-[#0D0D0F]">
                      {validUrl ? (
                        isVideo ? (
                          <video
                            src={moment.secure_url}
                            autoPlay
                            loop
                            muted={!isUnmuted}
                            playsInline
                            onClick={() => setUnmutedId(isUnmuted ? null : moment.id)}
                            className="max-h-[420px] w-full cursor-pointer object-cover"
                          />
                        ) : (
                          <img
                            src={moment.secure_url}
                            alt={moment.caption || `${moment.uploadedBy} check-in`}
                            loading="lazy"
                            onClick={() => setFullscreenMoment(moment)}
                            className="max-h-[420px] w-full cursor-pointer object-cover"
                          />
                        )
                      ) : (
                        <div className="flex h-56 items-center justify-center bg-[#282133] text-xs text-[#D8C7D1]">
                          Check-in media unavailable
                        </div>
                      )}

                      {/* Video unmute & fullscreen controls */}
                      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                        {isVideo && (
                          <button
                            type="button"
                            onClick={() => setUnmutedId(isUnmuted ? null : moment.id)}
                            aria-label={isUnmuted ? 'Mute clip' : 'Unmute clip'}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#141118]/80 text-[#FFF1F2] backdrop-blur-md hover:bg-[#4F2039]"
                          >
                            {isUnmuted ? (
                              <Volume2 className="h-4 w-4" />
                            ) : (
                              <VolumeX className="h-4 w-4" />
                            )}
                          </button>
                        )}
                        {validUrl && (
                          <button
                            type="button"
                            onClick={() => setFullscreenMoment(moment)}
                            aria-label="View check-in fullscreen"
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#141118]/80 text-[#FFF1F2] backdrop-blur-md hover:bg-[#4F2039]"
                          >
                            <Maximize2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Caption & Heart Reaction Footer */}
                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <p className="min-w-0 flex-1 text-[13px] leading-snug text-[#FFF1F2]/95">
                        {moment.caption || (
                          <span className="text-[#D8C7D1]/60">Sent a moment</span>
                        )}
                      </p>

                      <button
                        type="button"
                        onClick={() => void onToggleLike(moment)}
                        aria-pressed={liked}
                        aria-label={liked ? 'Remove heart reaction' : 'Send heart reaction'}
                        data-testid={`moment-like-${moment.id}`}
                        className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-transform active:scale-95 ${
                          liked
                            ? 'border-[#F472B6]/60 bg-[#4F2039] text-[#F472B6]'
                            : 'border-[#3D2C33] bg-[#282133] text-[#D8C7D1] hover:text-[#FFF1F2]'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-current' : ''}`} />
                        <span className="font-mono tabular-nums">{likeCount}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {/* Fullscreen Moment Lightbox */}
      {fullscreenMoment && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-between bg-[#141118]/96 px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen moment check-in"
        >
          <header className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setFullscreenMoment(null)}
              aria-label="Close fullscreen moment"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#544249] bg-[#282133] text-[#FFF1F2]"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="text-center">
              <p className="text-sm font-semibold text-[#FFF1F2]">{fullscreenMoment.uploadedBy}</p>
              <p className="font-mono text-[11px] text-[#F7B3D1]">
                {formatCheckInBadge(fullscreenMoment.timestamp)}
              </p>
            </div>
            <span className="h-10 w-10" aria-hidden="true" />
          </header>

          <div className="my-4 flex min-h-0 flex-1 items-center justify-center">
            {fullscreenMoment.type === 'video' ? (
              <video
                src={fullscreenMoment.secure_url}
                autoPlay
                loop
                controls
                playsInline
                className="max-h-full w-full rounded-[24px] bg-black object-contain"
              />
            ) : (
              <img
                src={fullscreenMoment.secure_url}
                alt={fullscreenMoment.caption || fullscreenMoment.uploadedBy}
                className="max-h-full w-full rounded-[24px] object-contain"
              />
            )}
          </div>

          {fullscreenMoment.caption && (
            <p className="text-center text-sm text-[#FFF1F2]">{fullscreenMoment.caption}</p>
          )}
        </div>
      )}

      {/* In-app Delete Confirmation Dialog */}
      {pendingDelete && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-label="Delete moment confirmation"
        >
          <div className="w-full max-w-[330px] rounded-[24px] border border-[#3D2C33] bg-[#1E1926] p-5 shadow-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#FFF1F2]">
              Remove check-in?
            </h3>
            <p className="mt-1.5 text-[13px] text-[#D8C7D1]">
              This removes {pendingDelete.uploadedBy}&rsquo;s check-in from your Moments feed.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
                className="min-h-[44px] cursor-pointer rounded-full border border-[#544249] bg-[#282133] px-4 text-sm font-medium text-[#FFF1F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[44px] cursor-pointer rounded-full bg-[#F87171] px-4 text-sm font-semibold text-[#450A0A]"
              >
                {isDeleting ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
