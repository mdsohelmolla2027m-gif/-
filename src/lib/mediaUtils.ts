import type { MediaKind } from '../types';

export function detectMediaKind(file: File): MediaKind | null {
  if (file.type.startsWith('image/')) return 'photo';
  if (file.type.startsWith('video/')) return 'video';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'bmp', 'avif'].includes(ext)) {
    return 'photo';
  }
  if (['mp4', 'mov', 'webm', 'mkv', 'm4v', '3gp', 'avi', 'ogg'].includes(ext)) {
    return 'video';
  }
  return null;
}

export function inferMimeType(file: File, kind: MediaKind): string {
  if (file.type && (file.type.startsWith('image/') || file.type.startsWith('video/'))) {
    return file.type;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    heic: 'image/heic',
    bmp: 'image/bmp',
    avif: 'image/avif',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    mkv: 'video/x-matroska',
    m4v: 'video/x-m4v',
    '3gp': 'video/3gpp',
    avi: 'video/x-msvideo',
  };
  return map[ext] ?? (kind === 'video' ? 'video/mp4' : 'image/jpeg');
}

export async function generatePhotoThumbnail(
  file: File
): Promise<{ thumbBytes: ArrayBuffer | null; width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 0;
      const height = img.naturalHeight || 0;
      const maxEdge = 520;
      let tw = width;
      let th = height;
      if (tw > maxEdge || th > maxEdge) {
        if (tw >= th) {
          th = Math.round((th / tw) * maxEdge);
          tw = maxEdge;
        } else {
          tw = Math.round((tw / th) * maxEdge);
          th = maxEdge;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, tw);
      canvas.height = Math.max(1, th);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve({ thumbBytes: null, width, height });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        async (blob) => {
          URL.revokeObjectURL(url);
          if (!blob) {
            resolve({ thumbBytes: null, width, height });
            return;
          }
          resolve({
            thumbBytes: await blob.arrayBuffer(),
            width,
            height,
          });
        },
        'image/jpeg',
        0.78
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ thumbBytes: null, width: 0, height: 0 });
    };
    img.src = url;
  });
}

export async function generateVideoThumbnail(
  file: File
): Promise<{
  thumbBytes: ArrayBuffer | null;
  width: number;
  height: number;
  duration: number;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;

    const finish = (
      thumbBytes: ArrayBuffer | null,
      width: number,
      height: number,
      duration: number
    ) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve({ thumbBytes, width, height, duration });
    };

    const timer = window.setTimeout(() => {
      finish(
        null,
        video.videoWidth || 0,
        video.videoHeight || 0,
        Number.isFinite(video.duration) ? video.duration : 0
      );
    }, 6000);

    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    video.onloadedmetadata = () => {
      const target =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.min(1, video.duration / 3)
          : 0.1;
      try {
        video.currentTime = target;
      } catch {
        finish(null, video.videoWidth || 0, video.videoHeight || 0, video.duration || 0);
      }
    };

    video.onseeked = () => {
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      if (width === 0 || height === 0) {
        finish(null, width, height, duration);
        return;
      }
      const maxEdge = 520;
      let tw = width;
      let th = height;
      if (tw > maxEdge || th > maxEdge) {
        if (tw >= th) {
          th = Math.round((th / tw) * maxEdge);
          tw = maxEdge;
        } else {
          tw = Math.round((tw / th) * maxEdge);
          th = maxEdge;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, tw);
      canvas.height = Math.max(1, th);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        finish(null, width, height, duration);
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        async (blob) => {
          finish(blob ? await blob.arrayBuffer() : null, width, height, duration);
        },
        'image/jpeg',
        0.78
      );
    };

    video.onerror = () => {
      finish(null, 0, 0, 0);
    };

    video.src = url;
  });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDateBn(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toLocaleDateString();
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'vault-file';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
