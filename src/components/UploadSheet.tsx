import React, { useRef } from 'react';
import { FolderOpen, Images, X } from 'lucide-react';

interface UploadSheetProps {
  open: boolean;
  onClose: () => void;
  onPickStart: () => void;
  onFilesSelected: (files: FileList | null) => void;
}

export const UploadSheet: React.FC<UploadSheetProps> = ({
  open,
  onClose,
  onPickStart,
  onFilesSelected,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const fileManagerInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const triggerGallery = () => {
    onPickStart();
    galleryInputRef.current?.click();
  };

  const triggerFileManager = () => {
    onPickStart();
    fileManagerInputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFilesSelected(files);
      onClose();
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <button
        type="button"
        aria-label="বন্ধ করুন"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-sm animate-fade-in"
      />

      <div className="relative w-full max-w-md bg-[#12141A] border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl p-5 pb-safe animate-slide-up">
        <div
          aria-hidden="true"
          className="sm:hidden w-10 h-1.5 rounded-full bg-white/15 mx-auto mb-4"
        />

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white">ফাইল আপলোড করুন</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          একসাথে একাধিক ছবি ও ভিডিও নির্বাচন করতে পারবেন। প্রতিটি ফাইল মূল কোয়ালিটিতে AES-256 দিয়ে এনক্রিপ্ট করে সংরক্ষণ করা হবে।
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={triggerGallery}
            className="w-full min-h-[64px] px-4 rounded-2xl bg-[#181B23] hover:bg-[#1F232D] border border-white/[0.07] flex items-center gap-3.5 text-left transition active:scale-[0.98]"
          >
            <div className="w-11 h-11 rounded-xl bg-blue-600/15 flex items-center justify-center shrink-0">
              <Images className="w-5 h-5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">মোবাইল গ্যালারি</p>
              <p className="text-xs text-slate-400">
                ক্যামেরা ও গ্যালারি থেকে ছবি বা ভিডিও বেছে নিন
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={triggerFileManager}
            className="w-full min-h-[64px] px-4 rounded-2xl bg-[#181B23] hover:bg-[#1F232D] border border-white/[0.07] flex items-center gap-3.5 text-left transition active:scale-[0.98]"
          >
            <div className="w-11 h-11 rounded-xl bg-white/[0.07] flex items-center justify-center shrink-0">
              <FolderOpen className="w-5 h-5 text-slate-200" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">ফাইল ম্যানেজার</p>
              <p className="text-xs text-slate-400">
                ফোন মেমোরি বা ডাউনলোড ফোল্ডার থেকে ফাইল নিন
              </p>
            </div>
          </button>
        </div>

        {/* Hidden multi-file inputs */}
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={handleChange}
        />
        <input
          ref={fileManagerInputRef}
          type="file"
          accept="image/*,video/*,.jpg,.jpeg,.png,.webp,.gif,.heic,.bmp,.avif,.mp4,.mov,.mkv,.webm,.m4v,.3gp,.avi"
          multiple
          className="hidden"
          onChange={handleChange}
        />
      </div>
    </div>
  );
};
