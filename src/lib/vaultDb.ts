import type {
  StoredVaultBlobRecord,
  StoredVaultItemRecord,
  VaultKeyConfig,
} from '../types';

const DB_NAME = 'GoponVaultSecureDB';
const DB_VERSION = 1;
const STORE_CONFIG = 'config';
const STORE_ITEMS = 'items';
const STORE_BLOBS = 'blobs';

let dbInstancePromise: Promise<IDBDatabase> | null = null;

function openVaultDB(): Promise<IDBDatabase> {
  if (dbInstancePromise) return dbInstancePromise;

  dbInstancePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CONFIG)) {
        db.createObjectStore(STORE_CONFIG, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        const itemsStore = db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
        itemsStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbInstancePromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbInstancePromise = null;
      reject(request.error ?? new Error('IndexedDB চালু করা যায়নি'));
    };
  });

  return dbInstancePromise;
}

export async function getVaultConfig(): Promise<VaultKeyConfig | null> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONFIG, 'readonly');
    const req = tx.objectStore(STORE_CONFIG).get('primary');
    req.onsuccess = () => resolve((req.result as VaultKeyConfig | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVaultConfig(config: VaultKeyConfig): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CONFIG, 'readwrite');
    tx.objectStore(STORE_CONFIG).put(config);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveVaultItem(
  item: StoredVaultItemRecord,
  encryptedBlob: Blob
): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ITEMS, STORE_BLOBS], 'readwrite');
    tx.objectStore(STORE_ITEMS).put(item);
    const blobRecord: StoredVaultBlobRecord = { id: item.id, blob: encryptedBlob };
    tx.objectStore(STORE_BLOBS).put(blobRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllVaultItems(): Promise<StoredVaultItemRecord[]> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ITEMS, 'readonly');
    const req = tx.objectStore(STORE_ITEMS).getAll();
    req.onsuccess = () => {
      const list = (req.result as StoredVaultItemRecord[]) || [];
      list.sort((a, b) => b.createdAt - a.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getVaultBlob(id: string): Promise<Blob | null> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredVaultBlobRecord | undefined;
      resolve(rec?.blob ?? null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteVaultItems(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ITEMS, STORE_BLOBS], 'readwrite');
    const itemsStore = tx.objectStore(STORE_ITEMS);
    const blobsStore = tx.objectStore(STORE_BLOBS);
    for (const id of ids) {
      itemsStore.delete(id);
      blobsStore.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getStorageEstimate(): Promise<{
  quota: number | null;
  usage: number | null;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        quota: typeof est.quota === 'number' ? est.quota : null,
        usage: typeof est.usage === 'number' ? est.usage : null,
      };
    } catch {
      return { quota: null, usage: null };
    }
  }
  return { quota: null, usage: null };
}
