/**
 * IndexedDB storage helper for large user-uploaded media files
 * (profile photos, cover banners, feed images, videos, and documents).
 * Persists across reloads without hitting localStorage's ~5MB limit.
 */

const DB_NAME = 'teka_profil_media_v1';
const STORE_NAME = 'files';
const DB_VERSION = 1;

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

const ALLOWED_DOC_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 Mo
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 Mo
export const MAX_DOC_BYTES = 25 * 1024 * 1024; // 25 Mo

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function validateUploadFile(
  file: File,
  kind: 'image' | 'video' | 'document'
): string | null {
  if (kind === 'image') {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return 'Format d’image non pris en charge (utilisez JPG, PNG, WebP ou GIF).';
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return 'L’image dépasse 10 Mo.';
    }
    return null;
  }

  if (kind === 'video') {
    if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
      return 'Format vidéo non pris en charge (utilisez MP4, WebM ou MOV).';
    }
    if (file.size > MAX_VIDEO_BYTES) {
      return 'La vidéo dépasse 60 Mo.';
    }
    return null;
  }

  // document
  const lower = file.name.toLowerCase();
  const hasAllowedExt =
    lower.endsWith('.pdf') ||
    lower.endsWith('.doc') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.ppt') ||
    lower.endsWith('.pptx') ||
    lower.endsWith('.xls') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.txt');

  if (!ALLOWED_DOC_TYPES.has(file.type) && !hasAllowedExt) {
    return 'Format document non autorisé (PDF, Word, PowerPoint, Excel ou TXT).';
  }
  if (file.size > MAX_DOC_BYTES) {
    return 'Le document dépasse 25 Mo.';
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export async function saveMediaBlob(key: string, file: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteMediaBlob(key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Compresses images (JPG/WebP) to a crisp Data URL suitable for immediate rendering
 * while also persisting reliably in IndexedDB when needed.
 */
export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1400,
  quality = 0.86
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Impossible de lire cette image.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Lecture du fichier impossible.'));
    reader.readAsDataURL(file);
  });
}
