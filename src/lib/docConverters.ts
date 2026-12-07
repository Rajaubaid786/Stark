import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import Tesseract from 'tesseract.js';
import {
  extractPdfTextByPage,
  sanitizePdfText,
  wrapTextLines,
  type PdfOutput,
} from './pdfEngine.ts';

function xmlEsc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function colLetter(idx: number): string {
  let n = idx;
  let out = '';
  while (n >= 0) {
    out = String.fromCharCode((n % 26) + 65) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

// Native zero-dependency OOXML .xlsx generator via JSZip
async function buildXlsxBlob(sheets: Array<{ name: string; rows: string[][] }>): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map(
        (s, i) =>
          `<sheet name="${xmlEsc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`
  );

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
</Relationships>`
  );

  sheets.forEach((s, idx) => {
    const rowsXml = s.rows
      .map((row, rIdx) => {
        const cells = row
          .map(
            (val, cIdx) =>
              `<c r="${colLetter(cIdx)}${rIdx + 1}" t="inlineStr"><is><t>${xmlEsc(val)}</t></is></c>`
          )
          .join('');
        return `<row r="${rIdx + 1}">${cells}</row>`;
      })
      .join('\n    ');

    zip.file(
      `xl/worksheets/sheet${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${rowsXml}
  </sheetData>
</worksheet>`
    );
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

// Native zero-dependency OOXML .pptx generator via JSZip (16:9 image slides)
async function buildPptxBlob(slideJpegBase64List: string[]): Promise<Blob> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideJpegBase64List
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n  ')}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>
    ${slideJpegBase64List
      .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 1}"/>`)
      .join('\n    ')}
  </p:sldIdLst>
  <p:sldSz cx="9144000" cy="5143500" type="screen16x9"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${slideJpegBase64List
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ')}
</Relationships>`
  );

  slideJpegBase64List.forEach((b64, i) => {
    const n = i + 1;
    zip.file(`ppt/media/image${n}.jpeg`, b64, { base64: true });
    zip.file(
      `ppt/slides/_rels/slide${n}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${n}.jpeg"/>
</Relationships>`
    );
    zip.file(
      `ppt/slides/slide${n}.xml`,
      `<?xml version="1.0" encoding="UTF-8"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:pic>
        <p:nvPicPr><p:cNvPr id="2" name="Page ${n}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr>
          <a:xfrm><a:off x="457200" y="228600"/><a:ext cx="8229600" cy="4686300"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`
    );
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

export async function pdfToJpg(
  file: File,
  quality = 0.88,
  scale = 1.6,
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
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/jpeg', quality)
    );
    await loadingTask.destroy();
    onProgress?.(100);
    return {
      blob,
      filename: `${baseName}-page-1.jpg`,
      mimeType: 'image/jpeg',
      summary: 'Exported page 1 to a crisp JPG image.',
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
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64 = dataUrl.split(',')[1] || '';
    zip.file(`${baseName}-page-${i}.jpg`, base64, { base64: true });
    onProgress?.(Math.round((i / pdf.numPages) * 95));
  }
  await loadingTask.destroy();
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100);

  return {
    blob: zipBlob,
    filename: `${baseName}-images.zip`,
    mimeType: 'application/zip',
    summary: `Exported ${pdf.numPages} PDF pages as JPG images inside a ZIP archive.`,
    originalBytes: buf.byteLength,
    outputBytes: zipBlob.size,
  };
}

export async function imagesToPdf(
  files: File[],
  opts: { orientation: 'portrait' | 'landscape'; margin: number; enhanceScan?: boolean }
): Promise<PdfOutput> {
  const doc = await PDFDocument.create();
  let totalIn = 0;

  for (const file of files) {
    totalIn += file.size;
    const imgUrl = URL.createObjectURL(file);
    try {
      const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Unable to decode image ${file.name}`));
        el.src = imgUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = imgEl.naturalWidth;
      canvas.height = imgEl.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (opts.enhanceScan) {
        ctx.filter = 'grayscale(100%) contrast(155%) brightness(108%)';
      }
      ctx.drawImage(imgEl, 0, 0);

      const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.9))).arrayBuffer();
      const embedded = await doc.embedJpg(jpgBytes);

      const pageW = opts.orientation === 'landscape' ? 841.89 : 595.28;
      const pageH = opts.orientation === 'landscape' ? 595.28 : 841.89;
      const page = doc.addPage([pageW, pageH]);

      const availW = pageW - opts.margin * 2;
      const availH = pageH - opts.margin * 2;
      const ratio = Math.min(availW / embedded.width, availH / embedded.height);
      const drawW = embedded.width * ratio;
      const drawH = embedded.height * ratio;

      page.drawImage(embedded, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: opts.enhanceScan ? 'stark-scanned.pdf' : 'stark-images.pdf',
    mimeType: 'application/pdf',
    summary: `Compiled ${files.length} image(s) into a ${opts.orientation} PDF.`,
    originalBytes: totalIn,
    outputBytes: saved.byteLength,
  };
}

