import React from 'react';
import { Check, Film, Image as ImageIcon, Play, Plus } from 'lucide-react';
import { formatDuration } from '../lib/mediaUtils';
import type { GalleryItem, MediaFilter } from '../types';

interface MediaGridProps {
  items: GalleryItem[];
  filter: MediaFilter;
  selectionMode: boolean;
  selectedIds: Set<string>;
  onOpenItem: (item: GalleryItem) => void;
  onToggleSelect: (id: string) => void;
  onOpenUpload: () => void;
}

export const MediaGrid: React.FC<MediaGridProps> = ({
  items,
  filter,
  selectionMode,
  selectedIds,
  onOpenItem,
  onToggleSelect,
  onOpenUpload,
}) => {
  if (items.length === 0) {
    const emptyTitle =
      filter === 'photo'
        ? 'এখনো কোনো ছবি নেই'
        : filter === 'video'
        ? 'এখনো কোনো ভিডিও নেই'
        : 'আপনার ভল্ট এখন ফাঁকা';

    const emptyDesc =
      filter === 'photo'
        ? 'নিচের (+) বাটনে ট্যাপ করে মোবাইল গ্যালারি বা ফাইল ম্যানেজার থেকে ছবি যোগ করুন।'
        : filter === 'video'
        ? 'নিচের (+) বাটনে ট্যাপ করে নিরাপদে ভিডিও সংরক্ষণ করুন।'
        : 'ফোনের গ্যালারির কোনো ফাইল এখানে অটো দেখানো হয় না। শুধু আপনার আপলোড করা ছবি ও ভিডিও এনক্রিপ্টেড অবস্থায় এখানে থাকবে।';

    return (
      <div className="flex flex-col items-center justify-center text-center py-20 px-6 animate-fade-in">
        <div className="w-16 h-16 rounded-3xl bg-[#12141A] border border-white/[0.08] flex items-center justify-center mb-5">
          {filter === 'video' ? (
            <Film className="w-7 h-7 text-slate-400" />
          ) : (
            <ImageIcon className="w-7 h-7 text-slate-400" />
          )}
        </div>
        <h2 className="text-lg font-semibold text-white mb-2">{emptyTitle}</h2>
        <p className="text-sm text-slate-400 max-w-sm leading-relaxed mb-6">
          {emptyDesc}
        </p>
        <button
          type="button"
          onClick={onOpenUpload}
          className="h-12 px-6 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium inline-flex items-center gap-2 transition active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span>ছবি বা ভিডিও আপলোড করুন</span>
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-1.5 sm:gap-2.5 animate-fade-in">
      {items.map((item) => {
        const isSelected = selectedIds.has(item.id);
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => (selectionMode ? onToggleSelect(item.id) : onOpenItem(item))}
            aria-label={item.name}
            className={`group relative aspect-square w-full overflow-hidden rounded-xl sm:rounded-2xl bg-[#12141A] border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-[0.97] ${
              isSelected
                ? 'border-blue-500 ring-2 ring-blue-500/40'
                : 'border-white/[0.06] hover:border-white/[0.16]'
            }`}
          >
            {item.thumbUrl ? (
              <img
                src={item.thumbUrl}
                alt={item.name}
                loading="lazy"
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-transform duration-200 ${
                  isSelected ? 'scale-95 opacity-80' : 'group-hover:scale-[1.03]'
                }`}
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center bg-[#151821] text-slate-400 p-2">
                {item.kind === 'video' ? (
                  <Film className="w-7 h-7 mb-1.5 text-slate-500" />
                ) : (
                  <ImageIcon className="w-7 h-7 mb-1.5 text-slate-500" />
                )}
                <span className="text-[11px] text-slate-500 line-clamp-1 max-w-full">
                  {item.name}
                </span>
              </div>
            )}

            {/* Video indicator & duration scrim */}
            {item.kind === 'video' && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-end justify-between px-2 pb-1.5">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-black/55 backdrop-blur-sm text-white">
                  <Play className="w-3 h-3 fill-white ml-0.5" />
                </span>
                <span className="text-[11px] font-mono-data font-medium text-white drop-shadow">
                  {formatDuration(item.duration)}
                </span>
              </div>
            )}

            {/* Selection mode checkbox */}
            {selectionMode && (
              <div
                className={`absolute top-2 right-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition ${
                  isSelected
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-black/45 border-white/70'
                }`}
              >
                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
