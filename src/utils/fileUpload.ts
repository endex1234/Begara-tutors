import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { PrivateDocument } from '../types';

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB maximum upload (3,145,728 bytes)
export const MAX_DOWNLOAD_BYTES = 3 * 1024 * 1024; // 3 MB maximum download (3,145,728 bytes)
const MAX_INLINE_DATA_URL_CHARS = 240_000;
const CHUNK_CHAR_SIZE = 450_000;
const MAX_CHUNKS_PER_BATCH = 6; // Keep every batch commit well below Firestore's 10 MiB request cap
const MAX_CHUNKS_PER_DOC = 24;

export interface ProcessedUpload {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  chunks: string[];
  originalSizeBytes: number;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read document.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function inferDocumentMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return file.type.slice(0, 80);
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return 'application/octet-stream';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDataUrlByteSize(dataUrl: string): number {
  if (!dataUrl || !dataUrl.startsWith('data:')) return 0;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  if (/;base64/i.test(header)) {
    const clean = body.replace(/\s+/g, '');
    if (clean.length === 0) return 0;
    const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
    return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
  }
  try {
    return new TextEncoder().encode(decodeURIComponent(body)).length;
  } catch {
    return body.length;
  }
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    if (!dataUrl || !dataUrl.startsWith('data:')) return null;
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;,]+)/i);
    const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const isBase64 = /;base64/i.test(header);

    if (isBase64) {
      const cleanBody = body.replace(/\s+/g, '');
      const binary = atob(cleanBody);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mimeType });
    }

    const decodedText = decodeURIComponent(body);
    return new Blob([decodedText], { type: mimeType });
  } catch {
    return null;
  }
}

export function decodeTextDataUrl(dataUrl: string): string | null {
  try {
    if (!dataUrl.startsWith('data:text/')) return null;
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    if (/;base64/i.test(header)) {
      const cleanBody = body.replace(/\s+/g, '');
      const binary = atob(cleanBody);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return decodeURIComponent(body);
  } catch {
    return null;
  }
}

export interface ProfilePhotoUpload {
  fileName: string;
  dataUrl: string;
  originalSizeBytes: number;
}

export async function processProfilePhotoUpload(file: File): Promise<ProfilePhotoUpload> {
  if (!file || file.size <= 0) {
    throw new Error('The selected image appears to be empty.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `This photo is ${formatFileSize(file.size)}. Profile photo upload maximum is 3 MB.`
    );
  }

  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);

  if (!isImage) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WEBP) for your profile photo.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const maxChars = 145_000;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.onload = () => {
      const maxDim = 420;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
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

      let quality = 0.86;
      let out = canvas.toDataURL('image/jpeg', quality);
      while (out.length > maxChars && quality > 0.45) {
        quality -= 0.1;
        out = canvas.toDataURL('image/jpeg', quality);
      }

      if (out.length > maxChars) {
        const smallCanvas = document.createElement('canvas');
        smallCanvas.width = Math.max(1, Math.round(width * 0.7));
        smallCanvas.height = Math.max(1, Math.round(height * 0.7));
        const sctx = smallCanvas.getContext('2d');
        sctx?.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
        out = smallCanvas.toDataURL('image/jpeg', 0.72);
      }

      if (out.length > 158_000) {
        reject(new Error('Could not optimize this photo small enough. Please choose another image.'));
        return;
      }

      resolve({
        fileName: file.name.slice(0, 150),
        dataUrl: out,
        originalSizeBytes: file.size,
      });
    };
    img.src = rawDataUrl;
  });
}

export async function processHandwritingSampleUpload(file: File): Promise<ProfilePhotoUpload> {
  if (!file || file.size <= 0) {
    throw new Error('The selected image appears to be empty.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `This sample is ${formatFileSize(file.size)}. Sample upload maximum is 3 MB.`
    );
  }

  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);

  if (!isImage) {
    throw new Error('Please choose a JPG, PNG, or WEBP photo of your handwritten notes.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const maxChars = 148_000;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Invalid image file.'));
    img.onload = () => {
      const maxDim = 760;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      let quality = 0.82;
      let out = canvas.toDataURL('image/jpeg', quality);
      while (out.length > maxChars && quality > 0.35) {
        quality -= 0.1;
        out = canvas.toDataURL('image/jpeg', quality);
      }

      if (out.length > maxChars) {
        const smallCanvas = document.createElement('canvas');
        smallCanvas.width = Math.max(1, Math.round(width * 0.72));
        smallCanvas.height = Math.max(1, Math.round(height * 0.72));
        const sctx = smallCanvas.getContext('2d');
        if (sctx) {
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
          sctx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
          out = smallCanvas.toDataURL('image/jpeg', 0.65);
        }
      }

      if (out.length > 158_000) {
        reject(new Error('Could not optimize this handwriting sample small enough. Please crop closer or choose a clearer photo.'));
        return;
      }

      resolve({
        fileName: file.name.slice(0, 150),
        dataUrl: out,
        originalSizeBytes: file.size,
      });
    };
    img.src = rawDataUrl;
  });
}