export async function pdfToWord(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const pages = await extractPdfTextByPage(buf);
  const children: Paragraph[] = [];

  for (const p of pages) {
    children.push(
      new Paragraph({
        text: `Page ${p.pageNumber}`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 120 },
      })
    );
    const lines = p.text.split('\n').filter((l) => l.trim());
    if (lines.length === 0) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: '(No selectable text detected on this page — use OCR PDF for scans.)', italics: true })],
        })
      );
    } else {
      for (const ln of lines) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: ln })],
            spacing: { after: 100 },
          })
        );
      }
    }
  }

  const docxDoc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(docxDoc);
  return {
    blob,
    filename: `${file.name.replace(/\.pdf$/i, '')}.docx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    summary: `Converted ${pages.length} PDF page(s) into an editable Word (.docx) document.`,
    originalBytes: buf.byteLength,
    outputBytes: blob.size,
  };
}

export async function pdfToPowerpoint(file: File, onProgress?: (pct: number) => void): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const slideImages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1.45 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.88);
    slideImages.push(imgData.split(',')[1] || '');
    onProgress?.(Math.round((i / pdf.numPages) * 90));
  }
  await loadingTask.destroy();

  const pptxBlob = await buildPptxBlob(slideImages);
  onProgress?.(100);
  return {
    blob: pptxBlob,
    filename: `${file.name.replace(/\.pdf$/i, '')}.pptx`,
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    summary: `Converted ${slideImages.length} PDF page(s) into a PowerPoint (.pptx) presentation.`,
    originalBytes: buf.byteLength,
    outputBytes: pptxBlob.size,
  };
}

export async function pdfToExcel(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const pages = await extractPdfTextByPage(buf);
  const sheets = pages.map((p) => {
    const rows: string[][] = p.lines.map((lineItems) => {
      const joined = lineItems.map((it) => it.text).join(' ');
      if (joined.includes('|')) {
        return joined.split('|').map((c) => c.trim());
      }
      const cols: string[] = [];
      let cur = '';
      let prevX = -1;
      for (const item of lineItems) {
        if (prevX >= 0 && item.x - prevX > 42) {
          cols.push(cur.trim());
          cur = item.text;
        } else {
          cur = cur ? `${cur} ${item.text}` : item.text;
        }
        prevX = item.x + item.text.length * 4;
      }
      if (cur.trim()) cols.push(cur.trim());
      return cols;
    });
    return {
      name: `Page_${p.pageNumber}`,
      rows: rows.length ? rows : [['No tabular text detected']],
    };
  });

  const blob = await buildXlsxBlob(sheets);
  return {
    blob,
    filename: `${file.name.replace(/\.pdf$/i, '')}.xlsx`,
    mimeType: blob.type,
    summary: `Extracted ${pages.length} worksheet(s) into an Excel (.xlsx) workbook.`,
    originalBytes: buf.byteLength,
    outputBytes: blob.size,
  };
}

async function createPaginatedTextPdf(title: string, lines: string[], landscape = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  const pageW = landscape ? 841.89 : 595.28;
  const pageH = landscape ? 595.28 : 841.89;
  const maxChars = landscape ? 115 : 82;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - 54;

  page.drawText(sanitizePdfText(title), {
    x: 44,
    y,
    size: 16,
    font: bold,
    color: rgb(0.1, 0.12, 0.16),
  });
  y -= 28;

  for (const rawLine of lines) {
    const wrapped = wrapTextLines(sanitizePdfText(rawLine), maxChars);
    for (const wLine of wrapped) {
      if (y < 48) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - 48;
      }
      page.drawText(wLine, {
        x: 44,
        y,
        size: 10.5,
        font: regular,
        color: rgb(0.16, 0.18, 0.22),
      });
      y -= 15;
    }
    y -= 4;
  }

  return doc.save();
}

export async function wordToPdf(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  let rawText = '';
  if (/\.docx$/i.test(file.name)) {
    const result = await mammoth.extractRawText({ arrayBuffer: buf });
    rawText = result.value;
  } else {
    rawText = new TextDecoder().decode(buf);
  }
  const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const saved = await createPaginatedTextPdf(
    file.name.replace(/\.(docx|doc|txt|rtf)$/i, ''),
    lines.length ? lines : ['(Empty document)']
  );
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.(docx|doc|txt|rtf)$/i, '')}.pdf`,
    mimeType: 'application/pdf',
    summary: `Converted Word document (${lines.length} paragraphs) to PDF locally.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function excelToPdf(file: File, landscape = true): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const lines: string[] = [];

  if (/\.csv$/i.test(file.name)) {
    const raw = new TextDecoder().decode(buf);
    for (const row of raw.split(/\r?\n/)) {
      if (row.trim()) lines.push(row.split(',').map((c) => c.trim().replace(/^"|"$/g, '')).join('  |  '));
    }
  } else {
    // Parse OOXML .xlsx via JSZip + DOMParser safely
    const zip = await JSZip.loadAsync(buf);
    const parser = new DOMParser();
    const sharedStrings: string[] = [];
    const ssFile = zip.files['xl/sharedStrings.xml'];
    if (ssFile) {
      const ssDoc = parser.parseFromString(await ssFile.async('string'), 'application/xml');
      for (const si of Array.from(ssDoc.getElementsByTagName('si'))) {
        sharedStrings.push((si.textContent || '').trim());
      }
    }

    const sheetPaths = Object.keys(zip.files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort();

    for (const [idx, sp] of sheetPaths.entries()) {
      lines.push(`--- Sheet ${idx + 1} ---`);
      const xmlDoc = parser.parseFromString(await zip.files[sp].async('string'), 'application/xml');
      const rows = Array.from(xmlDoc.getElementsByTagName('row'));
      for (const r of rows) {
        const vals = Array.from(r.getElementsByTagName('c')).map((cell) => {
          const type = cell.getAttribute('t');
          if (type === 's') {
            const vIdx = Number(cell.getElementsByTagName('v')[0]?.textContent || 0);
            return sharedStrings[vIdx] || '';
          }
          if (type === 'inlineStr') {
            return (cell.textContent || '').trim();
          }
          return (cell.getElementsByTagName('v')[0]?.textContent || '').trim();
        });
        const joined = vals.filter(Boolean).join('  |  ');
        if (joined) lines.push(joined);
      }
      lines.push('');
    }
  }

  const saved = await createPaginatedTextPdf(
    file.name.replace(/\.(xlsx|xls|csv)$/i, ''),
    lines.length ? lines : ['(Empty spreadsheet)'],
    landscape
  );
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.(xlsx|xls|csv)$/i, '')}.pdf`,
    mimeType: 'application/pdf',
    summary: `Converted spreadsheet (${lines.length} row entries) to PDF.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function powerpointToPdf(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const slideFiles = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
      const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
      return na - nb;
    });

  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  if (slideFiles.length === 0) {
    throw new Error('No PPTX slides detected. Please upload a valid .pptx presentation.');
  }

  const parser = new DOMParser();
  for (const [idx, slidePath] of slideFiles.entries()) {
    const xmlStr = await zip.files[slidePath].async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const textNodes = Array.from(xmlDoc.getElementsByTagName('a:t'));
    const texts = textNodes.map((n) => (n.textContent || '').trim()).filter(Boolean);

    const page = doc.addPage([841.89, 473.56]);
    page.drawRectangle({ x: 0, y: 0, width: 841.89, height: 473.56, color: rgb(0.985, 0.988, 0.992) });
    page.drawText(sanitizePdfText(texts[0] || `Slide ${idx + 1}`), {
      x: 48,
      y: 410,
      size: 22,
      font: bold,
      color: rgb(0.1, 0.12, 0.16),
    });

    let y = 360;
    for (const line of texts.slice(1)) {
      for (const wrapped of wrapTextLines(sanitizePdfText(line), 95)) {
        if (y < 40) break;
        page.drawText(`• ${wrapped}`, {
          x: 52,
          y,
          size: 13,
          font: regular,
          color: rgb(0.2, 0.23, 0.28),
        });
        y -= 20;
      }
      y -= 6;
    }

    page.drawText(`Slide ${idx + 1} of ${slideFiles.length}`, {
      x: 740,
      y: 22,
      size: 10,
      font: regular,
      color: rgb(0.45, 0.49, 0.55),
    });
  }

  const saved = await doc.save();
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pptx$/i, '')}.pdf`,
    mimeType: 'application/pdf',
    summary: `Converted ${slideFiles.length} presentation slide(s) to widescreen PDF.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
  };
}

export async function htmlToPdf(htmlInput: string, docTitle = 'Web Document'): Promise<PdfOutput> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(htmlInput, 'text/html');
  parsed.querySelectorAll('script, style, iframe, object, embed').forEach((el) => el.remove());

  const lines: string[] = [];
  const walker = parsed.createTreeWalker(parsed.body, NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode() as HTMLElement | null;
  while (node) {
    const tag = node.tagName.toLowerCase();
    if (['h1', 'h2', 'h3', 'p', 'li', 'blockquote', 'tr'].includes(tag)) {
      const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) {
        lines.push(tag === 'li' ? `• ${txt}` : txt);
      }
    }
    node = walker.nextNode() as HTMLElement | null;
  }

  if (lines.length === 0) {
    const fallback = (parsed.body.textContent || '').trim();
    if (fallback) lines.push(...fallback.split(/\r?\n/).filter(Boolean));
  }

  const saved = await createPaginatedTextPdf(
    parsed.title || docTitle,
    lines.length ? lines : ['(No readable text found in HTML markup)']
  );
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${(parsed.title || docTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
    mimeType: 'application/pdf',
    summary: `Converted sanitized HTML markup (${lines.length} content blocks) into PDF.`,
    outputBytes: saved.byteLength,
  };
}

export async function pdfToMarkdown(file: File): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const pages = await extractPdfTextByPage(buf);
  const mdBlocks: string[] = [`# ${file.name.replace(/\.pdf$/i, '')}\n`];

  for (const p of pages) {
    mdBlocks.push(`\n---\n\n## Page ${p.pageNumber}\n`);
    for (const lineItems of p.lines) {
      const avgFont = lineItems.reduce((s, i) => s + i.fontSize, 0) / Math.max(1, lineItems.length);
      const lineText = lineItems.map((i) => i.text).join(' ').trim();
      if (!lineText) continue;
      if (avgFont >= 16) {
        mdBlocks.push(`### ${lineText}`);
      } else if (/^[-•*]\s+/.test(lineText)) {
        mdBlocks.push(`- ${lineText.replace(/^[-•*]\s+/, '')}`);
      } else {
        mdBlocks.push(lineText);
      }
    }
  }

  const markdown = mdBlocks.join('\n');
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  return {
    blob,
    filename: `${file.name.replace(/\.pdf$/i, '')}.md`,
    mimeType: 'text/markdown',
    summary: `Converted ${pages.length} page(s) to structured Markdown (.md).`,
    originalBytes: buf.byteLength,
    outputBytes: blob.size,
    previewText: markdown,
  };
}

