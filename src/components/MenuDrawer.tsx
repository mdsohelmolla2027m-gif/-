import React, { useState } from 'react';
import {
  Download,
  Film,
  HardDrive,
  Home,
  Image as ImageIcon,
  Info,
  KeyRound,
  Lock,
  Upload,
  X,
} from 'lucide-react';
import type { ActiveView } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MenuDrawerProps {
  open: boolean;
  activeView: ActiveView;
  onClose: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenUpload: () => void;
  onLock: () => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  open,
  activeView,
  onClose,
  onNavigate,
  onOpenUpload,
  onLock,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!open) return null;

  const menuItems: Array<{
    id: ActiveView | 'upload-action' | 'lock-action';
    label: string;
    icon: React.FC<{ className?: string }>;
    danger?: boolean;
  }> = [
    { id: 'home', label: 'Home (হোম)', icon: Home },
    { id: 'photos', label: 'All Photos (সকল ছবি)', icon: ImageIcon },
    { id: 'videos', label: 'All Videos (সকল ভিডিও)', icon: Film },
    { id: 'upload-action', label: 'Upload Files (ফাইল আপলোড)', icon: Upload },
    { id: 'change-password', label: 'Change Password (পাসওয়ার্ড পরিবর্তন)', icon: KeyRound },
    { id: 'storage', label: 'Storage Information (স্টোরেজ তথ্য)', icon: HardDrive },
    { id: 'about', label: 'About App (অ্যাপ সম্পর্কে)', icon: Info },
    { id: 'lock-action', label: 'Lock App (অ্যাপ লক করুন)', icon: Lock, danger: true },
  ];

  const handleSelect = (id: string) => {
    onClose();
    if (id === 'upload-action') {
      onOpenUpload();
      return;
    }
    if (id === 'lock-action') {
      onLock();
      return;
    }
    onNavigate(id as ActiveView);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="মেনু বন্ধ করুন"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in"
      />
      <aside className="relative w-full max-w-[300px] h-full bg-[#12141A] border-l border-white/[0.08] flex flex-col pt-safe pb-safe animate-slide-in-right">
        <div className="flex items-center justify-between px-5 h-14 border-b border-white/[0.07]">
          <span className="font-display text-base font-semibold text-white">
            মেনু
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full min-h-[48px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition active:scale-[0.98] ${
                  item.danger
                    ? 'text-red-400 hover:bg-red-500/10 mt-2'
                    : isActive
                    ? 'bg-blue-600/15 text-blue-400'
                    : 'text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {!isInstalled && (isInstallable || isIOS) && (
          <div className="px-4 py-3 border-t border-white/[0.07]">
            {isInstallable ? (
              <button
                type="button"
                onClick={async () => {
                  await install();
                  onClose();
                }}
                className="w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium flex items-center justify-center gap-2 transition active:scale-[0.98]"
              >
                <Download className="w-4 h-4" />
                <span>ফোনে অ্যাপ ইনস্টল করুন</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowIOSGuide((s) => !s)}
                className="w-full h-11 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] text-slate-100 text-sm font-medium flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>iPhone-এ হোম স্ক্রিনে যোগ করুন</span>
              </button>
            )}
            {showIOSGuide && (
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Safari-তে <strong className="text-slate-200">Share</strong> বাটনে ট্যাপ করে{' '}
                <strong className="text-slate-200">Add to Home Screen</strong> নির্বাচন করুন।
              </p>
            )}
          </div>
        )}

        <div className="px-5 py-3 border-t border-white/[0.06] text-xs text-slate-500">
          গোপন ভল্ট · AES-256-GCM এনক্রিপ্টেড
        </div>
      </aside>
    </div>
  );
};