export async function processDocumentUpload(file: File): Promise<ProcessedUpload> {
  if (!file || file.size <= 0) {
    throw new Error('The selected file appears to be empty.');
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `This file is ${formatFileSize(file.size)}. Each upload can be up to 3 MB maximum.`
    );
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

  if (chunks.length > MAX_CHUNKS_PER_DOC) {
    throw new Error('This file is too large to process. Maximum file size is 3 MB.');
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

export async function reassemblePrivateDocumentData(
  db: Firestore,
  targetId: string,
  rawDoc: Omit<PrivateDocument, 'id'>,
  viewer?: { viewerUid?: string; isAdmin?: boolean }
): Promise<{
  nationalIdDataUrl: string;
  cvDataUrl: string;
  chunkError: string | null;
}> {
  const needsIdChunks = rawDoc.nationalIdDataUrl.startsWith('chunked://');
  const needsCvChunks = Boolean(rawDoc.cvDataUrl && rawDoc.cvDataUrl.startsWith('chunked://'));

  if (!needsIdChunks && !needsCvChunks) {
    return {
      nationalIdDataUrl: rawDoc.nationalIdDataUrl,
      cvDataUrl: rawDoc.cvDataUrl,
      chunkError: null,
    };
  }

  const chunksCol = collection(db, 'privateDocuments', targetId, 'fileChunks');
  const chunksQuery = viewer?.isAdmin
    ? query(chunksCol, limit(60))
    : query(
        chunksCol,
        where('ownerId', '==', viewer?.viewerUid || rawDoc.ownerId),
        limit(60)
      );

  const chunkSnap = await getDocs(chunksQuery);
  const idChunks: Array<{ index: number; data: string }> = [];
  const cvChunks: Array<{ index: number; data: string }> = [];

  chunkSnap.forEach((docSnap) => {
    const chunk = docSnap.data() as {
      kind?: string;
      index?: number;
      data?: string;
    };
    if (typeof chunk.data !== 'string' || typeof chunk.index !== 'number') return;
    if (chunk.kind === 'nationalId') {
      idChunks.push({ index: chunk.index, data: chunk.data });
    } else if (chunk.kind === 'cv') {
      cvChunks.push({ index: chunk.index, data: chunk.data });
    }
  });

  let missingParts = false;
  const reassemble = (
    currentUrl: string,
    chunks: Array<{ index: number; data: string }>
  ): string => {
    if (!currentUrl.startsWith('chunked://')) return currentUrl;
    const expectedMatch = currentUrl.match(/parts=(\d+)/);
    const expectedParts = expectedMatch ? Number(expectedMatch[1]) : 0;
    const sorted = [...chunks].sort((a, b) => a.index - b.index);
    if (sorted.length === 0 || (expectedParts > 0 && sorted.length < expectedParts)) {
      missingParts = true;
      return currentUrl;
    }
    return sorted.map((item) => item.data).join('');
  };

  const nationalIdDataUrl = reassemble(rawDoc.nationalIdDataUrl, idChunks);
  const cvDataUrl = reassemble(rawDoc.cvDataUrl, cvChunks);

  return {
    nationalIdDataUrl,
    cvDataUrl,
    chunkError: missingParts
      ? 'Some chunks of this file are missing or incomplete. Please ask the applicant to re-upload the document (up to 3 MB).'
      : null,
  };
}

export function resolveDownloadFileName(rawFileName: string, dataUrl: string): string {
  const mimeMatch = dataUrl.match(/^data:([^;,]+)/i);
  const actualMime = (mimeMatch ? mimeMatch[1] : '').toLowerCase();
  const baseClean = (rawFileName || 'document').replace(/[\\/:*?"<>|]+/g, '_');
  const stem = baseClean.replace(/\.[^/.]+$/, '') || 'document';

  if (actualMime === 'image/jpeg') return `${stem}.jpg`;
  if (actualMime === 'image/png') return `${stem}.png`;
  if (actualMime === 'image/webp') return `${stem}.webp`;
  if (actualMime === 'image/gif') return `${stem}.gif`;
  if (actualMime === 'image/bmp') return `${stem}.bmp`;
  if (actualMime === 'application/pdf') return `${stem}.pdf`;
  if (actualMime === 'application/msword') return `${stem}.doc`;
  if (
    actualMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return `${stem}.docx`;
  }
  if (actualMime.startsWith('text/plain')) return `${stem}.txt`;
  return baseClean;
}

export function downloadDocumentDataUrl(
  dataUrl: string,
  rawFileName: string
): { ok: true; byteSize: number; fileName: string } | { ok: false; error: string } {
  if (!dataUrl || dataUrl.startsWith('chunked://')) {
    return {
      ok: false,
      error: 'File payload could not be reassembled from storage. Please try reopening or re-uploading.',
    };
  }

  const blob = dataUrlToBlob(dataUrl);
  if (!blob) {
    return {
      ok: false,
      error: 'Unable to decode this file for download.',
    };
  }

  if (blob.size > MAX_DOWNLOAD_BYTES) {
    return {
      ok: false,
      error: `This file is ${formatFileSize(blob.size)}, which exceeds the 3 MB maximum download limit.`,
    };
  }

  const downloadName = resolveDownloadFileName(rawFileName, dataUrl);
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = downloadName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Keep blob URL valid long enough for multi-MB downloads on slower connections
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);

  return { ok: true, byteSize: blob.size, fileName: downloadName };
}

export async function fetchAndDownloadPrivateFile(
  db: Firestore,
  params: {
    targetId: string;
    kind: 'nationalId' | 'cv';
    viewerUid: string;
    isAdmin: boolean;
  }
): Promise<{ ok: true; byteSize: number; fileName: string } | { ok: false; error: string }> {
  const { targetId, kind, viewerUid, isAdmin } = params;
  const snap = await getDoc(doc(db, 'privateDocuments', targetId));
  if (!snap.exists()) {
    return { ok: false, error: 'Document record not found.' };
  }

  const rawDoc = snap.data() as Omit<PrivateDocument, 'id'>;
  const { nationalIdDataUrl, cvDataUrl, chunkError } = await reassemblePrivateDocumentData(
    db,
    targetId,
    rawDoc,
    { viewerUid, isAdmin }
  );

  const targetDataUrl = kind === 'nationalId' ? nationalIdDataUrl : cvDataUrl;
  const targetFileName =
    kind === 'nationalId' ? rawDoc.nationalIdFileName : rawDoc.cvFileName;

  if (!targetDataUrl) {
    return { ok: false, error: chunkError || 'No file data found for this entry.' };
  }

  const result = downloadDocumentDataUrl(targetDataUrl, targetFileName);
  if (!result.ok && chunkError) {
    return { ok: false, error: chunkError };
  }
  return result;
}

export async function commitStudyFileChunks(
  db: Firestore,
  params: {
    ownerId: string;
    materialId: string;
    upload: ProcessedUpload;
  }
): Promise<string[]> {
  const { ownerId, materialId, upload } = params;
  if (upload.chunks.length === 0) return [];

  const chunksCol = collection(db, 'studyMaterials', materialId, 'fileChunks');
  const chunkIds: string[] = [];

  for (let i = 0; i < upload.chunks.length; i += MAX_CHUNKS_PER_BATCH) {
    const slice = upload.chunks.slice(i, i + MAX_CHUNKS_PER_BATCH);
    const batch = writeBatch(db);
    slice.forEach((chunkData, offset) => {
      const index = i + offset;
      const chunkId = `study_${index}`;
      chunkIds.push(chunkId);
      batch.set(doc(chunksCol, chunkId), {
        ownerId,
        materialId,
        index,
        data: chunkData,
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }

  return chunkIds;
}

export async function cleanupStudyFileChunks(
  db: Firestore,
  materialId: string
): Promise<void> {
  const chunksCol = collection(db, 'studyMaterials', materialId, 'fileChunks');
  const snap = await getDocs(query(chunksCol, limit(30)));
  if (snap.empty) return;
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += MAX_CHUNKS_PER_BATCH) {
    const slice = docs.slice(i, i + MAX_CHUNKS_PER_BATCH);
    const batch = writeBatch(db);
    slice.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export async function reassembleStudyMaterialDataUrl(
  db: Firestore,
  materialId: string,
  fileDataUrl: string
): Promise<{ dataUrl: string; chunkError: string | null }> {
  if (!fileDataUrl || !fileDataUrl.startsWith('chunked://')) {
    return { dataUrl: fileDataUrl, chunkError: null };
  }
  const expectedMatch = fileDataUrl.match(/parts=(\d+)/);
  const expectedParts = expectedMatch ? Number(expectedMatch[1]) : 0;

  const chunksCol = collection(db, 'studyMaterials', materialId, 'fileChunks');
  const snap = await getDocs(query(chunksCol, limit(30)));
  const items: Array<{ index: number; data: string }> = [];
  snap.forEach((d) => {
    const row = d.data() as { index?: number; data?: string };
    if (typeof row.index === 'number' && typeof row.data === 'string') {
      items.push({ index: row.index, data: row.data });
    }
  });
  items.sort((a, b) => a.index - b.index);
  if (items.length === 0 || (expectedParts > 0 && items.length < expectedParts)) {
    return {
      dataUrl: fileDataUrl,
      chunkError: 'Some parts of this textbook file could not be loaded.',
    };
  }
  return {
    dataUrl: items.map((i) => i.data).join(''),
    chunkError: null,
  };
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
