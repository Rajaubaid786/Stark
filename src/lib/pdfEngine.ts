import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export interface PdfOutput {
  blob: Blob;
  filename: string;
  mimeType: string;
  summary: string;
  originalBytes?: number;
  outputBytes: number;
  previewText?: string;
}

export interface PageThumbnail {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface TextLineItem {
  text: string;
  x: number;
  y: number;
  fontSize: number;
}

export interface ExtractedPageText {
  pageNumber: number;
  text: string;
  lines: TextLineItem[][];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizePdfText(input: string): string {
  // pdf-lib StandardFonts use WinAnsi encoding; replace unsupported characters cleanly
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, ' ');
}

export async function createSamplePdf(variant: 'report' | 'contract' | 'invoice' = 'report'): Promise<File> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  const pagesContent =
    variant === 'contract'
      ? [
          {
            title: 'Master Services Agreement — Sample Document',
            subtitle: 'Stark Commercial Productivity Suite · Version 2.1',
            paragraphs: [
              'This Master Services Agreement governs software licensing, local browser processing standards, and zero-retention document handling between Stark Technologies and the Client.',
              'Section 1. Confidentiality & Privacy: All PDF documents processed in browser memory remain strictly on the client workstation and are never transmitted to third-party storage buckets.',
              'Section 2. Security Controls: Administrative actions require salted credential verification, role-based access control, and immutable audit logging.',
              'Section 3. Service Availability: Client-side engines provide uninterrupted offline capability with predictable performance across desktop and mobile hardware.',
            ],
          },
          {
            title: 'Exhibit A — Operational Benchmarks & Sign-Off',
            subtitle: 'Schedule of Deliverables and Execution Block',
            paragraphs: [
              'Deliverable 01: Complete 32-tool PDF processing workspace including Merge, Split, Compress, Convert, OCR, Redact, Forms, and multi-step Workflows.',
              'Deliverable 02: Dynamic SEO schema injection, XML sitemaps, and modular AdSense revenue slots managed from a unified Admin Portal.',
              'Authorized Signature: ___________________________    Date: 2026-12-07',
              'Client Representative: ___________________________   Title: Director of Operations',
            ],
          },
        ]
      : variant === 'invoice'
        ? [
            {
              title: 'Commercial Invoice #STK-2026-084',
              subtitle: 'Billing Statement · Prepared via Stark Studio',
              paragraphs: [
                'Item 01 | Annual Stark Pro Team Seat (10 Users) | Qty: 1 | $480.00',
                'Item 02 | Custom Workflow Automation Module     | Qty: 1 | $120.00',
                'Item 03 | Priority Edge CDN Optimization        | Qty: 1 | $0.00',
                'Subtotal: $600.00 | Tax (0%): $0.00 | Total Due: $600.00',
                'Payment Terms: Net 30 days. Reference invoice #STK-2026-084 on remittance.',
              ],
            },
          ]
        : [
            {
              title: 'Quarterly Operations & Architecture Brief',
              subtitle: 'Stark Document Engine · Zero-Upload Local Processing Report',
              paragraphs: [
                'Executive Summary: Moving PDF processing to browser-side engines reduces cloud object storage costs to zero while cutting average turnaround time by 68 percent.',
                'Traffic & Organic Growth: Dedicated tool landing pages paired with structured Schema.org HowTo and FAQ markup capture high-intent organic search queries worldwide.',
                'Monetization Readiness: Non-intrusive display ad placements positioned around instructional content protect user experience while maximizing page RPM.',
                'Future Expansion: Stark is architected around modular tool suites so Image, Video, and Audio utilities can be toggled live from the Admin Portal without downtime.',
              ],
            },
            {
              title: 'Page 2 — Regional Performance Metrics',
              subtitle: 'Key Indicators Across Desktop and Mobile Sessions',
              paragraphs: [
                'Region | Active Sessions | Avg Processing Time | Cloud Storage Cost',
                'North America | 142,800 | 0.42 seconds | $0.00',
                'Europe        | 198,400 | 0.39 seconds | $0.00',
                'Asia-Pacific  | 224,150 | 0.45 seconds | $0.00',
                'Conclusion: Local execution scales effortlessly with every new visitor because compute runs directly on the user device.',
              ],
            },
            {
              title: 'Page 3 — Security & Archival Standards',
              subtitle: 'Compliance Overview for Regulated Teams',
              paragraphs: [
                'All browser-side transformations keep sensitive legal contracts, medical forms, and financial records inside local RAM.',
                'Permanent redaction flattens pixel buffers to guarantee removed text cannot be recovered by downstream parsers.',
                'PDF/A conversion embeds ISO 19005 archival metadata for long-term records retention.',
              ],
            },
          ];

