import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {
  generateDataEncryptionKey,
  generateRecoveryKey,
  normalizePasscodeForRecovery,
  unwrapDEKWithPassphrase,
  wrapDEKWithPassphrase,
} from '../lib/crypto';
import type { VaultKeyConfig } from '../types';

interface LockScreenProps {
  config: VaultKeyConfig | null;
  onUnlocked: (dek: CryptoKey, viaRecovery: boolean) => void;
  onSetupComplete: (config: VaultKeyConfig, dek: CryptoKey) => Promise<void>;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  config,
  onUnlocked,
  onSetupComplete,
}) => {
  const isSetup = config === null;

  // Unlock state
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSec, setCooldownSec] = useState(0);

  // Setup state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState<'auto' | 'custom'>('auto');
  const [customRecovery, setCustomRecovery] = useState('');
  const [showCustomRecovery, setShowCustomRecovery] = useState(false);

  // One-time recovery display step after setup
  const [pendingSetup, setPendingSetup] = useState<{
    recoveryKey: string;
    config: VaultKeyConfig;
    dek: CryptoKey;
  } | null>(null);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [ackRecovery, setAckRecovery] = useState(false);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setCooldownSec(0);
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownSec(left);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  const triggerError = (msg: string) => {
    setError(msg);
    setShakeKey((k) => k + 1);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config || busy) return;
    if (cooldownUntil > Date.now()) {
      triggerError(`অনুগ্রহ করে ${cooldownSec} সেকেন্ড অপেক্ষা করুন`);
      return;
    }
    if (!password) {
      triggerError('পাসওয়ার্ড লিখুন');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      // 1. Try normal user password envelope first
      const userDek = await unwrapDEKWithPassphrase(config.userEnvelope, password);
      if (userDek) {
        setPassword('');
        setFailedAttempts(0);
        onUnlocked(userDek, false);
        return;
      }

      // 2. Same input box also accepts the Admin Recovery Password/Key
      if (config.recoveryEnvelope) {
        const normalized = normalizePasscodeForRecovery(password);
        const recDek =
          (await unwrapDEKWithPassphrase(config.recoveryEnvelope, normalized)) ||
          (await unwrapDEKWithPassphrase(config.recoveryEnvelope, password));
        if (recDek) {
          setPassword('');
          setFailedAttempts(0);
          onUnlocked(recDek, true);
          return;
        }
      }

      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      if (nextFails >= 5) {
        const waitMs = Math.min(30000, (nextFails - 4) * 5000);
        setCooldownUntil(Date.now() + waitMs);
        triggerError(`ভুল পাসওয়ার্ড। ${Math.round(waitMs / 1000)} সেকেন্ড পর আবার চেষ্টা করুন।`);
      } else {
        triggerError('ভুল পাসওয়ার্ড। সঠিক পাসওয়ার্ড দিয়ে আবার চেষ্টা করুন।');
      }
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (newPassword.length < 4) {
      triggerError('পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }
    if (newPassword !== confirmPassword) {
      triggerError('দুটি পাসওয়ার্ড এক নয়। আবার যাচাই করুন।');
      return;
    }

    let recoveryKeyToUse = '';
    if (recoveryMode === 'custom') {
      if (customRecovery.trim().length < 6) {
        triggerError('অ্যাডমিন রিকভারি পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
        return;
      }
      if (customRecovery.trim() === newPassword) {
        triggerError('রিকভারি পাসওয়ার্ড সাধারণ পাসওয়ার্ডের থেকে আলাদা হওয়া উচিত।');
        return;
      }
      recoveryKeyToUse = customRecovery.trim();
    } else {
      recoveryKeyToUse = generateRecoveryKey();
    }

    setBusy(true);
    try {
      const dek = await generateDataEncryptionKey();
      const userEnvelope = await wrapDEKWithPassphrase(dek, newPassword);
      const recoveryEnvelope = await wrapDEKWithPassphrase(
        dek,
        recoveryMode === 'auto'
          ? normalizePasscodeForRecovery(recoveryKeyToUse)
          : recoveryKeyToUse
      );

      const newConfig: VaultKeyConfig = {
        id: 'primary',
        version: 1,
        createdAt: Date.now(),
        userEnvelope,
        recoveryEnvelope,
        hasRecoveryKey: true,
      };

      setNewPassword('');
      setConfirmPassword('');
      setCustomRecovery('');

      if (recoveryMode === 'auto') {
        setPendingSetup({ recoveryKey: recoveryKeyToUse, config: newConfig, dek });
      } else {
        await onSetupComplete(newConfig, dek);
      }
    } catch {
      triggerError('ভল্ট তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRecoverySaved = async () => {
    if (!pendingSetup || !ackRecovery) return;
    setBusy(true);
    try {
      const { config: cfg, dek } = pendingSetup;
      setPendingSetup(null);
      await onSetupComplete(cfg, dek);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!pendingSetup) return;
    try {
      await navigator.clipboard.writeText(pendingSetup.recoveryKey);
      setCopiedRecovery(true);
      window.setTimeout(() => setCopiedRecovery(false), 2000);
    } catch {
      setCopiedRecovery(false);
    }
  };

  if (pendingSetup) {
    return (
      <div className="min-h-dvh bg-[#090A0D] flex items-center justify-center p-4 pt-safe pb-safe">
        <div className="w-full max-w-md bg-[#12141A] border border-white/[0.08] rounded-3xl p-6 sm:p-7 animate-scale-in">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center mb-5">
            <KeyRound className="w-6 h-6 text-blue-400" />
          </div>

          <h1 className="text-xl font-semibold text-white mb-2">
            অ্যাডমিন রিকভারি কী সংরক্ষণ করুন
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed mb-5">
            এই কীটি শুধুমাত্র <span className="text-slate-200 font-medium">একবারই</span> দেখানো হবে। ভবিষ্যতে সাধারণ পাসওয়ার্ড ভুলে গেলে এই একই লক স্ক্রিনে এটি দিয়ে ভল্ট আনলক করা যাবে। সেটিংসে এটি দেখানো বা পরিবর্তনের কোনো অপশন থাকবে না।
          </p>

          <div className="bg-[#090A0D] border border-white/[0.08] rounded-2xl p-4 mb-4 flex items-center justify-between gap-3">
            <code className="font-mono-data text-sm sm:text-base text-blue-300 tracking-wider break-all select-all">
              {pendingSetup.recoveryKey}
            </code>
            <button
              type="button"
              onClick={handleCopyRecovery}
              className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] active:scale-95 transition flex items-center justify-center text-slate-200"
              aria-label="রিকভারি কী কপি করুন"
            >
              {copiedRecovery ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          {copiedRecovery && (
            <p className="text-xs text-emerald-400 mb-3 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" /> ক্লিপবোর্ডে কপি হয়েছে
            </p>
          )}

          <label className="flex items-start gap-3 text-sm text-slate-300 mb-6 cursor-pointer select-none min-h-[44px] py-1">
            <input
              type="checkbox"
              checked={ackRecovery}
              onChange={(e) => setAckRecovery(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-blue-600 shrink-0"
            />
            <span>আমি এই রিকভারি কী-টি নিরাপদ স্থানে লিখে/সেভ করে রেখেছি।</span>
          </label>

          <button
            type="button"
            disabled={!ackRecovery || busy}
            onClick={handleConfirmRecoverySaved}
            className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:bg-white/[0.08] disabled:text-slate-500 text-white font-medium text-sm transition flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <span>ভল্টে প্রবেশ করুন</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#090A0D] flex flex-col items-center justify-center p-4 pt-safe pb-safe relative overflow-hidden">
      {/* Subtle architectural vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(37, 99, 235, 0.14), transparent 55%)',
        }}
      />

      <div
        key={shakeKey}
        className={`relative w-full max-w-sm bg-[#12141A] border border-white/[0.07] rounded-3xl p-6 sm:p-7 ${
          error ? 'animate-shake' : 'animate-slide-up'
        }`}
      >
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-blue-600/15 border border-blue-500/25 flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-blue-400" />
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            গোপন ভল্ট
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            {isSetup
              ? 'প্রথমবার ব্যবহারের জন্য একটি নিরাপদ পাসওয়ার্ড সেট করুন'
              : 'আপনার ছবি ও ভিডিও দেখতে পাসওয়ার্ড দিন'}
          </p>
        </div>

        {isSetup ? (
          <form onSubmit={handleSetup} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                নতুন পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="কমপক্ষে ৪ অক্ষর"
                  autoComplete="new-password"
                  className="w-full h-12 rounded-2xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-4 pr-12 text-sm text-white placeholder:text-slate-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((s) => !s)}
                  className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-200 transition"
                  aria-label={showNew ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখান'}
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                পাসওয়ার্ড নিশ্চিত করুন
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="পুনরায় পাসওয়ার্ড লিখুন"
                  autoComplete="new-password"
                  className="w-full h-12 rounded-2xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-4 pr-12 text-sm text-white placeholder:text-slate-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((s) => !s)}
                  className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-200 transition"
                  aria-label={showConfirm ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখান'}
                >
                  {showConfirm ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Admin Recovery Key setup choice */}
            <div className="pt-2 border-t border-white/[0.06]">
              <p className="text-xs font-medium text-slate-300 mb-2">
                অ্যাডমিন রিকভারি ব্যবস্থা
              </p>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#090A0D] rounded-xl border border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setRecoveryMode('auto')}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition ${
                    recoveryMode === 'auto'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  অটো রিকভারি কী
                </button>
                <button
                  type="button"
                  onClick={() => setRecoveryMode('custom')}
                  className={`min-h-[38px] rounded-lg text-xs font-medium transition ${
                    recoveryMode === 'custom'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  কাস্টম মাস্টার পাসওয়ার্ড
                </button>
              </div>

              {recoveryMode === 'auto' ? (
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  পরবর্তী ধাপে একটি গোপন রিকভারি কী তৈরি হবে যা শুধুমাত্র একবারই দেখানো হবে। কোডে কোনো পাসওয়ার্ড সংরক্ষিত থাকে না।
                </p>
              ) : (
                <div className="relative mt-2.5">
                  <input
                    type={showCustomRecovery ? 'text' : 'password'}
                    value={customRecovery}
                    onChange={(e) => {
                      setCustomRecovery(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="মাস্টার রিকভারি পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)"
                    autoComplete="off"
                    className="w-full h-11 rounded-xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-3.5 pr-11 text-sm text-white placeholder:text-slate-600 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomRecovery((s) => !s)}
                    className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-slate-400 hover:text-slate-200 transition"
                    aria-label={showCustomRecovery ? 'লুকান' : 'দেখান'}
                  >
                    {showCustomRecovery ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}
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

            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-medium text-sm transition flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{busy ? 'এনক্রিপ্টেড ভল্ট তৈরি হচ্ছে…' : 'ভল্ট চালু করুন'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label htmlFor="vault-pass-input" className="sr-only">
                ভল্ট পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="vault-pass-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="পাসওয়ার্ড লিখুন"
                  autoComplete="current-password"
                  autoFocus
                  className="w-full h-12 rounded-2xl bg-[#090A0D] border border-white/[0.1] focus:border-blue-500 focus:outline-none px-4 pr-12 text-sm text-white placeholder:text-slate-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-slate-400 hover:text-slate-200 transition"
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখান'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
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

            <button
              type="submit"
              disabled={busy || cooldownSec > 0}
              className="w-full h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 disabled:bg-white/[0.08] disabled:text-slate-500 text-white font-medium text-sm transition flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <span>
                {busy
                  ? 'যাচাই হচ্ছে…'
                  : cooldownSec > 0
                  ? `${cooldownSec} সেকেন্ড অপেক্ষা করুন`
                  : 'আনলক করুন'}
              </span>
              {!busy && cooldownSec === 0 && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        )}

        <p className="text-[11px] text-slate-500 text-center mt-5">
          AES-256-GCM এনক্রিপ্টেড · শুধুমাত্র এই ডিভাইসেই সংরক্ষিত
        </p>
      </div>
    </div>
  );
};
