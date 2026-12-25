import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FolderOpen,
  Loader2,
  RotateCcw,
  Send,
  SwitchCamera,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { UserProfile } from '../services/vaultService';
import { uploadToCloudinary } from '../utils/cloudinaryUpload';
import { GifFrame, captureVideoFrame, encodeFramesToGif } from '../utils/gifEncoder';
import {
  MOMENT_GIF_FRAME_COUNT,
  MOMENT_GIF_FRAME_DELAY_MS,
  MOMENT_GIF_INTERVAL_MS,
  MOMENT_VIDEO_DURATION_MS,
  MomentCaptureMode,
  MomentCheckIn,
  getLocalDateKey,
  getRecorderFileExtension,
  pickSupportedRecorderMimeType,
} from '../utils/momentsLogic';

interface MomentCaptureSheetProps {
  user: UserProfile;
  initialMode: MomentCaptureMode;
  onAddMoment: (item: Omit<MomentCheckIn, 'id'>) => Promise<MomentCheckIn>;
  onSuspendAutoLock?: () => void;
  onClose: () => void;
}

interface CapturedMedia {
  file: File;
  previewUrl: string;
  type: 'video' | 'gif';
  duration?: number;
}

export function MomentCaptureSheet({
  user,
  initialMode,
  onAddMoment,
  onSuspendAutoLock,
  onClose,
}: MomentCaptureSheetProps) {
  const [mode, setMode] = useState<MomentCaptureMode>(initialMode);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);

  // Video recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0); // 0..1

  // GIF burst state
  const [isCapturingGif, setIsCapturingGif] = useState(false);
  const [gifFrameCount, setGifFrameCount] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);

  // Preview + upload state
  const [captured, setCaptured] = useState<CapturedMedia | null>(null);
  const [previewMuted, setPreviewMuted] = useState(true);
  const [caption, setCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const capturedUrlRef = useRef<string | null>(null);

  const stopStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (targetMode: MomentCaptureMode, targetFacing: 'user' | 'environment') => {
      stopStream();
      setCameraError('');
      setCameraReady(false);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Camera access is not available in this browser. You can choose a file from your gallery instead.');
        return;
      }

      let stream: MediaStream | null = null;
      try {
        onSuspendAutoLock?.();
        if (targetMode === 'video') {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: targetFacing, width: { ideal: 720 }, height: { ideal: 960 } },
              audio: true,
            });
          } catch {
            // Fall back to video-only if microphone permission is declined or unavailable
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode: targetFacing, width: { ideal: 720 }, height: { ideal: 960 } },
              audio: false,
            });
          }
        } else {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: targetFacing, width: { ideal: 640 }, height: { ideal: 800 } },
            audio: false,
          });
        }
      } catch {
        setCameraError('Camera permission was denied or no camera was found. Use "Choose from gallery" below.');
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          // autoplay fallback
        }
        setCameraReady(true);
      }
    },
    [stopStream, onSuspendAutoLock]
  );

  // Start / restart camera when viewing live viewfinder
  useEffect(() => {
    if (!captured) {
      void startCamera(mode, facingMode);
    } else {
      stopStream();
    }
    return () => {
      stopStream();
    };
  }, [captured, mode, facingMode, startCamera, stopStream]);

  // Clean up preview object URL & pending uploads on unmount
  useEffect(() => {
    return () => {
      uploadAbortRef.current?.abort();
      if (capturedUrlRef.current) {
        URL.revokeObjectURL(capturedUrlRef.current);
      }
    };
  }, []);

  const setCapturedMedia = (media: CapturedMedia | null) => {
    if (capturedUrlRef.current) {
      URL.revokeObjectURL(capturedUrlRef.current);
      capturedUrlRef.current = null;
    }
    if (media) {
      capturedUrlRef.current = media.previewUrl;
    }
    setCaptured(media);
    setUploadError('');
    setUploadProgress(0);
    setPreviewMuted(true);
  };

  const finishVideoRecording = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setIsRecording(false);
    setRecordProgress(0);
  }, []);

  const handleStartVideo = () => {
    if (!streamRef.current || isRecording) return;
    setCameraError('');

    if (typeof MediaRecorder === 'undefined') {
      setCameraError('Video recording is not supported on this device. Use "Choose from gallery" below.');
      return;
    }

    const mimeType = pickSupportedRecorderMimeType((m) => MediaRecorder.isTypeSupported(m));
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);
    } catch {
      setCameraError('Could not start video recorder. Try "Choose from gallery" below.');
      return;
    }

    chunksRef.current = [];
    const startedAt = performance.now();

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const actualMime = recorder.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunksRef.current, { type: actualMime });
      const ext = getRecorderFileExtension(actualMime);
      const elapsedSec = Math.max(0.5, Math.min(3, Number(((performance.now() - startedAt) / 1000).toFixed(1))));
      const file = new File([blob], `moment-${Date.now()}.${ext}`, { type: actualMime });
      const previewUrl = URL.createObjectURL(blob);
      setCapturedMedia({ file, previewUrl, type: 'video', duration: elapsedSec });
      setIsRecording(false);
      setRecordProgress(0);
    };

    recorderRef.current = recorder;
    recorder.start(100);
    setIsRecording(true);
    setRecordProgress(0);

    const tick = () => {
      const elapsed = performance.now() - startedAt;
      const pct = Math.min(1, elapsed / MOMENT_VIDEO_DURATION_MS);
      setRecordProgress(pct);
      if (pct < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);

    stopTimerRef.current = window.setTimeout(() => {
      finishVideoRecording();
    }, MOMENT_VIDEO_DURATION_MS);
  };

  const handleCaptureGifBurst = () => {
    if (!videoRef.current || !cameraReady || isCapturingGif) return;
    setIsCapturingGif(true);
    setGifFrameCount(0);
    setCameraError('');

    const frames: GifFrame[] = [];
    const mirror = facingMode === 'user';

    const captureNext = () => {
      const vid = videoRef.current;
      if (!vid) {
        setIsCapturingGif(false);
        return;
      }

      try {
        // Subtle shutter flash
        setShutterFlash(true);
        window.setTimeout(() => setShutterFlash(false), 110);

        const frame = captureVideoFrame(vid, 360, 450, mirror);
        frames.push(frame);
        setGifFrameCount(frames.length);
      } catch {
        setIsCapturingGif(false);
        setCameraError('Could not capture GIF frames. Try "Choose from gallery" below.');
        return;
      }

      if (frames.length >= MOMENT_GIF_FRAME_COUNT) {
        try {
          const gifBlob = encodeFramesToGif(frames, MOMENT_GIF_FRAME_DELAY_MS);
          const file = new File([gifBlob], `moment-${Date.now()}.gif`, { type: 'image/gif' });
          const previewUrl = URL.createObjectURL(gifBlob);
          setCapturedMedia({ file, previewUrl, type: 'gif' });
        } catch {
          setCameraError('Failed to encode animated GIF. Please try again.');
        } finally {
          setIsCapturingGif(false);
          setGifFrameCount(0);
        }
      } else {
        burstTimerRef.current = window.setTimeout(captureNext, MOMENT_GIF_INTERVAL_MS);
      }
    };

    captureNext();
  };

  const handleGalleryFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCameraError('');
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setCameraError('Choose a valid photo, GIF, or short video file.');
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setCapturedMedia({
      file,
      previewUrl,
      type: isVideo ? 'video' : 'gif',
      duration: isVideo ? 3 : undefined,
    });
  };

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    if (!captured || isUploading) return;

    setIsUploading(true);
    setUploadError('');
    setUploadProgress(0);

    const controller = new AbortController();
    uploadAbortRef.current = controller;

    try {
      const uploaded = await uploadToCloudinary(
        captured.file,
        (pct) => setUploadProgress(pct),
        controller.signal
      );

      const now = new Date();
      await onAddMoment({
        secure_url: uploaded.secure_url,
        public_id: uploaded.public_id,
        type: uploaded.type === 'video' ? 'video' : 'gif',
        caption: caption.trim(),
        uploadedBy: user.displayName || 'You',
        uploadedByUid: user.uid,
        timestamp: now.toISOString(),
        dateKey: getLocalDateKey(now),
        duration:
          uploaded.type === 'video'
            ? Number((uploaded.duration || captured.duration || 3).toFixed(1))
            : undefined,
        likedBy: [],
        source: 'cloudinary',
      });

      onClose();
    } catch (err) {
      if (!controller.signal.aborted) {
        setUploadError(
          (err as Error)?.message ||
            'Upload failed. Check your connection and ensure the calc_vault Cloudinary preset is unsigned.'
        );
      }
    } finally {
      uploadAbortRef.current = null;
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (isUploading) {
      uploadAbortRef.current?.abort();
    }
    stopStream();
    onClose();
  };

  // SVG circular progress ring geometry around shutter button
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - recordProgress);
  const remainingSec = Math.max(0, (MOMENT_VIDEO_DURATION_MS * (1 - recordProgress)) / 1000).toFixed(1);

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col bg-[#0D0D0F] text-[#FFF1F2] animate-[fadeIn_160ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-label="Capture moment check-in"
      data-testid="moment-capture-sheet"
    >
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-3">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close camera"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#544249] bg-[#1E1926]/90 text-[#FFF1F2] hover:bg-[#4F2039]"
        >
          <X className="h-5 w-5" />
        </button>

        {!captured ? (
          <div className="flex items-center gap-1 rounded-full border border-[#3D2C33] bg-[#1E1926] p-1">
            <button
              type="button"
              disabled={isRecording || isCapturingGif}
              onClick={() => setMode('video')}
              className={`min-h-[34px] cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-colors ${
                mode === 'video' ? 'bg-[#F472B6] text-[#3D0026]' : 'text-[#D8C7D1]'
              }`}
            >
              3s Video
            </button>
            <button
              type="button"
              disabled={isRecording || isCapturingGif}
              onClick={() => setMode('gif')}
              className={`min-h-[34px] cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-colors ${
                mode === 'gif' ? 'bg-[#F472B6] text-[#3D0026]' : 'text-[#D8C7D1]'
              }`}
            >
              GIF Selfie
            </button>
          </div>
        ) : (
          <span className="rounded-full border border-[#3D2C33] bg-[#1E1926] px-3.5 py-1.5 text-xs font-medium text-[#F7B3D1]">
            Preview · {captured.type === 'video' ? '3s Clip' : 'GIF Selfie'}
          </span>
        )}

        {!captured ? (
          <button
            type="button"
            disabled={isRecording || isCapturingGif}
            onClick={() => setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))}
            aria-label="Flip camera"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#3D2C33] bg-[#1E1926]/90 text-[#FFF1F2] hover:bg-[#4F2039] disabled:opacity-40"
          >
            <SwitchCamera className="h-4.5 w-4.5" />
          </button>
        ) : (
          <span className="h-10 w-10 shrink-0" aria-hidden="true" />
        )}
      </header>

      {/* Main Viewfinder or Preview Stage */}
      <div className="relative mx-4 flex-1 overflow-hidden rounded-[28px] border border-[#3D2C33] bg-[#141118]">
        {!captured ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
            />

            {/* Shutter flash for GIF burst */}
            {shutterFlash && (
              <div className="pointer-events-none absolute inset-0 bg-white/75 transition-opacity duration-100" />
            )}

            {/* Live countdown / burst frame status */}
            {isRecording && (
              <div className="absolute left-1/2 top-4 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#141118]/85 px-3.5 py-1.5 font-mono text-xs font-semibold text-[#FFF1F2] backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#F87171]" />
                {remainingSec}s left
              </div>
            )}

            {isCapturingGif && (
              <div className="absolute left-1/2 top-4 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#141118]/85 px-3.5 py-1.5 backdrop-blur-md">
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: MOMENT_GIF_FRAME_COUNT }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-full transition-colors ${
                        i < gifFrameCount ? 'bg-[#F472B6]' : 'bg-[#544249]'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono text-xs font-medium text-[#FFF1F2] tabular-nums">
                  {gifFrameCount}/{MOMENT_GIF_FRAME_COUNT}
                </span>
              </div>
            )}

            {/* Camera unavailable / denied fallback overlay */}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#141118]/95 px-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#4F2039] text-[#F472B6]">
                  <Camera className="h-6 w-6" />
                </div>
                <p className="mt-4 font-display text-xl font-semibold text-[#FFF1F2]">
                  Camera unavailable
                </p>
                <p className="mt-1.5 max-w-[260px] text-[13px] leading-relaxed text-[#D8C7D1]">
                  {cameraError}
                </p>
                <div className="mt-5 flex flex-col gap-2.5 w-full max-w-[220px]">
                  <button
                    type="button"
                    onClick={() => {
                      onSuspendAutoLock?.();
                      fileInputRef.current?.click();
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F472B6] px-4 text-xs font-semibold text-[#3D0026]"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Choose from gallery
                  </button>
                  <button
                    type="button"
                    onClick={() => void startCamera(mode, facingMode)}
                    className="min-h-[40px] cursor-pointer rounded-full border border-[#544249] bg-[#1E1926] px-4 text-xs font-medium text-[#FFF1F2]"
                  >
                    Try camera again
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="relative h-full w-full">
            {captured.type === 'video' ? (
              <>
                <video
                  src={captured.previewUrl}
                  autoPlay
                  loop
                  muted={previewMuted}
                  playsInline
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPreviewMuted((prev) => !prev)}
                  aria-label={previewMuted ? 'Unmute preview' : 'Mute preview'}
                  className="absolute bottom-3 right-3 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#141118]/80 text-[#FFF1F2] backdrop-blur-md"
                >
                  {previewMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </>
            ) : (
              <img
                src={captured.previewUrl}
                alt="Captured GIF selfie preview"
                className="h-full w-full object-cover"
              />
            )}

            <span className="absolute left-3 top-3 rounded-full bg-[#141118]/80 px-2.5 py-1 font-mono text-[11px] font-medium text-[#FFF1F2] backdrop-blur-md">
              {captured.type === 'video' ? '3s Loop' : 'GIF'}
            </span>
          </div>
        )}
      </div>

      {/* Hidden gallery fallback input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={mode === 'video' ? 'video/*' : 'image/*'}
        onChange={handleGalleryFile}
        className="sr-only"
        data-testid="moment-gallery-input"
        aria-label="Choose photo or video from gallery"
      />

      {/* Bottom Controls */}
      {!captured ? (
        <div className="shrink-0 px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]">
          <div className="flex items-center justify-between gap-4">
            {/* Gallery fallback button */}
            <button
              type="button"
              disabled={isRecording || isCapturingGif}
              onClick={() => {
                onSuspendAutoLock?.();
                fileInputRef.current?.click();
              }}
              className="flex min-h-[44px] w-[108px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#3D2C33] bg-[#1E1926] px-2 text-[11px] font-medium text-[#D8C7D1] hover:bg-[#282133] hover:text-[#FFF1F2] disabled:opacity-40"
            >
              <FolderOpen className="h-4 w-4 text-[#F472B6]" />
              Gallery
            </button>

            {/* Shutter button with circular 3s progress ring */}
            <div className="relative flex h-[86px] w-[86px] items-center justify-center">
              <svg className="h-[86px] w-[86px] -rotate-90" viewBox="0 0 86 86" aria-hidden="true">
                <circle
                  cx="43"
                  cy="43"
                  r={ringRadius}
                  fill="none"
                  stroke="#3D2C33"
                  strokeWidth="4"
                />
                {isRecording && (
                  <circle
                    cx="43"
                    cy="43"
                    r={ringRadius}
                    fill="none"
                    stroke="#F472B6"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                )}
              </svg>
              <button
                type="button"
                disabled={!cameraReady || isCapturingGif}
                onClick={() => {
                  if (mode === 'video') {
                    if (isRecording) finishVideoRecording();
                    else handleStartVideo();
                  } else {
                    handleCaptureGifBurst();
                  }
                }}
                aria-label={
                  mode === 'video'
                    ? isRecording
                      ? 'Stop recording'
                      : 'Record 3-second video'
                    : 'Capture GIF selfie burst'
                }
                data-testid="moment-shutter-button"
                className={`absolute flex h-16 w-16 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-40 ${
                  isRecording
                    ? 'bg-[#F87171]'
                    : 'bg-[#F472B6] hover:bg-[#F7B3D1]'
                }`}
              >
                {isRecording ? (
                  <span className="h-5 w-5 rounded-[5px] bg-[#450A0A]" />
                ) : isCapturingGif ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#3D0026]" />
                ) : (
                  <span className="h-12 w-12 rounded-full border-2 border-[#3D0026]/25" />
                )}
              </button>
            </div>

            <div className="flex w-[108px] flex-col items-center justify-center text-center text-[11px] text-[#D8C7D1]/80">
              {mode === 'video' ? 'Auto-stops\nat 3.0s' : '4-frame\nGIF burst'}
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSend(e)}
          className="shrink-0 space-y-3 px-4 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]"
        >
          <input
            type="text"
            value={caption}
            disabled={isUploading}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a quick 1-line note... (optional)"
            aria-label="Moment caption"
            maxLength={120}
            data-testid="moment-caption-input"
            className="min-h-[44px] w-full rounded-full border border-[#3D2C33] bg-[#1E1926] px-4 text-sm text-[#FFF1F2] placeholder:text-[#D8C7D1]/50 focus:border-[#F472B6] focus:outline-none"
          />

          {isUploading && (
            <div className="space-y-1.5" data-testid="moment-upload-progress">
              <div className="flex items-center justify-between text-xs text-[#F7B3D1]">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#F472B6]" />
                  Uploading to cloud vault...
                </span>
                <span className="font-mono tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E1926]">
                <div
                  className="h-full rounded-full bg-[#F472B6] transition-[width] duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {uploadError && (
            <p className="rounded-xl bg-[#F87171]/15 px-3.5 py-2 text-xs font-medium text-[#F87171]" role="alert">
              {uploadError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => setCapturedMedia(null)}
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#544249] bg-[#1E1926] px-4 text-sm font-medium text-[#FFF1F2] disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Retake
            </button>
            <button
              type="submit"
              disabled={isUploading}
              data-testid="moment-send-button"
              className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#F472B6] px-4 text-sm font-semibold text-[#3D0026] transition-transform active:scale-95 disabled:opacity-60"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
