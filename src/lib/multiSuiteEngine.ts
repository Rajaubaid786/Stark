import JSZip from 'jszip';
import QRCode from 'qrcode';
import { formatBytes, type PdfOutput } from './pdfEngine.ts';

async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Unable to decode image "${file.name}".`));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function extForMime(mime: string): string {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export async function compressImages(
  files: File[],
  quality = 0.72,
  targetMime: 'image/jpeg' | 'image/webp' = 'image/jpeg'
): Promise<PdfOutput> {
  const totalIn = files.reduce((s, f) => s + f.size, 0);
  const ext = extForMime(targetMime);

  const renderOne = async (file: File): Promise<{ blob: Blob; name: string }> => {
    const img = await loadImageElement(file);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), targetMime, quality));
    return {
      blob,
      name: `${file.name.replace(/\.[^.]+$/, '')}-compressed.${ext}`,
    };
  };

  if (files.length === 1) {
    const { blob, name } = await renderOne(files[0]);
    const pct = Math.round(((totalIn - blob.size) / Math.max(1, totalIn)) * 100);
    return {
      blob,
      filename: name,
      mimeType: targetMime,
      summary: `Compressed image (${pct > 0 ? `${pct}% smaller` : 'optimized'}: ${formatBytes(totalIn)} → ${formatBytes(blob.size)}).`,
      originalBytes: totalIn,
      outputBytes: blob.size,
    };
  }

  const zip = new JSZip();
  for (const f of files) {
    const { blob, name } = await renderOne(f);
    zip.file(name, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    blob: zipBlob,
    filename: 'stark-compressed-images.zip',
    mimeType: 'application/zip',
    summary: `Compressed ${files.length} images into a ZIP (${formatBytes(totalIn)} → ${formatBytes(zipBlob.size)}).`,
    originalBytes: totalIn,
    outputBytes: zipBlob.size,
  };
}

export async function resizeImageFile(
  file: File,
  width: number,
  height: number,
  keepAspect: boolean,
  mime: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg'
): Promise<PdfOutput> {
  const img = await loadImageElement(file);
  let targetW = Math.max(16, Math.round(width || img.naturalWidth));
  let targetH = Math.max(16, Math.round(height || img.naturalHeight));

  if (keepAspect) {
    const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
    targetH = Math.max(16, Math.round(targetW * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), mime, 0.9));
  const ext = extForMime(mime);
  return {
    blob,
    filename: `${file.name.replace(/\.[^.]+$/, '')}-${targetW}x${targetH}.${ext}`,
    mimeType: mime,
    summary: `Resized from ${img.naturalWidth}×${img.naturalHeight} to ${targetW}×${targetH} px.`,
    originalBytes: file.size,
    outputBytes: blob.size,
  };
}

export async function convertImageFormats(
  files: File[],
  targetMime: 'image/jpeg' | 'image/png' | 'image/webp',
  quality = 0.9
): Promise<PdfOutput> {
  const ext = extForMime(targetMime);
  const totalIn = files.reduce((s, f) => s + f.size, 0);

  const convertOne = async (file: File) => {
    const img = await loadImageElement(file);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    if (targetMime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), targetMime, quality));
    return { blob, name: `${file.name.replace(/\.[^.]+$/, '')}.${ext}` };
  };

  if (files.length === 1) {
    const { blob, name } = await convertOne(files[0]);
    return {
      blob,
      filename: name,
      mimeType: targetMime,
      summary: `Converted image cleanly to ${ext.toUpperCase()}.`,
      originalBytes: totalIn,
      outputBytes: blob.size,
    };
  }

  const zip = new JSZip();
  for (const f of files) {
    const { blob, name } = await convertOne(f);
    zip.file(name, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    blob: zipBlob,
    filename: `stark-converted-${ext}.zip`,
    mimeType: 'application/zip',
    summary: `Converted ${files.length} images to ${ext.toUpperCase()} inside a ZIP bundle.`,
    originalBytes: totalIn,
    outputBytes: zipBlob.size,
  };
}

export async function watermarkAndFilterImage(
  file: File,
  opts: {
    text: string;
    opacity: number;
    color: string;
    filter: 'none' | 'grayscale' | 'sepia' | 'contrast' | 'brightness';
  }
): Promise<PdfOutput> {
  const img = await loadImageElement(file);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d')!;

  const filterCss =
    opts.filter === 'grayscale'
      ? 'grayscale(100%)'
      : opts.filter === 'sepia'
        ? 'sepia(85%)'
        : opts.filter === 'contrast'
          ? 'contrast(140%)'
          : opts.filter === 'brightness'
            ? 'brightness(120%)'
            : 'none';

  ctx.filter = filterCss;
  ctx.drawImage(img, 0, 0);
  ctx.filter = 'none';

  if (opts.text.trim()) {
    const fontSize = Math.max(24, Math.round(canvas.width / 16));
    ctx.save();
    ctx.globalAlpha = opts.opacity;
    ctx.fillStyle = opts.color;
    ctx.font = `bold ${fontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(-0.35);
    ctx.fillText(opts.text, 0, 0);
    ctx.restore();
  }

  const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b || new Blob()), 'image/png'));
  return {
    blob,
    filename: `${file.name.replace(/\.[^.]+$/, '')}-styled.png`,
    mimeType: 'image/png',
    summary: `Applied ${opts.filter !== 'none' ? `${opts.filter} filter` : 'styling'}${opts.text.trim() ? ` and "${opts.text}" watermark` : ''}.`,
    originalBytes: file.size,
    outputBytes: blob.size,
  };
}