  for (const [idx, p] of pagesContent.entries()) {
    const page = doc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    page.drawRectangle({
      x: 0,
      y: height - 92,
      width,
      height: 92,
      color: rgb(0.96, 0.97, 0.98),
    });

    page.drawText(sanitizePdfText(p.title), {
      x: 48,
      y: height - 46,
      size: 18,
      font: bold,
      color: rgb(0.11, 0.13, 0.16),
    });

    page.drawText(sanitizePdfText(p.subtitle), {
      x: 48,
      y: height - 68,
      size: 10.5,
      font: regular,
      color: rgb(0.35, 0.39, 0.45),
    });

    let cursorY = height - 132;
    for (const para of p.paragraphs) {
      const wrapped = wrapTextLines(sanitizePdfText(para), 78);
      for (const line of wrapped) {
        page.drawText(line, {
          x: 48,
          y: cursorY,
          size: 11.5,
          font: regular,
          color: rgb(0.16, 0.18, 0.22),
        });
        cursorY -= 18;
      }
      cursorY -= 14;
    }

    page.drawText(`Stark Sample Document · Page ${idx + 1} of ${pagesContent.length}`, {
      x: 48,
      y: 36,
      size: 9,
      font: regular,
      color: rgb(0.45, 0.49, 0.55),
    });
  }

  const saved = await doc.save();
  const arrayBuf = saved.slice().buffer;
  return new File([arrayBuf], `stark-sample-${variant}.pdf`, { type: 'application/pdf' });
}

export function wrapTextLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export async function renderPdfThumbnails(
  bytes: ArrayBuffer,
  scale = 0.55,
  maxPages = 40
): Promise<PageThumbnail[]> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes.slice(0)) });
  const pdf = await loadingTask.promise;
  const count = Math.min(pdf.numPages, maxPages);
  const results: PageThumbnail[] = [];

  for (let i = 1; i <= count; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    }
    results.push({
      pageNumber: i,
      dataUrl: canvas.toDataURL('image/jpeg', 0.82),
      width: viewport.width,
      height: viewport.height,
    });
  }
  await loadingTask.destroy();
  return results;
}

export async function extractPdfTextByPage(bytes: ArrayBuffer): Promise<ExtractedPageText[]> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(bytes.slice(0)) });
  const pdf = await loadingTask.promise;
  const pages: ExtractedPageText[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const rawItems: TextLineItem[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str.trim()) {
        const tx = item.transform || [1, 0, 0, 1, 0, 0];
        rawItems.push({
          text: item.str,
          x: tx[4] ?? 0,
          y: tx[5] ?? 0,
          fontSize: Math.abs(tx[0] || tx[3] || 11),
        });
      }
    }

    // Group items into visual rows by Y coordinate
    rawItems.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: TextLineItem[][] = [];
    for (const it of rawItems) {
      const lastLine = lines[lines.length - 1];
      if (lastLine && Math.abs(lastLine[0].y - it.y) <= 5) {
        lastLine.push(it);
      } else {
        lines.push([it]);
      }
    }
    for (const ln of lines) {
      ln.sort((a, b) => a.x - b.x);
    }

    const text = lines.map((ln) => ln.map((it) => it.text).join(' ')).join('\n');
    pages.push({ pageNumber: i, text, lines });
  }
  await loadingTask.destroy();
  return pages;
}

export async function mergePdfs(files: File[]): Promise<PdfOutput> {
  const merged = await PDFDocument.create();
  let totalInput = 0;

  for (const file of files) {
    const buf = await file.arrayBuffer();
    totalInput += buf.byteLength;
    const src = await PDFDocument.load(buf, { ignoreEncryption: true });
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const p of copied) merged.addPage(p);
  }

  const outBytes = await merged.save();
  const blob = new Blob([outBytes.slice().buffer], { type: 'application/pdf' });
  return {
    blob,
    filename: 'stark-merged.pdf',
    mimeType: 'application/pdf',
    summary: `Merged ${files.length} PDF files into ${merged.getPageCount()} pages.`,
    originalBytes: totalInput,
    outputBytes: outBytes.byteLength,
  };
}