export interface CompareDiffLine {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export async function comparePdfs(
  fileA: File,
  fileB: File
): Promise<{
  diffs: CompareDiffLine[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  pagesA: number;
  pagesB: number;
}> {
  const [textA, textB] = await Promise.all([
    extractPdfTextByPage(await fileA.arrayBuffer()),
    extractPdfTextByPage(await fileB.arrayBuffer()),
  ]);

  const linesA = textA.flatMap((p) => p.text.split('\n')).map((l) => l.trim()).filter(Boolean);
  const linesB = textB.flatMap((p) => p.text.split('\n')).map((l) => l.trim()).filter(Boolean);

  const setA = new Set(linesA);
  const setB = new Set(linesB);

  const diffs: CompareDiffLine[] = [];
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  let i = 0;
  let j = 0;
  while (i < linesA.length || j < linesB.length) {
    if (i < linesA.length && j < linesB.length && linesA[i] === linesB[j]) {
      diffs.push({ type: 'same', text: linesA[i] });
      unchangedCount++;
      i++;
      j++;
    } else if (i < linesA.length && !setB.has(linesA[i])) {
      diffs.push({ type: 'removed', text: linesA[i] });
      removedCount++;
      i++;
    } else if (j < linesB.length && !setA.has(linesB[j])) {
      diffs.push({ type: 'added', text: linesB[j] });
      addedCount++;
      j++;
    } else if (i < linesA.length) {
      diffs.push({ type: 'removed', text: linesA[i] });
      removedCount++;
      i++;
    } else {
      diffs.push({ type: 'added', text: linesB[j] });
      addedCount++;
      j++;
    }
  }

  return {
    diffs,
    addedCount,
    removedCount,
    unchangedCount,
    pagesA: textA.length,
    pagesB: textB.length,
  };
}

export async function runOcrOnPdf(
  file: File,
  lang = 'eng',
  onProgress?: (pct: number, status: string) => void
): Promise<PdfOutput> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf.slice(0)) });
  const pdf = await loadingTask.promise;
  const maxPages = Math.min(pdf.numPages, 6);

  const outDoc = await PDFDocument.create();
  const font = await outDoc.embedFont(StandardFonts.Helvetica);
  const recognizedPages: string[] = [];

  for (let i = 1; i <= maxPages; i++) {
    onProgress?.(Math.round(((i - 1) / maxPages) * 100), `Rendering page ${i} of ${maxPages}...`);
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

    onProgress?.(Math.round(((i - 0.5) / maxPages) * 100), `Running local OCR on page ${i}...`);
    const ocrRes = await Tesseract.recognize(canvas, lang);
    const text = (ocrRes.data.text || '').trim();
    recognizedPages.push(`--- Page ${i} ---\n${text}`);

    const jpgBytes = await (await fetch(canvas.toDataURL('image/jpeg', 0.9))).arrayBuffer();
    const img = await outDoc.embedJpg(jpgBytes);
    const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(img, { x: 0, y: 0, width: baseVp.width, height: baseVp.height });

    const textLines = text.split('\n').filter(Boolean);
    let y = baseVp.height - 24;
    for (const ln of textLines) {
      if (y < 14) break;
      outPage.drawText(sanitizePdfText(ln).slice(0, 110), {
        x: 24,
        y,
        size: 9,
        font,
        opacity: 0.01,
      });
      y -= 13;
    }
  }
  await loadingTask.destroy();
  onProgress?.(100, 'Finalizing searchable PDF...');

  const saved = await outDoc.save();
  const fullText = recognizedPages.join('\n\n');
  return {
    blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
    filename: `${file.name.replace(/\.pdf$/i, '')}-ocr-searchable.pdf`,
    mimeType: 'application/pdf',
    summary: `Recognized text across ${maxPages} page(s) locally via WebAssembly OCR and embedded a searchable text layer.`,
    originalBytes: buf.byteLength,
    outputBytes: saved.byteLength,
    previewText: fullText,
  };
}
