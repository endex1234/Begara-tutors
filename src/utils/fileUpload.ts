import { collection, doc, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore';

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // Strictly below 3 MB (3,145,728 bytes)
const MAX_INLINE_DATA_URL_CHARS = 240_000;
const CHUNK_CHAR_SIZE = 450_000;
const MAX_CHUNKS_PER_BATCH = 6; // Keep every batch commit well below Firestore's 10 MiB request cap

export interface ProcessedUpload {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  chunks: string[];
  originalSizeBytes: number;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 920;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.82;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > MAX_INLINE_DATA_URL_CHARS && quality > 0.35) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > MAX_INLINE_DATA_URL_CHARS) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.round(width * 0.65);
          smallCanvas.height = Math.round(height * 0.65);
          const sctx = smallCanvas.getContext('2d');
          sctx?.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
          out = smallCanvas.toDataURL('image/jpeg', 0.6);
        }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read document.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function ensureExtension(fileName: string, ext: string): string {
  const cleaned = (fileName || 'document').trim().slice(0, 140);
  const withoutExt = cleaned.replace(/\.[^/.]+$/, '');
  return `${withoutExt || 'document'}.${ext}`.slice(0, 150);
}

function inferDocumentMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return file.type.slice(0, 80);
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return 'application/octet-stream';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function processDocumentUpload(file: File): Promise<ProcessedUpload> {
  if (!file || file.size <= 0) {
    throw new Error('The selected file appears to be empty.');
  }

  if (file.size >= MAX_UPLOAD_BYTES) {
    throw new Error(
      `This file is ${formatFileSize(file.size)}. Each upload must be below 3 MB.`
    );
  }

  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);

  if (isImage) {
    const compressed = await compressImageToDataUrl(file);
    return {
      fileName: ensureExtension(file.name, 'jpg'),
      mimeType: 'image/jpeg',
      dataUrl: compressed,
      chunks: [],
      originalSizeBytes: file.size,
    };
  }

  const mimeType = inferDocumentMimeType(file);
  const dataUrl = await readFileAsDataUrl(file);

  if (dataUrl.length <= MAX_INLINE_DATA_URL_CHARS) {
    return {
      fileName: file.name.slice(0, 150),
      mimeType,
      dataUrl,
      chunks: [],
      originalSizeBytes: file.size,
    };
  }

  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += CHUNK_CHAR_SIZE) {
    chunks.push(dataUrl.slice(i, i + CHUNK_CHAR_SIZE));
  }

  if (chunks.length > 24) {
    throw new Error('This file is too large to process. Each upload must be below 3 MB.');
  }

  return {
    fileName: file.name.slice(0, 150),
    mimeType,
    dataUrl: `chunked://file?parts=${chunks.length}`,
    chunks,
    originalSizeBytes: file.size,
  };
}

export async function commitPrivateFileChunks(
  db: Firestore,
  params: {
    ownerId: string;
    targetId: string;
    uploads: Array<{ kind: 'nationalId' | 'cv'; upload: ProcessedUpload }>;
  }
): Promise<string[]> {
  const { ownerId, targetId, uploads } = params;
  const items: Array<{ chunkId: string; kind: 'nationalId' | 'cv'; index: number; data: string }> = [];

  for (const { kind, upload } of uploads) {
    upload.chunks.forEach((chunkData, index) => {
      items.push({
        chunkId: `${kind}_${index}`,
        kind,
        index,
        data: chunkData,
      });
    });
  }

  if (items.length === 0) return [];

  const chunksCol = collection(db, 'privateDocuments', targetId, 'fileChunks');
  for (let i = 0; i < items.length; i += MAX_CHUNKS_PER_BATCH) {
    const slice = items.slice(i, i + MAX_CHUNKS_PER_BATCH);
    const batch = writeBatch(db);
    for (const item of slice) {
      batch.set(doc(chunksCol, item.chunkId), {
        ownerId,
        targetId,
        kind: item.kind,
        index: item.index,
        data: item.data,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }

  return items.map((item) => item.chunkId);
}

export async function cleanupPrivateFileChunks(
  db: Firestore,
  targetId: string,
  chunkIds: string[]
): Promise<void> {
  if (chunkIds.length === 0) return;
  const chunksCol = collection(db, 'privateDocuments', targetId, 'fileChunks');
  for (let i = 0; i < chunkIds.length; i += MAX_CHUNKS_PER_BATCH) {
    const slice = chunkIds.slice(i, i + MAX_CHUNKS_PER_BATCH);
    const batch = writeBatch(db);
    for (const chunkId of slice) {
      batch.delete(doc(chunksCol, chunkId));
    }
    await batch.commit();
  }
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