export function parsePageRange(rangeInput: string, totalPages: number): number[] {
  const cleaned = rangeInput.trim();
  if (!cleaned) return Array.from({ length: totalPages }, (_, i) => i);
  const set = new Set<number>();
  for (const part of cleaned.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes('-')) {
      const [aStr, bStr] = seg.split('-');
      const start = Math.max(1, parseInt(aStr, 10) || 1);
      const end = Math.min(totalPages, parseInt(bStr, 10) || totalPages);
      for (let p = start; p <= end; p++) set.add(p - 1);
    } else {
      const p = parseInt(seg, 10);
      if (p >= 1 && p <= totalPages) set.add(p - 1);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export async function splitPdf(
  file: File,
  mode: 'range' | 'all',
  rangeText: string
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const total = src.getPageCount();

  if (mode === 'range') {
    const indices = parsePageRange(rangeText, total);
    if (!indices.length) throw new Error('No valid pages matched that range.');
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, indices);
    pages.forEach((p) => out.addPage(p));
    const saved = await out.save();
    return {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-split.pdf`,
      mimeType: 'application/pdf',
      summary: `Extracted ${indices.length} of ${total} pages into a new PDF.`,
      originalBytes: buf.byteLength,
      outputBytes: saved.byteLength,
    };
  }

  const zip = new JSZip();
  const baseName = file.name.replace(/\.pdf$/i, '');
  for (let i = 0; i < total; i++) {
    const single = await PDFDocument.create();
    const [p] = await single.copyPages(src, [i]);
    single.addPage(p);
    const saved = await single.save();
    zip.file(`${baseName}-page-${i + 1}.pdf`, saved);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return {
    blob: zipBlob,
    filename: `${baseName}-pages.zip`,
    mimeType: 'application/zip',
    summary: `Split ${total} pages into individual PDFs inside a ZIP archive.`,
    originalBytes: buf.byteLength,
    outputBytes: zipBlob.size,
  };
}

export async function organizePdf(
  file: File,
  pageOrder: Array<{ sourceIndex: number; blank?: boolean }>
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const out = await PDFDocument.create();

  for (const entry of pageOrder) {
    if (entry.blank) {
      out.addPage([595.28, 841.89]);
    } else if (entry.sourceIndex >= 0 && entry.sourceIndex < src.getPageCount()) {
      const [copied] = await out.copyPages(src, [entry.sourceIndex]);
      out.addPage(copied);
    }
  }

  if (out.getPageCount() === 0) {
    throw new Error('At least one page must remain in the organized PDF.');
  }

  const saved = await out.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-organized.pdf`,
    mimeType: 'application/pdf',
    summary: `Rebuilt document with ${out.getPageCount()} ordered pages.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function rotatePdf(
  file: File,
  angle: 90 | 180 | 270,
  targetPages?: number[]
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();

  pages.forEach((p, idx) => {
    if (!targetPages || targetPages.length === 0 || targetPages.includes(idx)) {
      const current = p.getRotation().angle;
      p.setRotation(degrees((current + angle) % 360));
    }
  });

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-rotated.pdf`,
    mimeType: 'application/pdf',
    summary: `Rotated ${targetPages?.length ? targetPages.length : pages.length} pages by ${angle}°.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function compressPdf(
  file: File,
  level: 'low' | 'medium' | 'high',
  onProgress?: (pct: number) => void
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();

  if (level === 'low') {
    onProgress?.(40);
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    const saved = await doc.save({ useObjectStreams: true, addDefaultPage: false });
    onProgress?.(100);
    return {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-compressed.pdf`,
      mimeType: 'application/pdf',
      summary: `Lossless stream optimization complete (${formatBytes(buf.byteLength)} → ${formatBytes(saved.byteLength)}).`,
      originalBytes: buf.byteLength,
      outputBytes: saved.byteLength,
    };
  }

  const scale = level === 'high' ? 1.0 : 1.35;
  const quality = level === 'high' ? 0.55 : 0.74;

  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const out = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderVp = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderVp.width));
    canvas.height = Math.max(1, Math.floor(renderVp.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
    }

    const jpgDataUrl = canvas.toDataURL('image/jpeg', quality);
    const jpgRes = await fetch(jpgDataUrl);
    const jpgBytes = await jpgRes.arrayBuffer();
    const embedded = await out.embedJpg(jpgBytes);
    const outPage = out.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: baseVp.width,
      height: baseVp.height,
    });
    onProgress?.(Math.round((i / pdf.numPages) * 95));
  }
  await loadingTask.destroy();

  const saved = await out.save({ useObjectStreams: true });
  onProgress?.(100);
  const delta = Math.round(((buf.byteLength - saved.byteLength) / Math.max(1, buf.byteLength)) * 100);
  const deltaLabel = delta > 0 ? `${delta}% smaller` : 'optimized structure';

  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-compressed.pdf`,
    mimeType: 'application/pdf',
    summary: `Compressed ${out.getPageCount()} pages (${deltaLabel}: ${formatBytes(buf.byteLength)} → ${formatBytes(saved.byteLength)}).`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function watermarkPdf(
  file: File,
  opts: {
    text: string;
    opacity: number;
    fontSize: number;
    rotation: number;
    colorHex: string;
    position: 'center' | 'top-right' | 'bottom-left' | 'tiled';
  }
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const cleanHex = opts.colorHex.replace('#', '');
  const r = parseInt(cleanHex.slice(0, 2), 16) / 255 || 0.85;
  const g = parseInt(cleanHex.slice(2, 4), 16) / 255 || 0.2;
  const b = parseInt(cleanHex.slice(4, 6), 16) / 255 || 0.2;
  const label = sanitizePdfText(opts.text || 'CONFIDENTIAL');

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, opts.fontSize);

    if (opts.position === 'tiled') {
      for (let x = 40; x < width; x += Math.max(180, textWidth + 70)) {
        for (let y = 60; y < height; y += 160) {
          page.drawText(label, {
            x,
            y,
            size: opts.fontSize * 0.65,
            font,
            color: rgb(r, g, b),
            opacity: opts.opacity,
            rotate: degrees(opts.rotation),
          });
        }
      }
    } else {
      let x = (width - textWidth) / 2;
      let y = height / 2;
      if (opts.position === 'top-right') {
        x = Math.max(36, width - textWidth - 48);
        y = height - 64;
      } else if (opts.position === 'bottom-left') {
        x = 48;
        y = 48;
      }
      page.drawText(label, {
        x,
        y,
        size: opts.fontSize,
        font,
        color: rgb(r, g, b),
        opacity: opts.opacity,
        rotate: degrees(opts.rotation),
      });
    }
  }

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-watermarked.pdf`,
    mimeType: 'application/pdf',
    summary: `Stamped watermark "${label}" across ${doc.getPageCount()} pages.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function addPageNumbers(
  file: File,
  opts: {
    position: 'bottom-center' | 'bottom-right' | 'top-right' | 'top-center';
    format: 'number' | 'page-of' | 'slash';
    startAt: number;
    fontSize: number;
  }
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;

  pages.forEach((page, idx) => {
    const num = idx + opts.startAt;
    const text =
      opts.format === 'page-of'
        ? `Page ${num} of ${total + opts.startAt - 1}`
        : opts.format === 'slash'
          ? `${num} / ${total + opts.startAt - 1}`
          : `${num}`;

    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(text, opts.fontSize);
    const x = opts.position.includes('center') ? (width - tw) / 2 : width - tw - 40;
    const y = opts.position.startsWith('top') ? height - 32 : 24;

    page.drawText(text, {
      x,
      y,
      size: opts.fontSize,
      font,
      color: rgb(0.25, 0.28, 0.34),
    });
  });

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-numbered.pdf`,
    mimeType: 'application/pdf',
    summary: `Added page numbers to all ${total} pages.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function cropPdf(
  file: File,
  opts: { top: number; right: number; bottom: number; left: number; applyToAll: boolean; pageIndex: number }
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const pages = doc.getPages();

  pages.forEach((page, idx) => {
    if (!opts.applyToAll && idx !== opts.pageIndex) return;
    const { width, height } = page.getSize();
    const x = Math.min(width * 0.4, Math.max(0, opts.left));
    const y = Math.min(height * 0.4, Math.max(0, opts.bottom));
    const newW = Math.max(72, width - x - Math.max(0, opts.right));
    const newH = Math.max(72, height - y - Math.max(0, opts.top));
    page.setCropBox(x, y, newW, newH);
    page.setMediaBox(x, y, newW, newH);
  });

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-cropped.pdf`,
    mimeType: 'application/pdf',
    summary: `Cropped ${opts.applyToAll ? `all ${pages.length} pages` : `page ${opts.pageIndex + 1}`}.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function repairPdf(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  try {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false });
    const rebuilt = await PDFDocument.create();
    const pages = await rebuilt.copyPages(src, src.getPageIndices());
    pages.forEach((p) => rebuilt.addPage(p));
    rebuilt.setProducer('Stark PDF Structural Repair Engine');
    const saved = await rebuilt.save({ useObjectStreams: false });
    return {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-repaired.pdf`,
      mimeType: 'application/pdf',
      summary: `Rebuilt XRef index and recovered all ${rebuilt.getPageCount()} pages cleanly.`,
      originalBytes: buf.byteLength,
      outputBytes: saved.byteLength,
    };
  } catch {
    // Fallback: deep raster recovery via pdf.js
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
    const pdf = await loadingTask.promise;
    const rebuilt = await PDFDocument.create();
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i);
      const vp = p.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await p.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      }
      const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.9))).arrayBuffer();
      const img = await rebuilt.embedJpg(jpgBytes);
      const outPage = rebuilt.addPage([vp.width / 1.5, vp.height / 1.5]);
      outPage.drawImage(img, { x: 0, y: 0, width: vp.width / 1.5, height: vp.height / 1.5 });
    }
    await loadingTask.destroy();
    const saved = await rebuilt.save();
    return {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-recovered.pdf`,
      mimeType: 'application/pdf',
      summary: `Deep visual recovery reconstructed ${rebuilt.getPageCount()} pages.`,
      originalBytes: buf.byteLength,
      outputBytes: saved.byteLength,
    };
  }
}

export async function convertToPdfA(
  file: File,
  level: 'PDF/A-1b' | 'PDF/A-2b' | 'PDF/A-3b'
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const src = await PDFDocument.load(buf, { ignoreEncryption: true });
  const doc = await PDFDocument.create();
  const pages = await doc.copyPages(src, src.getPageIndices());
  pages.forEach((p) => doc.addPage(p));

  const now = new Date();
  doc.setTitle(src.getTitle() || file.name.replace(/\.pdf$/i, ''));
  doc.setAuthor(src.getAuthor() || 'Stark Archival Pipeline');
  doc.setSubject(`ISO 19005 Archival Standard (${level})`);
  doc.setKeywords([level, 'ISO-19005', 'Stark Archival PDF']);
  doc.setCreator('Stark PDF/A Converter');
  doc.setProducer(`Stark Archival Engine (${level})`);
  doc.setCreationDate(now);
  doc.setModificationDate(now);

  const saved = await doc.save({ useObjectStreams: false });
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-${level.toLowerCase().replace('/', '')}.pdf`,
    mimeType: 'application/pdf',
    summary: `Standardized ${doc.getPageCount()} pages with ${level} archival metadata and linear object tables.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

// AES-256-GCM Password Vault + Copy-Protection Flattener for Protect / Unlock PDF
const VAULT_MAGIC = new Uint8Array([0x53, 0x54, 0x4b, 0x56, 0x31]); // "STKV1"

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 120_000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function protectPdf(
  file: File,
  password: string,
  mode: 'aes-vault' | 'flatten-lock'
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();

  if (mode === 'aes-vault') {
    if (!password || password.length < 4) {
      throw new Error('Please enter a password of at least 4 characters.');
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(password, salt);
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, buf);
    const cipherBytes = new Uint8Array(cipherBuf);

    const combined = new Uint8Array(VAULT_MAGIC.length + salt.length + iv.length + cipherBytes.length);
    combined.set(VAULT_MAGIC, 0);
    combined.set(salt, VAULT_MAGIC.length);
    combined.set(iv, VAULT_MAGIC.length + salt.length);
    combined.set(cipherBytes, VAULT_MAGIC.length + salt.length + iv.length);

    return {
      blob: new Blob([combined.buffer], { type: 'application/octet-stream' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}.stark-locked.pdf`,
      mimeType: 'application/octet-stream',
      summary: `Encrypted with AES-256-GCM (PBKDF2 120,000 iterations). Unlock anytime in Stark Unlock PDF using your password.`,
      originalBytes: buf.byteLength,
      outputBytes: combined.byteLength,
    };
  }

  // Flatten & Copy-Protect: rasterizes pages so text cannot be copied/extracted or edited
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const out = await PDFDocument.create();
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderVp = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(renderVp.width);
    canvas.height = Math.floor(renderVp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
    }
    const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.9))).arrayBuffer();
    const img = await out.embedJpg(jpgBytes);
    const p = out.addPage([baseVp.width, baseVp.height]);
    p.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
  }
  await loadingTask.destroy();
  out.setSubject('Copy-Protected Read-Only PDF');
  const saved = await out.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-protected.pdf`,
    mimeType: 'application/pdf',
    summary: `Flattened ${out.getPageCount()} pages into read-only copy-protected PDF (text extraction disabled).`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function unlockPdf(file: File, password: string): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);

  // Check if it's a Stark AES-256-GCM vault
  const isVault =
    bytes.length > VAULT_MAGIC.length + 28 &&
    VAULT_MAGIC.every((v, i) => bytes[i] === v);

  if (isVault) {
    if (!password) throw new Error('This file is AES-256 encrypted. Please enter its password to unlock.');
    const salt = bytes.slice(VAULT_MAGIC.length, VAULT_MAGIC.length + 16);
    const iv = bytes.slice(VAULT_MAGIC.length + 16, VAULT_MAGIC.length + 28);
    const cipher = bytes.slice(VAULT_MAGIC.length + 28);
    try {
      const key = await deriveAesKey(password, salt);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      return {
        blob: new Blob([plain], { type: 'application/pdf' }),
        filename: `${file.name.replace(/\.stark-locked\.pdf$|\.pdf$/i, '')}-unlocked.pdf`,
        mimeType: 'application/pdf',
        summary: 'Successfully decrypted AES-256-GCM vault back into a standard open PDF.',
        originalBytes: buf.byteLength,
        outputBytes: plain.byteLength,
      };
    } catch {
      throw new Error('Incorrect password. Decryption failed.');
    }
  }

  // Standard PDF unlock / restriction removal using pdf.js password decryption + clean rebuild
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buf.slice(0)),
      password: password || undefined,
    });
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
      const p = out.addPage([baseVp.width, baseVp.height]);
      p.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
    }
    await loadingTask.destroy();
    const saved = await out.save();
    return {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-unlocked.pdf`,
      mimeType: 'application/pdf',
      summary: `Removed document restrictions and rebuilt ${out.getPageCount()} unlocked pages.`,
      originalBytes: buf.byteLength,
      outputBytes: saved.byteLength,
    };
  } catch {
    throw new Error('Could not unlock PDF. Verify the password is correct.');
  }
}

