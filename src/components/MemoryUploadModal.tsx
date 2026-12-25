import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  ImagePlus,
  Loader2,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { UserProfile } from '../services/vaultService';
import { uploadToCloudinary } from '../utils/cloudinaryUpload';
import {
  MediaItem,
  UPLOADABLE_CATEGORIES,
  UploadableCategory,
  formatBytes,
  getTodayIsoDate,
  validateMediaFile,
} from '../utils/memoriesLogic';

interface QueuedFile {
  id: string;
  file: File;
  kind: 'image' | 'video';
  previewUrl: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface MemoryUploadModalProps {
  user: UserProfile;
  initialCategory?: UploadableCategory;
  onAddMedia: (item: Omit<MediaItem, 'id'>) => Promise<MediaItem>;
  onSuspendAutoLock?: () => void;
  onClose: () => void;
}

export function MemoryUploadModal({
  user,
  initialCategory = 'Trips',
  onAddMedia,
  onSuspendAutoLock,
  onClose,
}: MemoryUploadModalProps) {
  const [mode, setMode] = useState<'media' | 'note'>(initialCategory === 'Notes' ? 'note' : 'media');
  const [category, setCategory] = useState<UploadableCategory>(initialCategory);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [dateTag, setDateTag] = useState(() => getTodayIsoDate());
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const queuedFilesRef = useRef<QueuedFile[]>(queuedFiles);
  queuedFilesRef.current = queuedFiles;

  // Clean up object URLs and abort pending uploads on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      for (const item of queuedFilesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const added: QueuedFile[] = [];
    const errors: string[] = [];

    for (const file of Array.from(fileList)) {
      const check = validateMediaFile(file);
      if (!check.valid || !check.kind) {
        errors.push(check.error || 'Unsupported file.');
        continue;
      }
      added.push({
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        kind: check.kind,
        previewUrl: URL.createObjectURL(file),
        progress: 0,
        status: 'pending',
      });
    }

    if (added.length > 0) {
      setQueuedFiles((prev) => [...prev, ...added]);
    }
    if (errors.length > 0) {
      setFormError(errors[0]);
    }
    // Reset input so re-selecting the same file works
    event.target.value = '';
  };

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const overallProgress = (() => {
    if (queuedFiles.length === 0) return 0;
    const sum = queuedFiles.reduce((acc, f) => acc + f.progress, 0);
    return Math.round(sum / queuedFiles.length);
  })();

