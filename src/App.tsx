import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Film,
  Home,
  Image as ImageIcon,
  Loader2,
  Lock,
  Menu,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { LockScreen } from './components/LockScreen';
import { MediaGrid } from './components/MediaGrid';
import { MediaViewer } from './components/MediaViewer';
import { MenuDrawer } from './components/MenuDrawer';
import {
  AboutPanel,
  ChangePasswordPanel,
  ConfirmModal,
  StoragePanel,
} from './components/Panels';
import { UploadSheet } from './components/UploadSheet';
import {
  decryptBytes,
  decryptBlobChunked,
  decryptMetadata,
  encryptBlobChunked,
  encryptBytes,
  encryptMetadata,
  isWebCryptoAvailable,
} from './lib/crypto';
import {
  detectMediaKind,
  formatBytes,
  generatePhotoThumbnail,
  generateVideoThumbnail,
  inferMimeType,
  triggerBlobDownload,
} from './lib/mediaUtils';
import { buildStandaloneVaultHtml } from './lib/standaloneHtml';
import {
  deleteVaultItems,
  getAllVaultItems,
  getStorageEstimate,
  getVaultBlob,
  getVaultConfig,
  saveVaultConfig,
  saveVaultItem,
} from './lib/vaultDb';
import type {
  ActiveView,
  GalleryItem,
  MediaFilter,
  StorageSummary,
  UploadTaskProgress,
  VaultItemMetadata,
  VaultKeyConfig,
} from './types';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [cryptoError, setCryptoError] = useState<string | null>(null);
  const [config, setConfig] = useState<VaultKeyConfig | null>(null);
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [unlockedViaRecovery, setUnlockedViaRecovery] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [filter, setFilter] = useState<MediaFilter>('all');
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [menuOpen, setMenuOpen] = useState(false);
  const [uploadSheetOpen, setUploadSheetOpen] = useState(false);
  const [uploadTasks, setUploadTasks] = useState<UploadTaskProgress[]>([]);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [confirmState, setConfirmState] = useState<{
    ids: string[];
    title: string;
    description: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [quota, setQuota] = useState<{ quota: number | null; usage: number | null }>({
    quota: null,
    usage: null,
  });

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isPickingFileRef = useRef(false);
  const thumbUrlsRef = useRef<string[]>([]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const revokeAllThumbUrls = useCallback(() => {
    for (const url of thumbUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    thumbUrlsRef.current = [];
  }, []);

  const lockVault = useCallback(() => {
    revokeAllThumbUrls();
    setDek(null);
    setUnlockedViaRecovery(false);
    setItems([]);
    setSelectedIds(new Set());
    setSelectionMode(false);
    setViewerIndex(null);
    setMenuOpen(false);
    setUploadSheetOpen(false);
    setConfirmState(null);
    setActiveView('home');
    setFilter('all');
  }, [revokeAllThumbUrls]);

  // Boot: load encrypted key envelope config from IndexedDB
  useEffect(() => {
    const boot = async () => {
      if (!isWebCryptoAvailable()) {
        setCryptoError(
          'এই ব্রাউজারে Web Crypto API সাপোর্ট নেই। অনুগ্রহ করে HTTPS বা আধুনিক Chrome/Safari ব্যবহার করুন।'
        );
        setBooting(false);
        return;
      }
      try {
        const stored = await getVaultConfig();
        setConfig(stored);
      } catch {
        setCryptoError('IndexedDB স্টোরেজ চালু করা যায়নি।');
      } finally {
        setBooting(false);
      }
    };
    boot();
    return () => {
      revokeAllThumbUrls();
    };
  }, [revokeAllThumbUrls]);

  // Auto-lock when app goes to background (while avoiding locking during native file picker)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && dek && !isPickingFileRef.current) {
        lockVault();
      }
    };
    const handleFocus = () => {
      if (isPickingFileRef.current) {
        window.setTimeout(() => {
          isPickingFileRef.current = false;
        }, 900);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [dek, lockVault]);

  const loadVaultItems = useCallback(
    async (activeKey: CryptoKey) => {
      setLoadingItems(true);
      try {
        const records = await getAllVaultItems();
        const nextUrls: string[] = [];
        const decryptedItems: GalleryItem[] = [];

        for (const rec of records) {
          try {
            const meta = await decryptMetadata<VaultItemMetadata>(
              activeKey,
              rec.metaIv,
              rec.metaCipher
            );
            let thumbUrl: string | null = null;
            if (rec.thumbIv && rec.thumbCipher) {
              const thumbPlain = await decryptBytes(
                activeKey,
                rec.thumbIv,
                rec.thumbCipher
              );
              thumbUrl = URL.createObjectURL(
                new Blob([thumbPlain], { type: 'image/jpeg' })
              );
              nextUrls.push(thumbUrl);
            }
            decryptedItems.push({ ...meta, thumbUrl });
          } catch {
            // Skip unreadable corrupted record safely
          }
        }

        revokeAllThumbUrls();
        thumbUrlsRef.current = nextUrls;
        setItems(decryptedItems);

        const est = await getStorageEstimate();
        setQuota(est);
      } finally {
        setLoadingItems(false);
      }
    },
    [revokeAllThumbUrls]
  );

  const handleUnlocked = useCallback(
    async (activeKey: CryptoKey, viaRecovery: boolean) => {
      setDek(activeKey);
      setUnlockedViaRecovery(viaRecovery);
      setActiveView('home');
      setFilter('all');
      await loadVaultItems(activeKey);
      if (viaRecovery) {
        showToast('অ্যাডমিন রিকভারি কী দিয়ে আনলক হয়েছে');
        setActiveView('change-password');
      }
    },
    [loadVaultItems, showToast]
  );

  const handleSetupComplete = useCallback(
    async (newConfig: VaultKeyConfig, activeKey: CryptoKey) => {
      await saveVaultConfig(newConfig);
      setConfig(newConfig);
      setDek(activeKey);
      setUnlockedViaRecovery(false);
      setActiveView('home');
      setFilter('all');
      await loadVaultItems(activeKey);
      showToast('আপনার এনক্রিপ্টেড ভল্ট তৈরি হয়েছে');
    },
    [loadVaultItems, showToast]
  );

  const handlePasswordChanged = useCallback(
    async (updated: VaultKeyConfig) => {
      await saveVaultConfig(updated);
      setConfig(updated);
      setUnlockedViaRecovery(false);
      showToast('পাসওয়ার্ড সফলভাবে আপডেট হয়েছে');
    },
    [showToast]
  );

  const handleFilesSelected = useCallback(
    async (fileList: FileList | null) => {
      isPickingFileRef.current = false;
      if (!fileList || !dek) return;

      const acceptedFiles = Array.from(fileList).filter(
        (file) => detectMediaKind(file) !== null
      );

      if (acceptedFiles.length === 0) {
        showToast('শুধুমাত্র ছবি বা ভিডিও ফাইল নির্বাচন করুন');
        return;
      }

      const initialTasks: UploadTaskProgress[] = acceptedFiles.map((f, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        kind: detectMediaKind(f)!,
        size: f.size,
        progress: 0,
        status: 'queued',
      }));
      setUploadTasks(initialTasks);

      let uploadedCount = 0;

      for (let i = 0; i < acceptedFiles.length; i++) {
        const file = acceptedFiles[i];
        const task = initialTasks[i];
        const kind = task.kind;
        const mime = inferMimeType(file, kind);

        const updateTask = (patch: Partial<UploadTaskProgress>) => {
          setUploadTasks((prev) =>
            prev.map((t) => (t.id === task.id ? { ...t, ...patch } : t))
          );
        };

        try {
          updateTask({ status: 'processing', progress: 10 });

          let thumbBytes: ArrayBuffer | null = null;
          let width = 0;
          let height = 0;
          let duration = 0;

          if (kind === 'video') {
            const meta = await generateVideoThumbnail(file);
            thumbBytes = meta.thumbBytes;
            width = meta.width;
            height = meta.height;
            duration = meta.duration;
          } else {
            const meta = await generatePhotoThumbnail(file);
            thumbBytes = meta.thumbBytes;
            width = meta.width;
            height = meta.height;
          }

          updateTask({ status: 'encrypting', progress: 20 });

          const encryptedBlob = await encryptBlobChunked(dek, file, (pct) => {
            updateTask({ progress: 20 + Math.round(pct * 0.7) });
          });

          const itemId = crypto.randomUUID();
          const createdAt = Date.now();
          const metadata: VaultItemMetadata = {
            id: itemId,
            name: file.name,
            mime,
            kind,
            size: file.size,
            encryptedSize: encryptedBlob.size,
            width,
            height,
            duration,
            createdAt,
          };

          updateTask({ status: 'saving', progress: 95 });

          const encMeta = await encryptMetadata(dek, metadata);
          const encThumb = thumbBytes ? await encryptBytes(dek, thumbBytes) : null;

          await saveVaultItem(
            {
              id: itemId,
              encryptedSize: encryptedBlob.size,
              metaIv: encMeta.iv,
              metaCipher: encMeta.cipher,
              thumbIv: encThumb?.iv ?? null,
              thumbCipher: encThumb?.cipher ?? null,
              createdAt,
            },
            encryptedBlob
          );

          let thumbUrl: string | null = null;
          if (thumbBytes) {
            thumbUrl = URL.createObjectURL(
              new Blob([thumbBytes], { type: 'image/jpeg' })
            );
            thumbUrlsRef.current.push(thumbUrl);
          }

          setItems((prev) => [{ ...metadata, thumbUrl }, ...prev]);
          uploadedCount += 1;
          updateTask({ status: 'done', progress: 100 });
        } catch {
          updateTask({ status: 'error', error: 'এনক্রিপ্ট করতে ব্যর্থ' });
        }
      }

      const est = await getStorageEstimate();
      setQuota(est);

      if (uploadedCount > 0) {
        showToast(`${uploadedCount}টি ফাইল নিরাপদে ভল্টে সংরক্ষিত হয়েছে`);
      }

      window.setTimeout(() => {
        setUploadTasks([]);
      }, 2200);
    },
    [dek, showToast]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.kind === filter);
  }, [items, filter]);

  const storageSummary: StorageSummary = useMemo(() => {
    let photoCount = 0;
    let photoBytes = 0;
    let videoCount = 0;
    let videoBytes = 0;
    let encryptedBytes = 0;

    for (const item of items) {
      if (item.kind === 'photo') {
        photoCount += 1;
        photoBytes += item.size;
      } else {
        videoCount += 1;
        videoBytes += item.size;
      }
      encryptedBytes += item.encryptedSize;
    }

    return {
      totalFiles: items.length,
      photoCount,
      photoBytes,
      videoCount,
      videoBytes,
      vaultBytes: photoBytes + videoBytes,
      encryptedBytes,
      quotaBytes: quota.quota,
      usageBytes: quota.usage,
    };
  }, [items, quota]);

  const navigateTo = (view: ActiveView) => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    if (view === 'photos') {
      setFilter('photo');
      setActiveView('home');
    } else if (view === 'videos') {
      setFilter('video');
      setActiveView('home');
    } else if (view === 'home') {
      setFilter('all');
      setActiveView('home');
    } else {
      setActiveView(view);
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchDownload = async () => {
    if (!dek || selectedIds.size === 0) return;
    const targets = items.filter((it) => selectedIds.has(it.id));
    let done = 0;
    for (const it of targets) {
      try {
        const encBlob = await getVaultBlob(it.id);
        if (!encBlob) continue;
        const plain = await decryptBlobChunked(dek, encBlob, it.mime);
        triggerBlobDownload(plain, it.name);
        done += 1;
      } catch {
        // continue with remaining files
      }
    }
    showToast(`${done}টি ফাইল ডাউনলোড শুরু হয়েছে`);
  };

  const handleConfirmDelete = async () => {
    if (!confirmState) return;
    setDeleting(true);
    try {
      await deleteVaultItems(confirmState.ids);
      const idSet = new Set(confirmState.ids);
      setItems((prev) => {
        for (const it of prev) {
          if (idSet.has(it.id) && it.thumbUrl) {
            URL.revokeObjectURL(it.thumbUrl);
          }
        }
        return prev.filter((it) => !idSet.has(it.id));
      });
      setSelectedIds(new Set());
      setSelectionMode(false);
      setViewerIndex(null);
      const est = await getStorageEstimate();
      setQuota(est);
      showToast(`${confirmState.ids.length}টি ফাইল ডিলিট হয়েছে`);
    } finally {
      setDeleting(false);
      setConfirmState(null);
    }
  };

  const handleDownloadStandaloneHtml = () => {
    const html = buildStandaloneVaultHtml();
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerBlobDownload(blob, 'gopon-vault.html');
    showToast('gopon-vault.html ডাউনলোড হয়েছে');
  };

  if (booting) {
    return (
      <div className="min-h-dvh bg-[#090A0D] flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (cryptoError) {
    return (
      <div className="min-h-dvh bg-[#090A0D] flex items-center justify-center p-5 text-center">
        <div className="max-w-sm bg-[#12141A] border border-white/[0.08] rounded-3xl p-6">
          <Lock className="w-8 h-8 text-red-400 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-white mb-2">চালু করা যায়নি</h1>
          <p className="text-sm text-slate-400 leading-relaxed">{cryptoError}</p>
        </div>
      </div>
    );
  }

  if (!dek) {
    return (
      <LockScreen
        config={config}
        onUnlocked={handleUnlocked}
        onSetupComplete={handleSetupComplete}
      />
    );
  }

  const isGalleryView = activeView === 'home';

  return (
    <div className="min-h-dvh bg-[#090A0D] text-[#F1F5F9] flex flex-col">
      {/* Compact Sticky Top App Bar */}
      <header className="sticky top-0 z-30 h-14 pt-safe bg-[#090A0D]/90 backdrop-blur-md border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 min-h-[44px] whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <span className="w-8 h-8 rounded-xl bg-blue-600/15 border border-blue-500/25 flex items-center justify-center">
              <Lock className="w-4 h-4 text-blue-400" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              গোপন ভল্ট
            </span>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={lockVault}
              aria-label="অ্যাপ লক করুন"
              title="Lock App"
              className="min-h-[44px] min-w-[44px] px-3 rounded-full flex items-center justify-center gap-2 text-slate-300 hover:text-white hover:bg-white/[0.07] transition active:scale-95"
            >
              <Lock className="w-4 h-4" />
              <span className="hidden sm:inline text-sm font-medium">লক</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="মেনু খুলুন"
              className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-slate-200 hover:text-white hover:bg-white/[0.07] transition active:scale-95"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-4 pb-28 md:pb-12">
        {isGalleryView && (
          <>
            {/* Toolbar with interactive filter tabs + Select mode */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#12141A] border border-white/[0.07]">
                {(
                  [
                    { id: 'all', label: 'সব' },
                    { id: 'photo', label: 'ছবি' },
                    { id: 'video', label: 'ভিডিও' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setFilter(tab.id);
                      setSelectionMode(false);
                      setSelectedIds(new Set());
                    }}
                    className={`min-h-[38px] px-4 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition ${
                      filter === tab.id
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {visibleItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectionMode((s) => !s);
                      setSelectedIds(new Set());
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium inline-flex items-center gap-2 border transition whitespace-nowrap shrink-0 ${
                      selectionMode
                        ? 'bg-white/[0.12] border-white/[0.2] text-white'
                        : 'bg-[#12141A] border-white/[0.07] text-slate-300 hover:text-white'
                    }`}
                  >
                    {selectionMode ? (
                      <>
                        <X className="w-4 h-4" />
                        <span>বাতিল</span>
                      </>
                    ) : (
                      <>
                        <CheckSquare className="w-4 h-4" />
                        <span>নির্বাচন</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setUploadSheetOpen(true)}
                  className="hidden md:inline-flex min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium items-center gap-2 transition whitespace-nowrap shrink-0 active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>আপলোড</span>
                </button>
              </div>
            </div>

            {/* Quiet unboxed summary metadata */}
            <div className="flex items-center justify-between text-xs text-slate-400 mb-4 px-0.5">
              <span className="font-mono-data">
                {storageSummary.photoCount} ছবি · {storageSummary.videoCount} ভিডিও ·{' '}
                {formatBytes(storageSummary.vaultBytes)}
              </span>
              {selectionMode && (
                <button
                  type="button"
                  onClick={() => {
                    if (selectedIds.size === visibleItems.length) {
                      setSelectedIds(new Set());
                    } else {
                      setSelectedIds(new Set(visibleItems.map((i) => i.id)));
                    }
                  }}
                  className="text-blue-400 hover:text-blue-300 font-medium"
                >
                  {selectedIds.size === visibleItems.length
                    ? 'সব বাদ দিন'
                    : 'সব নির্বাচন'}
                </button>
              )}
            </div>

            {/* Active Upload & Encryption Progress Queue */}
            {uploadTasks.length > 0 && (
              <div className="mb-4 rounded-2xl bg-[#12141A] border border-white/[0.08] p-4 space-y-2.5 animate-slide-up">
                <div className="flex items-center justify-between text-xs font-medium text-slate-200">
                  <span>
                    ফাইল এনক্রিপ্ট ও সংরক্ষণ হচ্ছে (
                    {uploadTasks.filter((t) => t.status === 'done').length}/
                    {uploadTasks.length})
                  </span>
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {uploadTasks.map((task) => (
                    <div key={task.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-300 truncate">{task.name}</span>
                        <span className="font-mono-data text-slate-400 shrink-0">
                          {task.status === 'error'
                            ? 'ব্যর্থ'
                            : task.status === 'done'
                            ? 'সম্পন্ন'
                            : `${task.progress}%`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-150 ${
                            task.status === 'error'
                              ? 'bg-red-500'
                              : task.status === 'done'
                              ? 'bg-emerald-500'
                              : 'bg-blue-500'
                          }`}
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {loadingItems ? (
              <div className="py-24 flex flex-col items-center justify-center text-slate-400 gap-3">
                <Loader2 className="w-6 h-6 text-blue-500 animate-spin" />
                <span className="text-sm">ভল্ট খোলা হচ্ছে…</span>
              </div>
            ) : (
              <MediaGrid
                items={visibleItems}
                filter={filter}
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onOpenItem={(item) => {
                  const idx = visibleItems.findIndex((x) => x.id === item.id);
                  if (idx >= 0) setViewerIndex(idx);
                }}
                onToggleSelect={toggleSelectId}
                onOpenUpload={() => setUploadSheetOpen(true)}
              />
            )}
          </>
        )}

        {activeView === 'change-password' && config && (
          <ChangePasswordPanel
            config={config}
            dek={dek}
            recoveryMode={unlockedViaRecovery}
            onPasswordChanged={handlePasswordChanged}
            onBack={() => setActiveView('home')}
          />
        )}

        {activeView === 'storage' && (
          <StoragePanel
            stats={storageSummary}
            onBack={() => setActiveView('home')}
          />
        )}

        {activeView === 'about' && (
          <AboutPanel
            onDownloadStandaloneHtml={handleDownloadStandaloneHtml}
            onBack={() => setActiveView('home')}
          />
        )}
      </main>

      {/* Multi-Select Action Bar */}
      {selectionMode && selectedIds.size > 0 && (
        <div className="fixed bottom-20 md:bottom-6 inset-x-3 z-40 max-w-md mx-auto bg-[#181B23]/95 backdrop-blur-md border border-white/[0.12] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 animate-slide-up">
          <span className="text-sm font-medium text-white font-mono-data">
            {selectedIds.size}টি নির্বাচিত
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBatchDownload}
              className="h-10 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition"
            >
              <Download className="w-4 h-4" />
              <span>সেভ</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmState({
                  ids: Array.from(selectedIds),
                  title: 'নির্বাচিত ফাইল ডিলিট করবেন?',
                  description: `${selectedIds.size}টি ফাইল ভল্ট থেকে স্থায়ীভাবে মুছে ফেলা হবে।`,
                })
              }
              className="h-10 px-3.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-medium inline-flex items-center gap-1.5 transition"
            >
              <Trash2 className="w-4 h-4" />
              <span>ডিলিট</span>
            </button>
          </div>
        </div>
      )}

      {/* Big Rounded Floating Upload (+) Button */}
      {isGalleryView && (
        <button
          type="button"
          onClick={() => setUploadSheetOpen(true)}
          aria-label="ছবি বা ভিডিও আপলোড করুন"
          className="fixed right-4 bottom-20 md:right-7 md:bottom-7 z-35 w-14 h-14 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center transition active:scale-95"
        >
          <Plus className="w-7 h-7 stroke-[2.2]" />
        </button>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (keeps sticky chrome <= 15% of viewport) */}
      <nav
        aria-label="মূল নেভিগেশন"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 pb-safe bg-[#0C0E13]/95 backdrop-blur-md border-t border-white/[0.07] grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className={`flex flex-col items-center justify-center h-full gap-0.5 text-[11px] font-medium transition ${
            isGalleryView && filter === 'all' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>হোম</span>
        </button>
        <button
          type="button"
          onClick={() => navigateTo('photos')}
          className={`flex flex-col items-center justify-center h-full gap-0.5 text-[11px] font-medium transition ${
            isGalleryView && filter === 'photo' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <ImageIcon className="w-5 h-5" />
          <span>ছবি</span>
        </button>
        <button
          type="button"
          onClick={() => navigateTo('videos')}
          className={`flex flex-col items-center justify-center h-full gap-0.5 text-[11px] font-medium transition ${
            isGalleryView && filter === 'video' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Film className="w-5 h-5" />
          <span>ভিডিও</span>
        </button>
        <button
          type="button"
          onClick={lockVault}
          className="flex flex-col items-center justify-center h-full gap-0.5 text-[11px] font-medium text-slate-400 hover:text-red-400 transition"
        >
          <Lock className="w-5 h-5" />
          <span>লক</span>
        </button>
      </nav>

      {/* Side Menu Drawer (☰) */}
      <MenuDrawer
        open={menuOpen}
        activeView={
          isGalleryView
            ? filter === 'photo'
              ? 'photos'
              : filter === 'video'
              ? 'videos'
              : 'home'
            : activeView
        }
        onClose={() => setMenuOpen(false)}
        onNavigate={navigateTo}
        onOpenUpload={() => setUploadSheetOpen(true)}
        onLock={lockVault}
      />

      {/* Upload Bottom Sheet */}
      <UploadSheet
        open={uploadSheetOpen}
        onClose={() => setUploadSheetOpen(false)}
        onPickStart={() => {
          isPickingFileRef.current = true;
        }}
        onFilesSelected={handleFilesSelected}
      />

      {/* Fullscreen Photo & Video Lightbox Viewer */}
      <MediaViewer
        items={visibleItems}
        activeIndex={viewerIndex}
        dek={dek}
        onClose={() => setViewerIndex(null)}
        onChangeIndex={(idx) => setViewerIndex(idx)}
        onRequestDelete={(item) =>
          setConfirmState({
            ids: [item.id],
            title: 'ফাইলটি ডিলিট করবেন?',
            description: `"${item.name}" ভল্ট থেকে স্থায়ীভাবে মুছে ফেলা হবে।`,
          })
        }
      />

      {/* Delete Confirmation Popup */}
      <ConfirmModal
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        busy={deleting}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-8 z-[80] bg-[#181B23] border border-white/[0.12] text-white text-xs font-medium px-4 py-2.5 rounded-2xl shadow-xl whitespace-nowrap animate-fade-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