export async function generateQrCodeAssets(
  text: string,
  opts: { darkColor: string; lightColor: string; size: number; ecc: 'L' | 'M' | 'Q' | 'H' }
): Promise<{ pngDataUrl: string; svgText: string; pngBlob: Blob }> {
  const content = text.trim() || 'https://starktools.io';
  const pngDataUrl = await QRCode.toDataURL(content, {
    width: opts.size,
    margin: 2,
    errorCorrectionLevel: opts.ecc,
    color: { dark: opts.darkColor, light: opts.lightColor },
  });
  const svgText = await QRCode.toString(content, {
    type: 'svg',
    width: opts.size,
    margin: 2,
    errorCorrectionLevel: opts.ecc,
    color: { dark: opts.darkColor, light: opts.lightColor },
  });
  const pngBlob = await (await fetch(pngDataUrl)).blob();
  return { pngDataUrl, svgText, pngBlob };
}

export async function createZipArchive(files: File[], archiveName = 'stark-archive'): Promise<PdfOutput> {
  const zip = new JSZip();
  const totalIn = files.reduce((s, f) => s + f.size, 0);
  for (const f of files) {
    zip.file(f.name, await f.arrayBuffer());
  }
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const cleanName = archiveName.replace(/\.zip$/i, '').replace(/[^a-zA-Z0-9-_]/g, '-') || 'stark-archive';
  return {
    blob,
    filename: `${cleanName}.zip`,
    mimeType: 'application/zip',
    summary: `Packed ${files.length} file(s) into ${cleanName}.zip (${formatBytes(totalIn)} → ${formatBytes(blob.size)}).`,
    originalBytes: totalIn,
    outputBytes: blob.size,
  };
}

export interface ZipEntryItem {
  name: string;
  dir: boolean;
  getBlob: () => Promise<Blob>;
}

export async function inspectZipArchive(file: File): Promise<ZipEntryItem[]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries: ZipEntryItem[] = [];
  zip.forEach((relativePath, entry) => {
    if (!entry.dir) {
      entries.push({
        name: relativePath,
        dir: false,
        getBlob: () => entry.async('blob'),
      });
    }
  });
  return entries;
}

export function runDevTransform(
  mode: 'json-format' | 'json-minify' | 'csv-to-json' | 'json-to-csv' | 'base64-encode' | 'base64-decode',
  input: string
): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Enter input data first.');

  if (mode === 'json-format') {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  }
  if (mode === 'json-minify') {
    return JSON.stringify(JSON.parse(trimmed));
  }
  if (mode === 'csv-to-json') {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error('CSV requires a header row and at least one data row.');
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const objs = lines.slice(1).map((line) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const rec: Record<string, string> = {};
      headers.forEach((h, i) => {
        rec[h] = cols[i] ?? '';
      });
      return rec;
    });
    return JSON.stringify(objs, null, 2);
  }
  if (mode === 'json-to-csv') {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== 'object') {
      throw new Error('JSON must be a non-empty array of objects.');
    }
    const keys = Array.from(new Set(parsed.flatMap((row) => Object.keys(row || {}))));
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[,"\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
    };
    const rows = [
      keys.map(esc).join(','),
      ...parsed.map((row) => keys.map((k) => esc((row as Record<string, unknown>)[k])).join(',')),
    ];
    return rows.join('\n');
  }
  if (mode === 'base64-encode') {
    const bytes = new TextEncoder().encode(input);
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin);
  }
  // base64-decode
  const bin = atob(trimmed);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function analyzeTextMetrics(text: string) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const charsNoSpaces = text.replace(/\s/g, '').length;
  const sentences = text.trim() ? text.split(/[.!?]+/).filter((s) => s.trim()).length : 0;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const readingSeconds = Math.ceil((words / 220) * 60);
  return { words, chars, charsNoSpaces, sentences, lines, readingSeconds };
}

export function transformTextStudio(
  text: string,
  op: 'upper' | 'lower' | 'title' | 'slug' | 'dedupe' | 'trim-lines'
): string {
  switch (op) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    case 'slug':
      return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
    case 'dedupe': {
      const seen = new Set<string>();
      return text
        .split(/\r?\n/)
        .filter((ln) => {
          if (seen.has(ln)) return false;
          seen.add(ln);
          return true;
        })
        .join('\n');
    }
    case 'trim-lines':
      return text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .join('\n');
  }
}

// Genuine 16-bit PCM WAV binary encoder for browser Voice Recorder
export function encodeWavBlob(chunks: Float32Array[], sampleRate: number): Blob {
  const totalSamples = chunks.reduce((s, c) => s + c.length, 0);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  let offset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      const s = Math.max(-1, Math.min(1, chunk[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}
