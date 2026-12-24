import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { MOMENT_GIF_FRAME_DELAY_MS } from './momentsLogic';

export interface GifFrame {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Encodes an array of RGBA canvas frames into a real looping animated GIF89a Blob
 * suitable for direct upload to Cloudinary's unsigned endpoint.
 */
export function encodeFramesToGif(
  frames: GifFrame[],
  delayMs: number = MOMENT_GIF_FRAME_DELAY_MS
): Blob {
  if (frames.length === 0) {
    throw new Error('No frames captured for GIF encoding.');
  }

  const encoder = GIFEncoder();
  const safeDelay = Math.max(100, Math.round(delayMs));

  frames.forEach((frame, idx) => {
    const palette = quantize(frame.data, 256);
    const index = applyPalette(frame.data, palette);
    encoder.writeFrame(index, frame.width, frame.height, {
      palette,
      delay: safeDelay,
      repeat: idx === 0 ? 0 : undefined, // 0 = loop infinitely
    });
  });

  encoder.finish();
  const rawBytes = encoder.bytes();
  // Copy into a standard ArrayBuffer-backed Uint8Array for Blob typing safety in TS 7
  const copied = new Uint8Array(rawBytes.byteLength);
  copied.set(rawBytes);
  return new Blob([copied], { type: 'image/gif' });
}

/**
 * Captures a cropped square/portrait frame from a live <video> element onto a canvas.
 */
export function captureVideoFrame(
  video: HTMLVideoElement,
  targetWidth = 360,
  targetHeight = 450,
  mirror = false
): GifFrame {
  const srcW = video.videoWidth || targetWidth;
  const srcH = video.videoHeight || targetHeight;
  const srcAspect = srcW / srcH;
  const dstAspect = targetWidth / targetHeight;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcAspect > dstAspect) {
    sw = srcH * dstAspect;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / dstAspect;
    sy = (srcH - sh) / 2;
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize canvas for frame capture.');
  }

  if (mirror) {
    ctx.translate(targetWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);

  return {
    data: imageData.data,
    width: targetWidth,
    height: targetHeight,
  };
}
