export interface ProcessedUpload {
  fileName: string;
  mimeType: string;
  dataUrl: string;
}

const MAX_DATA_URL_CHARS = 250000;

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 760;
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
        let quality = 0.78;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > MAX_DATA_URL_CHARS && quality > 0.35) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > MAX_DATA_URL_CHARS) {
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

function readSmallFileAsDataUrl(file: File): Promise<string> {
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

export async function processDocumentUpload(file: File): Promise<ProcessedUpload> {
  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);

  if (isImage) {
    const compressed = await compressImageToDataUrl(file);
    return {
      fileName: ensureExtension(file.name, 'jpg'),
      mimeType: 'image/jpeg',
      dataUrl: compressed,
    };
  }

  // PDF / DOC / DOCX handling within Firestore 1MB limit
  if (file.size <= 185_000) {
    const dataUrl = await readSmallFileAsDataUrl(file);
    if (dataUrl.length <= MAX_DATA_URL_CHARS) {
      return {
        fileName: file.name.slice(0, 150),
        mimeType: file.type || 'application/pdf',
        dataUrl,
      };
    }
  }

  const sizeKb = Math.max(1, Math.round(file.size / 1024));
  throw new Error(
    `This document (${sizeKb} KB) is too large for PDF upload (max 185 KB). Please upload a smaller PDF or take a clear JPG/PNG photo/screenshot of your document (photos are compressed automatically).`
  );
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}
