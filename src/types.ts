export type MediaKind = 'photo' | 'video';

export type MediaFilter = 'all' | 'photo' | 'video';

export type ActiveView =
  | 'home'
  | 'photos'
  | 'videos'
  | 'upload'
  | 'change-password'
  | 'storage'
  | 'about';

export interface WrappedKeyEnvelope {
  salt: string; // base64
  iv: string; // base64
  wrappedKey: string; // base64
  iterations: number;
}

export interface VaultKeyConfig {
  id: 'primary';
  version: number;
  createdAt: number;
  userEnvelope: WrappedKeyEnvelope;
  recoveryEnvelope: WrappedKeyEnvelope | null;
  hasRecoveryKey: boolean;
}

export interface VaultItemMetadata {
  id: string;
  name: string;
  mime: string;
  kind: MediaKind;
  size: number;
  encryptedSize: number;
  width: number;
  height: number;
  duration: number; // seconds for video, 0 for photo
  createdAt: number;
}

export interface StoredVaultItemRecord {
  id: string;
  encryptedSize: number;
  metaIv: string;
  metaCipher: ArrayBuffer;
  thumbIv: string | null;
  thumbCipher: ArrayBuffer | null;
  createdAt: number;
}

export interface StoredVaultBlobRecord {
  id: string;
  blob: Blob;
}

export interface GalleryItem extends VaultItemMetadata {
  thumbUrl: string | null;
}

export interface UploadTaskProgress {
  id: string;
  name: string;
  kind: MediaKind;
  size: number;
  progress: number; // 0-100
  status: 'queued' | 'processing' | 'encrypting' | 'saving' | 'done' | 'error';
  error?: string;
}

export interface StorageSummary {
  totalFiles: number;
  photoCount: number;
  photoBytes: number;
  videoCount: number;
  videoBytes: number;
  vaultBytes: number;
  encryptedBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}
