import { CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET } from '../firebase.js';

export interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  type: 'image' | 'video';
  duration?: number;
  format?: string;
  bytes?: number;
  createdAt?: string;
}

export function getCloudinaryUploadEndpoint(): string {
  return `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;
}

/**
 * Uploads a photo or video file directly from the browser to Cloudinary
 * using the configured unsigned upload preset, reporting live upload progress.
 */
export function uploadToCloudinary(
  file: File,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<CloudinaryUploadResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Upload canceled.'));
      return;
    }

    const endpoint = getCloudinaryUploadEndpoint();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    const handleAbort = () => {
      xhr.abort();
      reject(new Error('Upload canceled.'));
    };

    if (signal) {
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener('abort', handleAbort);
      }
    };

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.max(0, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      cleanup();
      let payload: Record<string, unknown> | null = null;
      try {
        payload = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload) {
        const secureUrl = typeof payload.secure_url === 'string' ? payload.secure_url : '';
        const publicId = typeof payload.public_id === 'string' ? payload.public_id : '';
        if (!secureUrl || !publicId) {
          reject(new Error('Cloudinary returned an unexpected response without a file URL.'));
          return;
        }
        onProgress?.(100);
        const resourceType = payload.resource_type === 'video' ? 'video' : 'image';
        resolve({
          secure_url: secureUrl,
          public_id: publicId,
          type: resourceType,
          duration: typeof payload.duration === 'number' ? payload.duration : undefined,
          format: typeof payload.format === 'string' ? payload.format : undefined,
          bytes: typeof payload.bytes === 'number' ? payload.bytes : undefined,
          createdAt: typeof payload.created_at === 'string' ? payload.created_at : undefined,
        });
        return;
      }

      const cloudErr =
        (payload?.error as { message?: string } | undefined)?.message ||
        `Upload failed (HTTP ${xhr.status}). Check that "${CLOUDINARY_UPLOAD_PRESET}" is an unsigned upload preset.`;
      reject(new Error(cloudErr));
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error while uploading to Cloudinary. Check your connection and try again.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error('Upload canceled.'));
    };

    xhr.send(formData);
  });
}
