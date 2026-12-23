import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { decryptBlobChunked } from '../lib/crypto';
import {
  formatBytes,
  formatDateBn,
  formatDuration,
  triggerBlobDownload,
} from '../lib/mediaUtils';
import { getVaultBlob } from '../lib/vaultDb';
import type { GalleryItem } from '../types';

interface MediaViewerProps {
  items: GalleryItem[];
  activeIndex: number | null;
  dek: CryptoKey;
  onClose: () => void;
  onChangeIndex: (idx: number) => void;
  onRequestDelete: (item: GalleryItem) => void;
}

export const MediaViewer: React.FC<MediaViewerProps> = ({
  items,
  activeIndex,
  dek,
  onClose,
  onChangeIndex,
  onRequestDelete,
}) => {
  const item = activeIndex !== null ? items[activeIndex] ?? null : null;
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [plainBlob, setPlainBlob] = useState<Blob | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  useEffect(() => {
    if (!item) {
      setMediaUrl(null);
      setPlainBlob(null);
      setError(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    const loadFullMedia = async () => {
      setLoading(true);
      setError(null);
      setProgress(0);
      setPlainBlob(null);
      setMediaUrl(null);

      try {
        const encBlob = await getVaultBlob(item.id);
        if (!encBlob) {
          throw new Error('ফাইলটি ভল্টে পাওয়া যায়নি');
        }
        const decrypted = await decryptBlobChunked(
          dek,
          encBlob,
          item.mime,
          (pct) => {
            if (!cancelled) setProgress(pct);
          }
        );
        if (cancelled) return;
        objectUrl = URL.createObjectURL(decrypted);
        setPlainBlob(decrypted);
        setMediaUrl(objectUrl);
      } catch {
        if (!cancelled) {
          setError('ফাইল ডিক্রিপ্ট করতে সমস্যা হয়েছে।');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadFullMedia();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item?.id, item?.mime, dek]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && activeIndex < items.length - 1) {
        onChangeIndex(activeIndex + 1);
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, items.length, onChangeIndex, onClose]);

  if (!item || activeIndex === null) return null;

  const canPrev = activeIndex > 0;
  const canNext = activeIndex < items.length - 1;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchEndX.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || touchEndX.current === null) return;
    const delta = touchStartX.current - touchEndX.current;
    if (Math.abs(delta) > 55) {
      if (delta > 0 && canNext) {
        onChangeIndex(activeIndex + 1);
      } else if (delta < 0 && canPrev) {
        onChangeIndex(activeIndex - 1);
      }
    }
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      if (plainBlob) {
        triggerBlobDownload(plainBlob, item.name);
      } else {
        const encBlob = await getVaultBlob(item.id);
        if (!encBlob) return;
        const decrypted = await decryptBlobChunked(dek, encBlob, item.mime);
        triggerBlobDownload(decrypted, item.name);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-black flex flex-col pt-safe pb-safe animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      {/* Top viewer header */}
      <div className="flex items-center justify-between gap-3 px-3 sm:px-5 h-14 bg-black/80 border-b border-white/[0.08] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] -ml-1 rounded-full flex items-center justify-center text-slate-200 hover:bg-white/[0.1] transition"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{item.name}</p>
            <p className="text-[11px] text-slate-400 truncate font-mono-data">
              {activeIndex + 1}/{items.length} · {formatBytes(item.size)} ·{' '}
              {formatDateBn(item.createdAt)}
              {item.kind === 'video' && item.duration > 0
                ? ` · ${formatDuration(item.duration)}`
                : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Main media stage with swipe support */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden select-none"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {canPrev && (
          <button
            type="button"
            onClick={() => onChangeIndex(activeIndex - 1)}
            aria-label="আগের ফাইল"
            className="hidden sm:flex absolute left-4 z-10 w-11 h-11 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 items-center justify-center text-white transition"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center text-center px-6">
            <Loader2 className="w-8 h-8 text-blue-400 animate-spin mb-3" />
            <p className="text-sm text-slate-300">ডিক্রিপ্ট হচ্ছে…</p>
            {progress > 0 && progress < 100 && (
              <div className="w-48 h-1.5 rounded-full bg-white/10 mt-3 overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>
        ) : error ? (
          <p className="text-sm text-red-400 px-6 text-center">{error}</p>
        ) : mediaUrl ? (
          item.kind === 'video' ? (
            <video
              key={item.id}
              src={mediaUrl}
              controls
              playsInline
              autoPlay
              className="max-h-full max-w-full w-auto h-auto outline-none bg-black"
            />
          ) : (
            <img
              key={item.id}
              src={mediaUrl}
              alt={item.name}
              draggable={false}
              className="max-h-full max-w-full object-contain"
            />
          )
        ) : null}

        {canNext && (
          <button
            type="button"
            onClick={() => onChangeIndex(activeIndex + 1)}
            aria-label="পরের ফাইল"
            className="hidden sm:flex absolute right-4 z-10 w-11 h-11 rounded-full bg-black/55 hover:bg-black/80 border border-white/15 items-center justify-center text-white transition"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom viewer controls */}
      <div className="shrink-0 bg-black/85 border-t border-white/[0.08] px-4 py-3 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleDownload}
          disabled={loading || downloading}
          className="h-11 px-5 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 transition active:scale-[0.98]"
        >
          {downloading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          <span>ফোনে সেভ করুন</span>
        </button>

        <button
          type="button"
          onClick={() => onRequestDelete(item)}
          className="h-11 px-5 rounded-2xl bg-white/[0.09] hover:bg-red-600/90 text-slate-100 hover:text-white text-sm font-medium inline-flex items-center gap-2 transition active:scale-[0.98]"
        >
          <Trash2 className="w-4 h-4" />
          <span>ডিলিট</span>
        </button>
      </div>
    </div>
  );
};
