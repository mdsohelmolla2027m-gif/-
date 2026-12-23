import type { WrappedKeyEnvelope } from '../types';

const PBKDF2_ITERATIONS = 310000;
const CHUNK_SIZE = 4 * 1024 * 1024; // 4 MB chunks for large video memory safety
const FILE_MAGIC = [0x47, 0x56, 0x4c, 0x54]; // "GVLT"
const FORMAT_VERSION = 1;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.crypto !== 'undefined' &&
    typeof window.crypto.subtle !== 'undefined'
  );
}

export function generateRecoveryKey(): string {
  // Unambiguous alphabet excluding 0/O, 1/I/L
  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const raw = new Uint8Array(20);
  crypto.getRandomValues(raw);
  const chars = Array.from(raw, (b) => alphabet[b % alphabet.length]);
  return [
    chars.slice(0, 4).join(''),
    chars.slice(4, 8).join(''),
    chars.slice(8, 12).join(''),
    chars.slice(12, 16).join(''),
    chars.slice(16, 20).join(''),
  ].join('-');
}

export async function generateDataEncryptionKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true, // extractable only during wrapping with user/recovery KEK
    ['encrypt', 'decrypt']
  );
}

async function deriveKeyEncryptionKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

export async function wrapDEKWithPassphrase(
  dek: CryptoKey,
  passphrase: string
): Promise<WrappedKeyEnvelope> {
  const salt = new Uint8Array(new ArrayBuffer(16));
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const kek = await deriveKeyEncryptionKey(passphrase, salt, PBKDF2_ITERATIONS);
  const wrapped = await crypto.subtle.wrapKey('raw', dek, kek, {
    name: 'AES-GCM',
    iv,
  });

  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrappedKey: bytesToBase64(new Uint8Array(wrapped)),
    iterations: PBKDF2_ITERATIONS,
  };
}

export async function unwrapDEKWithPassphrase(
  envelope: WrappedKeyEnvelope,
  passphrase: string
): Promise<CryptoKey | null> {
  try {
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const wrappedBytes = base64ToBytes(envelope.wrappedKey);
    const kek = await deriveKeyEncryptionKey(passphrase, salt, envelope.iterations);

    return await crypto.subtle.unwrapKey(
      'raw',
      wrappedBytes,
      kek,
      { name: 'AES-GCM', iv },
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  } catch {
    return null;
  }
}

export async function encryptMetadata(
  dek: CryptoKey,
  data: object
): Promise<{ iv: string; cipher: ArrayBuffer }> {
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, encoded);
  return { iv: bytesToBase64(iv), cipher };
}

export async function decryptMetadata<T>(
  dek: CryptoKey,
  ivBase64: string,
  cipher: ArrayBuffer
): Promise<T> {
  const iv = base64ToBytes(ivBase64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, dek, cipher);
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

export async function encryptBytes(
  dek: CryptoKey,
  bytes: ArrayBuffer
): Promise<{ iv: string; cipher: ArrayBuffer }> {
  const iv = new Uint8Array(new ArrayBuffer(12));
  crypto.getRandomValues(iv);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, bytes);
  return { iv: bytesToBase64(iv), cipher };
}

export async function decryptBytes(
  dek: CryptoKey,
  ivBase64: string,
  cipher: ArrayBuffer
): Promise<ArrayBuffer> {
  const iv = base64ToBytes(ivBase64);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, dek, cipher);
}

/**
 * Encrypts a Blob in 4MB chunks using AES-256-GCM with a unique random IV per chunk.
 * Binary layout:
 * [4 bytes "GVLT"][4 bytes version uint32][4 bytes chunkCount uint32]
 * For each chunk: [4 bytes cipherLen uint32][12 bytes IV][cipherLen bytes ciphertext]
 */
export async function encryptBlobChunked(
  dek: CryptoKey,
  blob: Blob,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  const totalSize = blob.size;
  const chunkCount = Math.max(1, Math.ceil(totalSize / CHUNK_SIZE));
  const parts: BlobPart[] = [];

  const header = new ArrayBuffer(12);
  const headerView = new DataView(header);
  headerView.setUint8(0, FILE_MAGIC[0]);
  headerView.setUint8(1, FILE_MAGIC[1]);
  headerView.setUint8(2, FILE_MAGIC[2]);
  headerView.setUint8(3, FILE_MAGIC[3]);
  headerView.setUint32(4, FORMAT_VERSION, true);
  headerView.setUint32(8, chunkCount, true);
  parts.push(header);

  for (let i = 0; i < chunkCount; i++) {
    const start = i * CHUNK_SIZE;
    const end = Math.min(totalSize, start + CHUNK_SIZE);
    const sliceBuf = await blob.slice(start, end).arrayBuffer();

    const iv = new Uint8Array(new ArrayBuffer(12));
    crypto.getRandomValues(iv);
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      dek,
      sliceBuf
    );

    const lenBuf = new ArrayBuffer(4);
    new DataView(lenBuf).setUint32(0, cipherBuf.byteLength, true);

    parts.push(lenBuf);
    parts.push(toArrayBuffer(iv));
    parts.push(cipherBuf);

    if (onProgress) {
      onProgress(Math.round(((i + 1) / chunkCount) * 100));
    }
  }

  return new Blob(parts, { type: 'application/octet-stream' });
}

export async function decryptBlobChunked(
  dek: CryptoKey,
  encryptedBlob: Blob,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<Blob> {
  const headerBuf = await encryptedBlob.slice(0, 12).arrayBuffer();
  const hv = new DataView(headerBuf);
  const validMagic =
    hv.getUint8(0) === FILE_MAGIC[0] &&
    hv.getUint8(1) === FILE_MAGIC[1] &&
    hv.getUint8(2) === FILE_MAGIC[2] &&
    hv.getUint8(3) === FILE_MAGIC[3];

  if (!validMagic) {
    throw new Error('অবৈধ এনক্রিপ্টেড ফাইল ফরম্যাট');
  }

  const chunkCount = hv.getUint32(8, true);
  const plainParts: BlobPart[] = [];
  let offset = 12;

  for (let i = 0; i < chunkCount; i++) {
    const lenBuf = await encryptedBlob.slice(offset, offset + 4).arrayBuffer();
    const cipherLen = new DataView(lenBuf).getUint32(0, true);
    offset += 4;

    const ivBuf = await encryptedBlob.slice(offset, offset + 12).arrayBuffer();
    const iv = new Uint8Array(ivBuf);
    offset += 12;

    const cipherBuf = await encryptedBlob.slice(offset, offset + cipherLen).arrayBuffer();
    offset += cipherLen;

    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      dek,
      cipherBuf
    );
    plainParts.push(plainBuf);

    if (onProgress) {
      onProgress(Math.round(((i + 1) / chunkCount) * 100));
    }
  }

  return new Blob(plainParts, { type: mimeType || 'application/octet-stream' });
}

export function normalizePasscodeForRecovery(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, '');
}
