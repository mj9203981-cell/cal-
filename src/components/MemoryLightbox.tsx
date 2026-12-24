import { useEffect, useState } from 'react';
import { Calculator, Check, Copy, Download, Trash2, X } from 'lucide-react';
import {
  MediaItem,
  buildDownloadFilename,
  formatMediaDate,
  isSafeMediaUrl,
} from '../utils/memoriesLogic';

interface MemoryLightboxProps {
  item: MediaItem;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
  onLock: () => void;
}

export function MemoryLightbox({ item, onDelete, onClose, onLock }: MemoryLightboxProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [downloadState, setDownloadState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (confirmDeleteOpen) {
        if (!isDeleting) setConfirmDeleteOpen(false);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [confirmDeleteOpen, isDeleting, onClose]);

  const handleDownload = async () => {
    if (item.type === 'note') {
      try {
        await navigator.clipboard.writeText(
          [item.title, item.caption].filter(Boolean).join('\n\n')
        );
        setDownloadState('done');
        window.setTimeout(() => setDownloadState('idle'), 1800);
      } catch {
        setDownloadState('error');
      }
      return;
    }

    if (!isSafeMediaUrl(item.secure_url)) {
      setDownloadState('error');
      return;
    }

    setDownloadState('working');
    const filename = buildDownloadFilename(item);
    try {
      const response = await fetch(item.secure_url);
      if (!response.ok) throw new Error('Failed to fetch file');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 1800);
    } catch {
      // Fallback anchor download for cross-origin media
      const anchor = document.createElement('a');
      anchor.href = item.secure_url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 1800);
    }
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeleteError('');
    try {
      await onDelete(item.id);
      onClose();
    } catch (err) {
      setDeleteError((err as Error)?.message || 'Could not delete this memory.');
      setIsDeleting(false);
    }
  };

  const validUrl = isSafeMediaUrl(item.secure_url);
  const avatarInitial = (item.uploadedBy[0] || 'U').toUpperCase();

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col justify-between bg-[#141118]/96 px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] backdrop-blur-xl animate-[fadeIn_160ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-label="Memory viewer"
      data-testid="memory-lightbox"
    >
      {/* Top Overlay Controls */}
      <header className="flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lightbox and return to Photos"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#544249] bg-[#282133] text-[#FFF1F2] transition-colors hover:bg-[#4F2039]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#3D2C33] bg-[#1E1926] px-3 py-1.5">
          {item.uploadedByAvatar && isSafeMediaUrl(item.uploadedByAvatar) ? (
            <img
              src={item.uploadedByAvatar}
              alt={item.uploadedBy}
              className="h-6 w-6 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4F2039] font-display text-xs font-semibold text-[#F7B3D1]">
              {avatarInitial}
            </span>
          )}
          <span className="truncate text-xs font-medium text-[#FFF1F2]">
            {item.uploadedBy}
            <span className="mx-1.5 text-[#D8C7D1]/60" aria-hidden="true">•</span>
            {item.category}
          </span>
        </div>

        <button
          type="button"
          onClick={onLock}
          aria-label="Lock vault and return to calculator"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#282133] text-[#FFF1F2] transition-colors hover:bg-[#4F2039]"
        >
          <Calculator className="h-[18px] w-[18px]" />
        </button>
      </header>

      {/* Full-Resolution Memory Preview */}
      <main className="my-4 flex min-h-0 flex-1 flex-col justify-center">
        <figure className="flex max-h-full flex-col overflow-hidden rounded-[24px] border border-[#3D2C33] bg-[#1E1926] shadow-2xl">
          {item.type === 'note' ? (
            <div className="flex min-h-[260px] flex-col justify-center bg-[#2B2133] px-6 py-10">
              <span className="mb-3 w-fit rounded-full bg-[#1E1926] px-3 py-1 text-xs font-medium text-[#F472B6]">
                {item.category}
              </span>
              <p className="font-display text-2xl leading-snug text-[#FFF1F2] text-pretty">
                &ldquo;{item.caption}&rdquo;
              </p>
            </div>
          ) : validUrl ? (
            item.type === 'video' ? (
              <video
                src={item.secure_url}
                controls
                playsInline
                className="max-h-[55dvh] min-h-[220px] w-full bg-black object-contain"
              />
            ) : (
              <img
                src={item.secure_url}
                alt={item.title || item.caption || `${item.category} memory`}
                className="max-h-[55dvh] min-h-[220px] w-full bg-[#0D0D0F]/70 object-contain"
              />
            )
          ) : (
            <div className="flex h-64 items-center justify-center bg-[#282133] text-sm text-[#D8C7D1]">
              Media unavailable
            </div>
          )}

          <figcaption className="shrink-0 space-y-1.5 bg-[#1E1926] p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate font-semibold text-[16px] text-[#FFF1F2]">
                {item.title || item.category}
              </span>
              <span className="shrink-0 font-mono text-xs text-[#D8C7D1] tabular-nums">
                {formatMediaDate(item.dateTag || item.createdAt)}
              </span>
            </div>
            {item.caption && item.type !== 'note' && (
              <p className="text-[14px] leading-relaxed text-[#D8C7D1] text-pretty">
                &ldquo;{item.caption}&rdquo;
              </p>
            )}
          </figcaption>
        </figure>
      </main>

      {/* Bottom Action Bar: Download & Delete */}
      <footer className="grid shrink-0 grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={downloadState === 'working'}
          data-testid="lightbox-download-button"
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F472B6] px-4 text-sm font-semibold text-[#3D0026] transition-transform active:scale-95 disabled:opacity-70"
        >
          {downloadState === 'done' ? (
            <>
              <Check className="h-4 w-4" />
              {item.type === 'note' ? 'Copied' : 'Saved'}
            </>
          ) : item.type === 'note' ? (
            <>
              <Copy className="h-4 w-4" />
              Copy Note
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              {downloadState === 'working' ? 'Saving...' : 'Download'}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setDeleteError('');
            setConfirmDeleteOpen(true);
          }}
          data-testid="lightbox-delete-button"
          className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#544249] bg-[#282133] px-4 text-sm font-semibold text-[#F87171] transition-colors hover:bg-[#F87171]/15 active:scale-95"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </button>
      </footer>

      {/* In-app Delete Confirmation Modal (never window.confirm) */}
      {confirmDeleteOpen && (
        <div
          className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm delete memory"
          data-testid="delete-confirm-dialog"
        >
          <div className="w-full max-w-[340px] rounded-[24px] border border-[#3D2C33] bg-[#1E1926] p-5 shadow-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#FFF1F2]">
              Delete this memory?
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#D8C7D1]">
              This will remove{' '}
              <span className="font-medium text-[#FFF1F2]">
                {item.title || item.category}
              </span>{' '}
              from your shared vault. This cannot be undone.
            </p>
            {deleteError && (
              <p className="mt-3 rounded-xl bg-[#F87171]/15 px-3 py-2 text-xs text-[#F87171]">
                {deleteError}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] cursor-pointer rounded-full border border-[#544249] bg-[#282133] px-4 text-sm font-medium text-[#FFF1F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                data-testid="confirm-delete-memory"
                className="min-h-[44px] cursor-pointer rounded-full bg-[#F87171] px-4 text-sm font-semibold text-[#450A0A] disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