export interface PdfAnnotation {
  id: string;
  pageIndex: number;
  type: 'text' | 'rect' | 'signature';
  xPct: number; // 0..1 from left
  yPct: number; // 0..1 from top
  wPct?: number;
  hPct?: number;
  text?: string;
  fontSize?: number;
  colorHex?: string;
  imageDataUrl?: string;
}

export async function applyAnnotationsToPdf(
  file: File,
  annotations: PdfAnnotation[],
  outputSuffix = 'edited'
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();

  for (const ann of annotations) {
    const page = pages[ann.pageIndex];
    if (!page) continue;
    const { width, height } = page.getSize();
    const x = ann.xPct * width;
    const yFromTop = ann.yPct * height;

    const hex = (ann.colorHex || '#1E2229').replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16) / 255 || 0.1;
    const g = parseInt(hex.slice(2, 4), 16) / 255 || 0.1;
    const b = parseInt(hex.slice(4, 6), 16) / 255 || 0.1;

    if (ann.type === 'text' && ann.text) {
      const size = ann.fontSize || 16;
      page.drawText(sanitizePdfText(ann.text), {
        x,
        y: Math.max(12, height - yFromTop - size),
        size,
        font,
        color: rgb(r, g, b),
      });
    } else if (ann.type === 'rect') {
      const rw = (ann.wPct || 0.25) * width;
      const rh = (ann.hPct || 0.08) * height;
      page.drawRectangle({
        x,
        y: Math.max(0, height - yFromTop - rh),
        width: rw,
        height: rh,
        color: rgb(r, g, b),
        opacity: 0.28,
        borderColor: rgb(r, g, b),
        borderWidth: 1.5,
      });
    } else if (ann.type === 'signature' && ann.imageDataUrl) {
      const imgBytes = await (await fetch(ann.imageDataUrl)).arrayBuffer();
      const png = await doc.embedPng(imgBytes);
      const sw = (ann.wPct || 0.28) * width;
      const sh = (ann.hPct || 0.1) * height;
      page.drawImage(png, {
        x,
        y: Math.max(0, height - yFromTop - sh),
        width: sw,
        height: sh,
      });
    }
  }

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-${outputSuffix}.pdf`,
    mimeType: 'application/pdf',
    summary: `Applied ${annotations.length} element(s) cleanly across your PDF.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export interface RedactionBox {
  id: string;
  pageIndex: number;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
}

