import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { unwrapDEKWithPassphrase, wrapDEKWithPassphrase } from '../lib/crypto';
import { formatBytes } from '../lib/mediaUtils';
import type { StorageSummary, VaultKeyConfig } from '../types';

interface ChangePasswordPanelProps {
  config: VaultKeyConfig;
  dek: CryptoKey;
  recoveryMode: boolean;
  onPasswordChanged: (updated: VaultKeyConfig) => Promise<void>;
  onBack: () => void;
}

export const ChangePasswordPanel: React.FC<ChangePasswordPanelProps> = ({
  config,
  dek,
  recoveryMode,
  onPasswordChanged,
  onBack,
}) => {
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setSuccess(false);

    if (!recoveryMode) {
      if (!oldPass) {
        setError('পুরোনো পাসওয়ার্ড লিখুন।');
        return;
      }
      const verified = await unwrapDEKWithPassphrase(config.userEnvelope, oldPass);
      if (!verified) {
        setError('পুরোনো পাসওয়ার্ডটি সঠিক নয়।');
        return;
      }
    }

    if (newPass.length < 4) {
      setError('নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }
    if (newPass !== confirmPass) {
      setError('নতুন পাসওয়ার্ড ও নিশ্চিত পাসওয়ার্ড এক নয়।');
      return;
    }

    setBusy(true);
    try {
      const updatedUserEnvelope = await wrapDEKWithPassphrase(dek, newPass);
      const updated: VaultKeyConfig = {
        ...config,
        userEnvelope: updatedUserEnvelope,
      };
      await onPasswordChanged(updated);
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      setSuccess(true);
    } catch {
      setError('পাসওয়ার্ড পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-lg mx-auto animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white min-h-[44px] mb-4 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>গ্যালারিতে ফিরুন</span>
      </button>

      <div className="bg-[#12141A] border border-white/[0.07] rounded-3xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 flex items-center justify-center">
            <KeyRound className="w-5 h-5 text-blue-400" />
          </div>
          <h2 className="text-lg font-semibold text-white">
            {recoveryMode ? 'নতুন সাধারণ পাসওয়ার্ড সেট করুন' : 'পাসওয়ার্ড পরিবর্তন'}
          </h2>
        </div>
        <p className="text-sm text-slate-400 mb-6 leading-relaxed">
          {recoveryMode
            ? 'আপনি রিকভারি কী দিয়ে ভল্ট আনলক করেছেন। এখন নিজের একটি নতুন সাধারণ পাসওয়ার্ড সেট করতে পারেন।'
            : 'সাধারণ পাসওয়ার্ড পরিবর্তন করলেও আপনার সংরক্ষিত সব ছবি ও ভিডিও সম্পূর্ণ নিরাপদ ও অক্ষত থাকবে।'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!recoveryMode && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                পুরোনো পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  type={showOld ? 'text' : 'password'}
                  value={oldPass}
                  onChange={(e) => {
                    setOldPass(e.target.value);
                    setError(null);
                  }}
                  placeholder="বর্তমান পাসওয়ার্ড লিখুন"
                  autoComplete="current-password"
                  className="w-full h-12 rounded-2xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-4 pr-12 text-sm text-white placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => setShowOld((s) => !s)}
                  className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-200"
                  aria-label={showOld ? 'লুকান' : 'দেখান'}
                >
                  {showOld ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              নতুন পাসওয়ার্ড
            </label>
            <div className="relative">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPass}
                onChange={(e) => {
                  setNewPass(e.target.value);
                  setError(null);
                }}
                placeholder="কমপক্ষে ৪ অক্ষর"
                autoComplete="new-password"
                className="w-full h-12 rounded-2xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-4 pr-12 text-sm text-white placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowNew((s) => !s)}
                className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-200"
                aria-label={showNew ? 'লুকান' : 'দেখান'}
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              নতুন পাসওয়ার্ড নিশ্চিত করুন
            </label>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPass}
                onChange={(e) => {
                  setConfirmPass(e.target.value);
                  setError(null);
                }}
                placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                autoComplete="new-password"
                className="w-full h-12 rounded-2xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-4 pr-12 text-sm text-white placeholder:text-slate-600"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((s) => !s)}
                className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-200"
                aria-label={showConfirm ? 'লুকান' : 'দেখান'}
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-2.5 text-xs text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-medium transition active:scale-[0.98]"
          >
            {busy ? 'আপডেট হচ্ছে…' : 'পাসওয়ার্ড সংরক্ষণ করুন'}
          </button>
        </form>
      </div>
    </section>
  );
};

interface StoragePanelProps {
  stats: StorageSummary;
  onBack: () => void;
}

export const StoragePanel: React.FC<StoragePanelProps> = ({ stats, onBack }) => {
  const usagePercent =
    stats.quotaBytes && stats.usageBytes
      ? Math.min(100, Math.round((stats.usageBytes / stats.quotaBytes) * 1000) / 10)
      : null;

  return (
    <section className="max-w-xl mx-auto animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white min-h-[44px] mb-4 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>গ্যালারিতে ফিরুন</span>
      </button>

      <div className="bg-[#12141A] border border-white/[0.07] rounded-3xl p-6 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 flex items-center justify-center">
            <HardDrive className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">স্টোরেজ তথ্য</h2>
            <p className="text-xs text-slate-400">IndexedDB এনক্রিপ্টেড ভল্ট ব্যবহার</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-white/[0.07]">
          <div>
            <p className="text-xs text-slate-400">মোট ফাইল</p>
            <p className="text-2xl font-semibold text-white font-mono-data mt-1">
              {stats.totalFiles}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">ছবি ({stats.photoCount})</p>
            <p className="text-xl font-semibold text-white font-mono-data mt-1">
              {formatBytes(stats.photoBytes)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-400">ভিডিও ({stats.videoCount})</p>
            <p className="text-xl font-semibold text-white font-mono-data mt-1">
              {formatBytes(stats.videoBytes)}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">মূল ফাইলের মোট আকার</span>
            <span className="text-white font-mono-data font-medium">
              {formatBytes(stats.vaultBytes)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-300">এনক্রিপ্টেড স্টোরেজ (IndexedDB)</span>
            <span className="text-white font-mono-data font-medium">
              {formatBytes(stats.encryptedBytes)}
            </span>
          </div>
          {stats.quotaBytes !== null && stats.usageBytes !== null && (
            <div className="pt-2">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>ব্রাউজার স্টোরেজ ব্যবহৃত</span>
                <span className="font-mono-data">
                  {formatBytes(stats.usageBytes)} / {formatBytes(stats.quotaBytes)}
                  {usagePercent !== null ? ` (${usagePercent}%)` : ''}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full bg-blue-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(2, usagePercent ?? 0)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

interface AboutPanelProps {
  onDownloadStandaloneHtml: () => void;
  onBack: () => void;
}

export const AboutPanel: React.FC<AboutPanelProps> = ({
  onDownloadStandaloneHtml,
  onBack,
}) => {
  return (
    <section className="max-w-xl mx-auto animate-fade-in">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white min-h-[44px] mb-4 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>গ্যালারিতে ফিরুন</span>
      </button>

      <div className="bg-[#12141A] border border-white/[0.07] rounded-3xl p-6 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-600/15 flex items-center justify-center">
            <Lock className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">গোপন ভল্ট</h2>
            <p className="text-xs text-slate-400">
              অফলাইন ফটো ও ভিডিও ভল্ট · Web Crypto + IndexedDB
            </p>
          </div>
        </div>

        <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
            <p>
              প্রতিটি ছবি, ভিডিও, থাম্বনেইল ও ফাইলের নাম <span className="text-white font-medium">AES-256-GCM</span> দিয়ে ৪MB চাঙ্কে এনক্রিপ্ট করে ব্রাউজারের IndexedDB-তে সংরক্ষিত থাকে।
            </p>
          </div>
          <div className="flex items-start gap-3">
            <KeyRound className="w-4 h-4 text-blue-400 shrink-0 mt-1" />
            <p>
              পাসওয়ার্ড কখনো Plain Text হিসেবে সংরক্ষণ করা হয় না। PBKDF2-SHA256 (310,000 রাউন্ড) দিয়ে এনভেলপ এনক্রিপশন ব্যবহার করে পাসওয়ার্ড ও অ্যাডমিন রিকভারি কী আলাদাভাবে সুরক্ষিত রাখা হয়।
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.07] space-y-3">
          <h3 className="text-sm font-semibold text-white">
            সিঙ্গেল HTML ফাইল হিসেবে ডাউনলোড
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            সম্পূর্ণ HTML, CSS ও JavaScript একটি মাত্র <code className="font-mono-data text-slate-300">gopon-vault.html</code> ফাইলে ডাউনলোড করে অফলাইনেও চালাতে পারবেন।
          </p>
          <button
            type="button"
            onClick={onDownloadStandaloneHtml}
            className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium flex items-center justify-center gap-2 transition active:scale-[0.98]"
          >
            <Download className="w-4 h-4" />
            <span>সিঙ্গেল index.html ডাউনলোড করুন</span>
          </button>
        </div>

        <div className="pt-4 border-t border-white/[0.07] text-xs text-slate-400 leading-relaxed space-y-1.5">
          <p className="text-slate-200 font-medium">ব্রাউজার/HTML অ্যাপের সীমাবদ্ধতা:</p>
          <p>
            • স্ক্রিনশট/স্ক্রিন-রেকর্ডিং ব্লক, ফোনের আসল গ্যালারি থেকে ফাইল অটো-হাইড, এবং ফিঙ্গারপ্রিন্ট হার্ডওয়্যার কীস্টোর কেবল Native App (Android/iOS) দিয়ে সম্ভব।
          </p>
          <p>
            • একাধিক ডিভাইসে নিরাপদ অ্যাডমিন রিকভারি বা কেন্দ্রীয় পাসওয়ার্ড রিসেটের জন্য একটি Backend API সার্ভার প্রয়োজন।
          </p>
        </div>
      </div>
    </section>
  );
};

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'ডিলিট করুন',
  busy = false,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="বাতিল করুন"
        onClick={onCancel}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-sm bg-[#12141A] border border-white/[0.1] rounded-3xl p-6 animate-scale-in"
      >
        <div className="w-11 h-11 rounded-2xl bg-red-500/15 flex items-center justify-center mb-4">
          <Trash2 className="w-5 h-5 text-red-400" />
        </div>
        <h3 className="text-base font-semibold text-white mb-1.5">{title}</h3>
        <p className="text-sm text-slate-400 leading-relaxed mb-6">{description}</p>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-11 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-sm font-medium text-slate-200 transition"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="h-11 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-sm font-medium text-white transition"
          >
            {busy ? 'ডিলিট হচ্ছে…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