  const handleCancelUpload = () => {
    if (isSubmitting) {
      abortControllerRef.current?.abort();
      return;
    }
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');

    if (mode === 'note') {
      const trimmed = caption.trim();
      if (!trimmed) {
        setFormError('Write a short memory note before saving.');
        return;
      }
      setIsSubmitting(true);
      try {
        await onAddMedia({
          secure_url: '',
          public_id: `note-${Date.now()}`,
          type: 'note',
          category,
          title: title.trim() || undefined,
          caption: trimmed,
          dateTag: dateTag || getTodayIsoDate(),
          uploadedBy: user.displayName || 'You',
          uploadedByUid: user.uid,
          createdAt: new Date().toISOString(),
          source: 'cloudinary',
        });
        onClose();
      } catch (err) {
        setFormError((err as Error)?.message || 'Could not save note. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const pendingItems = queuedFiles.filter((f) => f.status !== 'done');
    if (pendingItems.length === 0) {
      setFormError('Select at least one photo or video to upload.');
      return;
    }

    setIsSubmitting(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    let failedCount = 0;

    for (const qItem of pendingItems) {
      if (controller.signal.aborted) break;

      setQueuedFiles((prev) =>
        prev.map((f) =>
          f.id === qItem.id ? { ...f, status: 'uploading', progress: 0, error: undefined } : f
        )
      );

      try {
        const result = await uploadToCloudinary(
          qItem.file,
          (pct) => {
            setQueuedFiles((prev) =>
              prev.map((f) => (f.id === qItem.id ? { ...f, progress: pct } : f))
            );
          },
          controller.signal
        );

        await onAddMedia({
          secure_url: result.secure_url,
          public_id: result.public_id,
          type: result.type,
          category,
          title: title.trim() || undefined,
          caption: caption.trim(),
          dateTag: dateTag || getTodayIsoDate(),
          duration: result.duration,
          uploadedBy: user.displayName || 'You',
          uploadedByUid: user.uid,
          createdAt: new Date().toISOString(),
          source: 'cloudinary',
        });

        setQueuedFiles((prev) =>
          prev.map((f) => (f.id === qItem.id ? { ...f, status: 'done', progress: 100 } : f))
        );
      } catch (err) {
        failedCount += 1;
        const message = (err as Error)?.message || 'Upload failed.';
        setQueuedFiles((prev) =>
          prev.map((f) => (f.id === qItem.id ? { ...f, status: 'error', error: message } : f))
        );
        if (controller.signal.aborted) {
          setFormError('Upload canceled.');
          break;
        }
      }
    }

    abortControllerRef.current = null;
    setIsSubmitting(false);

    if (failedCount === 0 && !controller.signal.aborted) {
      onClose();
    } else if (!controller.signal.aborted) {
      setFormError(
        `${failedCount} ${failedCount === 1 ? 'file' : 'files'} could not be uploaded. Check the message below and try again.`
      );
    }
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Upload memory"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="vault-scroll max-h-[90dvh] w-full overflow-y-auto rounded-t-[2rem] border-t border-[#3D2C33] bg-[#1E1926] px-5 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom,0px))] animate-[slideUp_200ms_cubic-bezier(0.16,1,0.3,1)]">
        <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[#544249]" aria-hidden="true" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#FFF1F2]">Add a Memory</h2>
            <p className="mt-0.5 text-xs text-[#D8C7D1]">
              {mode === 'media'
                ? 'Photos & videos upload directly to your shared cloud vault'
                : 'Save a sweet text memory card to your gallery'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancelUpload}
            aria-label="Close upload dialog"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#282133] text-[#FFF1F2] hover:bg-[#4F2039]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-[#3D2C33] bg-[#141118] p-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setMode('media');
              setFormError('');
            }}
            className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
              mode === 'media'
                ? 'bg-[#4F2039] text-[#FFECF2]'
                : 'text-[#D8C7D1] hover:text-[#FFF1F2]'
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Photos &amp; Videos
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setMode('note');
              setCategory('Notes');
              setFormError('');
            }}
            className={`flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors ${
              mode === 'note'
                ? 'bg-[#4F2039] text-[#FFECF2]'
                : 'text-[#D8C7D1] hover:text-[#FFF1F2]'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Note Card
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          {mode === 'media' && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleFileChange}
                className="sr-only"
                data-testid="memory-file-input"
                aria-label="Choose photos or videos"
              />

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  onSuspendAutoLock?.();
                  fileInputRef.current?.click();
                }}
                className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#544249] bg-[#141118]/70 px-4 text-center transition-colors hover:border-[#F472B6] hover:bg-[#282133]/60 disabled:opacity-60 ${
                  queuedFiles.length > 0 ? 'gap-1 py-3.5' : 'gap-1.5 py-6'
                }`}
              >
                <div className={`flex items-center justify-center rounded-full bg-[#4F2039] text-[#F472B6] ${queuedFiles.length > 0 ? 'h-9 w-9' : 'h-11 w-11'}`}>
                  <Upload className={queuedFiles.length > 0 ? 'h-4 w-4' : 'h-5 w-5'} />
                </div>
                <p className="text-sm font-semibold text-[#FFF1F2]">
                  {queuedFiles.length > 0 ? 'Add more photos or videos' : 'Choose photos or videos'}
                </p>
                {queuedFiles.length === 0 && (
                  <p className="text-xs text-[#D8C7D1]/75">
                    Select one or multiple files · Photos up to 15 MB, videos up to 60 MB
                  </p>
                )}
              </button>

              {/* Selected files list with live progress bars */}
              {queuedFiles.length > 0 && (
                <ul className="mt-3 space-y-2" data-testid="upload-file-list">
                  {queuedFiles.map((qItem) => (
                    <li
                      key={qItem.id}
                      className="flex items-center gap-3 rounded-2xl border border-[#3D2C33] bg-[#282133] p-2.5"
                    >
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#141118]">
                        {qItem.kind === 'video' ? (
                          <div className="flex h-full w-full items-center justify-center text-[#F7B3D1]">
                            <Film className="h-5 w-5" />
                          </div>
                        ) : (
                          <img
                            src={qItem.previewUrl}
                            alt={qItem.file.name}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-medium text-[#FFF1F2]">
                            {qItem.file.name}
                          </p>
                          <span className="shrink-0 font-mono text-[11px] text-[#D8C7D1] tabular-nums">
                            {qItem.status === 'uploading' || qItem.status === 'done'
                              ? `${qItem.progress}%`
                              : formatBytes(qItem.file.size)}
                          </span>
                        </div>

                        {(qItem.status === 'uploading' || qItem.status === 'done') && (
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#141118]">
                            <div
                              className={`h-full rounded-full transition-[width] duration-150 ${
                                qItem.status === 'done' ? 'bg-[#4ADE80]' : 'bg-[#F472B6]'
                              }`}
                              style={{ width: `${qItem.progress}%` }}
                            />
                          </div>
                        )}

                        {qItem.status === 'error' && (
                          <p className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-[#F87171]">
                            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                            <span>{qItem.error || 'Upload failed.'}</span>
                          </p>
                        )}
                      </div>

                      {qItem.status === 'done' ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4ADE80]" />
                      ) : !isSubmitting ? (
                        <button
                          type="button"
                          onClick={() => removeQueuedFile(qItem.id)}
                          aria-label={`Remove ${qItem.file.name}`}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#D8C7D1] hover:bg-[#1E1926] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : (
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#F472B6]" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Category chip picker */}
          <div>
            <p className="mb-2 text-xs font-medium text-[#D8C7D1]">Category</p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {UPLOADABLE_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setCategory(cat)}
                    className={`min-h-[36px] shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#F472B6] font-semibold text-[#3D0026]'
                        : 'border border-[#544249] bg-[#282133] text-[#FFF1F2] hover:bg-[#4F2039]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Title */}
          <div>
            <label htmlFor="memory-title" className="mb-1.5 block text-xs font-medium text-[#D8C7D1]">
              Title <span className="text-[#D8C7D1]/50">(optional)</span>
            </label>
            <input
              id="memory-title"
              type="text"
              value={title}
              disabled={isSubmitting}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={mode === 'note' ? 'e.g. Missed Ferry' : 'e.g. Kyoto Lantern Walk'}
              maxLength={80}
              className="min-h-[44px] w-full rounded-xl border border-[#3D2C33] bg-[#141118] px-3.5 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/45 focus:border-[#F472B6] focus:outline-none"
            />
          </div>

          {/* Caption / Note body */}
          <div>
            <label htmlFor="memory-caption" className="mb-1.5 block text-xs font-medium text-[#D8C7D1]">
              {mode === 'note' ? 'Memory note' : 'Caption'}{' '}
              {mode === 'media' && <span className="text-[#D8C7D1]/50">(optional)</span>}
            </label>
            <textarea
              id="memory-caption"
              rows={mode === 'note' ? 3 : 2}
              value={caption}
              disabled={isSubmitting}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={
                mode === 'note'
                  ? 'Write a moment you never want to forget...'
                  : 'Add a short story or feeling behind this memory...'
              }
              maxLength={400}
              className="w-full resize-none rounded-xl border border-[#3D2C33] bg-[#141118] px-3.5 py-2.5 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/45 focus:border-[#F472B6] focus:outline-none"
            />
          </div>

          {/* Date tag */}
          <div>
            <label htmlFor="memory-date" className="mb-1.5 block text-xs font-medium text-[#D8C7D1]">
              Date tag
            </label>
            <input
              id="memory-date"
              type="date"
              value={dateTag}
              disabled={isSubmitting}
              onChange={(e) => setDateTag(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#3D2C33] bg-[#141118] px-3.5 font-mono text-sm text-[#FFF1F2] focus:border-[#F472B6] focus:outline-none [color-scheme:dark]"
            />
          </div>

          {/* Overall upload progress indicator */}
          {isSubmitting && mode === 'media' && (
            <div
              className="rounded-2xl border border-[#F472B6]/40 bg-[#4F2039]/40 p-3.5"
              data-testid="upload-progress-banner"
              aria-live="polite"
            >
              <div className="flex items-center justify-between text-xs font-medium text-[#FFECF2]">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F472B6]" />
                  Uploading to cloud vault...
                </span>
                <span className="font-mono tabular-nums">{overallProgress}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#141118]">
                <div
                  className="h-full rounded-full bg-[#F472B6] transition-[width] duration-150"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>
          )}

          {formError && (
            <p className="rounded-xl bg-[#F87171]/15 px-3.5 py-2.5 text-xs font-medium text-[#F87171]" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCancelUpload}
              className="min-h-[48px] flex-1 cursor-pointer rounded-full border border-[#544249] bg-[#282133] px-4 text-sm font-medium text-[#FFF1F2] hover:bg-[#4F2039]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="submit-memory-upload"
              className="flex min-h-[48px] flex-[1.6] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F472B6] px-5 text-sm font-semibold text-[#3D0026] transition-transform active:scale-95 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'media' ? `Uploading ${overallProgress}%` : 'Saving...'}
                </>
              ) : mode === 'note' ? (
                'Save Note'
              ) : (
                `Upload${queuedFiles.length > 0 ? ` (${queuedFiles.length})` : ''}`
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