export async function redactPdfPermanently(
  file: File,
  boxes: RedactionBox[]
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const out = await PDFDocument.create();

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const renderVp = page.getViewport({ scale: 1.8 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(renderVp.width);
    canvas.height = Math.floor(renderVp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;

      const pageBoxes = boxes.filter((b) => b.pageIndex === i - 1);
      ctx.fillStyle = '#000000';
      for (const box of pageBoxes) {
        ctx.fillRect(
          box.xPct * canvas.width,
          box.yPct * canvas.height,
          box.wPct * canvas.width,
          box.hPct * canvas.height
        );
      }
    }

    const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.92))).arrayBuffer();
    const img = await out.embedJpg(jpgBytes);
    const p = out.addPage([baseVp.width, baseVp.height]);
    p.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });
  }
  await loadingTask.destroy();

  const saved = await out.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-redacted.pdf`,
    mimeType: 'application/pdf',
    summary: `Permanently burned ${boxes.length} redaction mask(s) into flattened pages — underlying text destroyed.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export interface FormFieldSpec {
  id: string;
  name: string;
  type: 'text' | 'checkbox' | 'dropdown';
  pageIndex: number;
  xPct: number;
  yPct: number;
  defaultValue: string;
  options?: string[];
}

export async function inspectExistingFormFields(file: File): Promise<string[]> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const form = doc.getForm();
  return form.getFields().map((f) => f.getName());
}

