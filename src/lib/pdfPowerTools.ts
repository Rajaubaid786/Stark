import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import {
  extractPdfTextByPage,
  formatBytes,
  parsePageRange,
  sanitizePdfText,
  type PdfOutput,
} from './pdfEngine.ts';

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
  pageCount: number;
}

export async function flattenPdf(
  file: File,
  mode: 'forms' | 'full-raster',
  onProgress?: (pct: number) => void
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();

  if (mode === 'forms') {
    onProgress?.(50);
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    try {
      doc.getForm().flatten();
    } catch {
      // Document had no AcroForm fields; resave cleanly
    }
    const saved = await doc.save();
    onProgress?.(100);
    return {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-flattened.pdf`,
      mimeType: 'application/pdf',
      summary: `Flattened form fields across ${doc.getPageCount()} pages into static content.`,
      originalBytes: buf.byteLength,
      outputBytes: saved.byteLength,
    };
  }

  // Full visual layer flattening
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const out = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderVp = page.getViewport({ scale: 1.7 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(renderVp.width);
    canvas.height = Math.floor(renderVp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
    }
    const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.92))).arrayBuffer();
    const img = await out.embedJpg(jpgBytes);
    const outPage = out.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
    onProgress?.(Math.round((i / pdf.numPages) * 95));
  }
  await loadingTask.destroy();

  const saved = await out.save();
  onProgress?.(100);
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-flattened.pdf`,
    mimeType: 'application/pdf',
    summary: `Flattened all layers, annotations, and form widgets across ${out.getPageCount()} pages.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function pdfToGrayscale(
  file: File,
  onProgress?: (pct: number) => void
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const out = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderVp = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(renderVp.width);
    canvas.height = Math.floor(renderVp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      for (let p = 0; p < d.length; p += 4) {
        const lum = Math.round(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]);
        d[p] = lum;
        d[p + 1] = lum;
        d[p + 2] = lum;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.85))).arrayBuffer();
    const img = await out.embedJpg(jpgBytes);
    const outPage = out.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
    onProgress?.(Math.round((i / pdf.numPages) * 95));
  }
  await loadingTask.destroy();

  const saved = await out.save({ useObjectStreams: true });
  onProgress?.(100);
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-grayscale.pdf`,
    mimeType: 'application/pdf',
    summary: `Converted ${out.getPageCount()} pages to print-ready monochrome grayscale (${formatBytes(saved.byteLength)}).`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function extractPdfPlainText(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const pages = await extractPdfTextByPage(buf);
  const fullText = pages
    .map((p) => `=== Page ${p.pageNumber} ===\n${p.text}`)
    .join('\n\n')
    .trim();
  const words = fullText.split(/\s+/).filter(Boolean).length;
  const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
  return {
    blob,
    filename: `${file.name.replace(/\.pdf$/i, '')}.txt`,
    mimeType: 'text/plain',
    summary: `Extracted ${words.toLocaleString()} words across ${pages.length} page(s).`,
    originalBytes: buf.byteLength,
    outputBytes: blob.size,
    previewText: fullText || '(No selectable text found — try OCR PDF for scanned images.)',
  };
}

export async function readPdfMetadata(file: File): Promise<PdfMetadataInfo> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  return {
    title: doc.getTitle() || '',
    author: doc.getAuthor() || '',
    subject: doc.getSubject() || '',
    keywords: doc.getKeywords() || '',
    creator: doc.getCreator() || '',
    producer: doc.getProducer() || '',
    pageCount: doc.getPageCount(),
  };
}

export async function updatePdfMetadata(
  file: File,
  meta: Omit<PdfMetadataInfo, 'pageCount'>
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setKeywords(
    meta.keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean)
  );
  doc.setCreator(meta.creator);
  doc.setProducer(meta.producer);
  doc.setModificationDate(new Date());

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-metadata.pdf`,
    mimeType: 'application/pdf',
    summary: 'Updated PDF metadata properties and rebuilt clean document trailer.',
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function pdfToPng(
  file: File,
  scale = 1.8,
  onProgress?: (pct: number) => void
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const baseName = file.name.replace(/\.pdf$/i, '');

  if (pdf.numPages === 1) {
    const page = await pdf.getPage(1);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/png')
    );
    await loadingTask.destroy();
    onProgress?.(100);
    return {
      blob,
      filename: `${baseName}-page-1.png`,
      mimeType: 'image/png',
      summary: 'Exported page 1 as a lossless PNG image.',
      originalBytes: buf.byteLength,
      outputBytes: blob.size,
    };
  }

  const zip = new JSZip();
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    const base64 = canvas.toDataURL('image/png').split(',')[1] || '';
    zip.file(`${baseName}-page-${i}.png`, base64, { base64: true });
    onProgress?.(Math.round((i / pdf.numPages) * 95));
  }
  await loadingTask.destroy();

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100);
  return {
    blob: zipBlob,
    filename: `${baseName}-pngs.zip`,
    mimeType: 'application/zip',
    summary: `Exported ${pdf.numPages} lossless PNG pages inside a ZIP archive.`,
    originalBytes: buf.byteLength,
    outputBytes: zipBlob.size,
  };
}

export async function removePdfPages(file: File, removeRange: string): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();
  const toRemove = new Set(parsePageRange(removeRange, total));
  const keepIndices = src.getPageIndices().filter((idx) => !toRemove.has(idx));

  if (keepIndices.length === 0) {
    throw new Error('Cannot remove all pages — at least one page must remain.');
  }
  if (keepIndices.length === total) {
    throw new Error('No pages matched that page range. Example: 2 or 1, 3-4.');
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, keepIndices);
  copied.forEach((p) => out.addPage(p));
  const saved = await out.save();

  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-trimmed.pdf`,
    mimeType: 'application/pdf',
    summary: `Removed ${total - keepIndices.length} page(s); ${keepIndices.length} page(s) remaining.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function addHeaderFooterPdf(
  file: File,
  opts: { headerText: string; footerText: string; fontSize: number }
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    const { width, height } = page.getSize();
    const replaceTokens = (txt: string) =>
      sanitizePdfText(
        txt
          .replaceAll('{page}', String(idx + 1))
          .replaceAll('{total}', String(total))
          .replaceAll('{date}', new Date().toISOString().slice(0, 10))
      );

    if (opts.headerText.trim()) {
      const hStr = replaceTokens(opts.headerText);
      const tw = font.widthOfTextAtSize(hStr, opts.fontSize);
      page.drawText(hStr, {
        x: Math.max(24, (width - tw) / 2),
        y: height - 26,
        size: opts.fontSize,
        font,
        color: rgb(0.32, 0.35, 0.42),
      });
    }

    if (opts.footerText.trim()) {
      const fStr = replaceTokens(opts.footerText);
      const tw = font.widthOfTextAtSize(fStr, opts.fontSize);
      page.drawText(fStr, {
        x: Math.max(24, (width - tw) / 2),
        y: 20,
        size: opts.fontSize,
        font,
        color: rgb(0.32, 0.35, 0.42),
      });
    }
  });

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-header-footer.pdf`,
    mimeType: 'application/pdf',
    summary: `Applied running header & footer across all ${total} page(s).`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function nupBookletPdf(file: File, perSheet: 2 | 4): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const srcCount = src.getPageCount();
  const embeddedPages = await out.embedPages(src.getPages());

  // Landscape A4 for 2-up, Portrait A4 for 4-up
  const sheetW = perSheet === 2 ? 841.89 : 595.28;
  const sheetH = perSheet === 2 ? 595.28 : 841.89;
  const cols = 2;
  const rows = perSheet === 2 ? 1 : 2;
  const margin = 24;
  const gutter = 16;
  const cellW = (sheetW - margin * 2 - gutter * (cols - 1)) / cols;
  const cellH = (sheetH - margin * 2 - gutter * (rows - 1)) / rows;

  for (let i = 0; i < srcCount; i += perSheet) {
    const sheet = out.addPage([sheetW, sheetH]);
    for (let slot = 0; slot < perSheet; slot++) {
      const idx = i + slot;
      if (idx >= srcCount) break;
      const emb = embeddedPages[idx];
      const col = slot % cols;
      const row = Math.floor(slot / cols);

      const scale = Math.min(cellW / emb.width, cellH / emb.height);
      const drawW = emb.width * scale;
      const drawH = emb.height * scale;

      const cellX = margin + col * (cellW + gutter);
      const cellY = sheetH - margin - (row + 1) * cellH - row * gutter;

      sheet.drawPage(emb, {
        x: cellX + (cellW - drawW) / 2,
        y: cellY + (cellH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
      sheet.drawRectangle({
        x: cellX + (cellW - drawW) / 2,
        y: cellY + (cellH - drawH) / 2,
        width: drawW,
        height: drawH,
        borderColor: rgb(0.84, 0.86, 0.9),
        borderWidth: 0.75,
      });
    }
  }

  const saved = await out.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-${perSheet}up.pdf`,
    mimeType: 'application/pdf',
    summary: `Arranged ${srcCount} source pages into ${out.getPageCount()} sheet(s) at ${perSheet} pages per sheet.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}