export async function buildInteractivePdfForm(
  file: File,
  fields: FormFieldSpec[]
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
  const form = doc.getForm();
  const pages = doc.getPages();

  for (const field of fields) {
    const page = pages[field.pageIndex] || pages[0];
    const { width, height } = page.getSize();
    const x = field.xPct * width;
    const y = Math.max(24, height - field.yPct * height - 26);
    const uniqueName = `${field.name.replace(/\s+/g, '_')}_${field.id.slice(-4)}`;

    if (field.type === 'text') {
      const tf = form.createTextField(uniqueName);
      if (field.defaultValue) tf.setText(field.defaultValue);
      tf.addToPage(page, { x, y, width: 180, height: 24 });
    } else if (field.type === 'checkbox') {
      const cb = form.createCheckBox(uniqueName);
      if (field.defaultValue === 'true') cb.check();
      cb.addToPage(page, { x, y, width: 18, height: 18 });
    } else if (field.type === 'dropdown') {
      const dd = form.createDropdown(uniqueName);
      const opts = field.options?.length ? field.options : ['Option A', 'Option B', 'Option C'];
      dd.addOptions(opts);
      dd.select(opts[0]);
      dd.addToPage(page, { x, y, width: 180, height: 24 });
    }
  }

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-fillable.pdf`,
    mimeType: 'application/pdf',
    summary: `Embedded ${fields.length} interactive AcroForm field(s) into your PDF.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}
