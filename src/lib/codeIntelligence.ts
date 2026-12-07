import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { apiRequest } from './api.ts';
import {
  addPageNumbers,
  compressPdf,
  convertToPdfA,
  extractPdfTextByPage,
  mergePdfs,
  rotatePdf,
  sanitizePdfText,
  watermarkPdf,
  wrapTextLines,
  type PdfOutput,
} from './pdfEngine.ts';

const STOPWORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'on', 'and', 'a', 'to', 'for', 'with', 'that', 'this',
  'by', 'as', 'from', 'it', 'an', 'be', 'are', 'was', 'were', 'or', 'not', 'have', 'has',
  'had', 'but', 'they', 'their', 'which', 'will', 'can', 'all', 'we', 'our', 'you', 'your',
  'into', 'about', 'more', 'also', 'than', 'its', 'when', 'where', 'how', 'what', 'who',
]);

export interface SummaryResult {
  overview: string;
  keyPoints: string[];
  keywords: string[];
  wordCount: number;
  readingMinutes: number;
  engineUsed: 'code-first' | 'gemini-ai';
}

export function runCodeFirstSummary(
  rawText: string,
  style: 'brief' | 'executive' | 'detailed'
): SummaryResult {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const words = cleaned.split(' ').filter(Boolean);
  const wordCount = words.length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 220));

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25);

  if (sentences.length === 0) {
    return {
      overview: cleaned || 'No selectable text detected in this PDF.',
      keyPoints: [],
      keywords: [],
      wordCount,
      readingMinutes,
      engineUsed: 'code-first',
    };
  }

  // Compute normalized TF weights
  const freq = new Map<string, number>();
  for (const w of words) {
    const token = w.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (token.length < 4 || STOPWORDS.has(token)) continue;
    freq.set(token, (freq.get(token) || 0) + 1);
  }

  const maxFreq = Math.max(1, ...freq.values());
  const keywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k]) => k);

  const scored = sentences.map((sentence, idx) => {
    const tokens = sentence
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
    const tfScore = tokens.reduce((sum, t) => sum + (freq.get(t) || 0) / maxFreq, 0);
    const lengthNorm = Math.sqrt(Math.max(4, tokens.length));
    const positionBonus = idx < 2 ? 1.25 : 1.0;
    return { idx, sentence, score: (tfScore / lengthNorm) * positionBonus };
  });

  const targetCount = style === 'brief' ? 3 : style === 'executive' ? 5 : 8;
  const selected = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(targetCount, sentences.length))
    .sort((a, b) => a.idx - b.idx);

  return {
    overview: selected.slice(0, 2).map((s) => s.sentence).join(' '),
    keyPoints: selected.map((s) => s.sentence),
    keywords,
    wordCount,
    readingMinutes,
    engineUsed: 'code-first',
  };
}

export async function summarizePdfDocument(
  file: File,
  style: 'brief' | 'executive' | 'detailed',
  useAiIfEnabled: boolean
): Promise<SummaryResult> {
  const pages = await extractPdfTextByPage(await file.arrayBuffer());
  const fullText = pages.map((p) => p.text).join('\n\n').trim();

  if (useAiIfEnabled && fullText.length > 0) {
    try {
      const res = await apiRequest<{ result: string }>('/api/ai/process', {
        method: 'POST',
        body: JSON.stringify({ mode: 'summarize', text: fullText, style }),
      });
      const lines = res.result
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const bullets = lines
        .filter((l) => /^[-*•\d.]/.test(l))
        .map((l) => l.replace(/^[-*•]\s*/, ''));
      const overview =
        lines.filter((l) => !/^[-*•\d.]/.test(l)).slice(0, 2).join(' ') || res.result.slice(0, 320);
      const localStats = runCodeFirstSummary(fullText, style);
      return {
        overview,
        keyPoints: bullets.length ? bullets : lines,
        keywords: localStats.keywords,
        wordCount: localStats.wordCount,
        readingMinutes: localStats.readingMinutes,
        engineUsed: 'gemini-ai',
      };
    } catch {
      // Fallback transparently to deterministic code-first engine
    }
  }

  return runCodeFirstSummary(fullText, style);
}

// Built-in deterministic phrase/term glossaries for zero-dependency code-first translation mode
const GLOSSARIES: Record<string, Record<string, string>> = {
  Spanish: {
    summary: 'resumen',
    executive: 'ejecutivo',
    document: 'documento',
    security: 'seguridad',
    privacy: 'privacidad',
    agreement: 'acuerdo',
    section: 'sección',
    page: 'página',
    total: 'total',
    invoice: 'factura',
    report: 'informe',
    operations: 'operaciones',
    conclusion: 'conclusión',
    browser: 'navegador',
    storage: 'almacenamiento',
    client: 'cliente',
    data: 'datos',
    processing: 'procesamiento',
    signature: 'firma',
    date: 'fecha',
  },
  French: {
    summary: 'résumé',
    executive: 'exécutif',
    document: 'document',
    security: 'sécurité',
    privacy: 'confidentialité',
    agreement: 'accord',
    section: 'section',
    page: 'page',
    total: 'total',
    invoice: 'facture',
    report: 'rapport',
    operations: 'opérations',
    conclusion: 'conclusion',
    browser: 'navigateur',
    storage: 'stockage',
    client: 'client',
    data: 'données',
    processing: 'traitement',
    signature: 'signature',
    date: 'date',
  },
  German: {
    summary: 'Zusammenfassung',
    executive: 'Führungs-',
    document: 'Dokument',
    security: 'Sicherheit',
    privacy: 'Datenschutz',
    agreement: 'Vereinbarung',
    section: 'Abschnitt',
    page: 'Seite',
    total: 'Gesamt',
    invoice: 'Rechnung',
    report: 'Bericht',
    operations: 'Betrieb',
    conclusion: 'Fazit',
    browser: 'Browser',
    storage: 'Speicher',
    client: 'Kunde',
    data: 'Daten',
    processing: 'Verarbeitung',
    signature: 'Unterschrift',
    date: 'Datum',
  },
  Portuguese: {
    summary: 'resumo',
    executive: 'executivo',
    document: 'documento',
    security: 'segurança',
    privacy: 'privacidade',
    agreement: 'acordo',
    section: 'seção',
    page: 'página',
    total: 'total',
    invoice: 'fatura',
    report: 'relatório',
    operations: 'operações',
    conclusion: 'conclusão',
    browser: 'navegador',
    storage: 'armazenamento',
    client: 'cliente',
    data: 'dados',
    processing: 'processamento',
    signature: 'assinatura',
    date: 'data',
  },
};

export async function translatePdfDocument(
  file: File,
  targetLang: string,
  useAiIfEnabled: boolean
): Promise<{
  translatedText: string;
  engineUsed: 'code-first' | 'gemini-ai';
  pdfOutput: PdfOutput;
}> {
  const pages = await extractPdfTextByPage(await file.arrayBuffer());
  const fullText = pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n').trim();

  let translatedText = '';
  let engineUsed: 'code-first' | 'gemini-ai' = 'code-first';

  if (useAiIfEnabled && fullText.length > 0) {
    try {
      const res = await apiRequest<{ result: string }>('/api/ai/process', {
        method: 'POST',
        body: JSON.stringify({ mode: 'translate', text: fullText, targetLang }),
      });
      translatedText = res.result;
      engineUsed = 'gemini-ai';
    } catch {
      engineUsed = 'code-first';
    }
  }

  if (!translatedText) {
    const dict = GLOSSARIES[targetLang] || {};
    const converted = fullText.replace(/\b([A-Za-z]+)\b/g, (word) => {
      const lower = word.toLowerCase();
      if (dict[lower]) {
        const mapped = dict[lower];
        return word[0] === word[0].toUpperCase()
          ? mapped.charAt(0).toUpperCase() + mapped.slice(1)
          : mapped;
      }
      return word;
    });
    translatedText = `[Code-First Glossary Translation -> ${targetLang}]\nNote: Enable AI Enhancement in Stark Admin for full neural translation.\n\n${converted}`;
  }

  // Export translated copy as downloadable PDF
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  let page = doc.addPage([595.28, 841.89]);
  let y = 790;

  page.drawText(sanitizePdfText(`Translated Document (${targetLang})`), {
    x: 44,
    y,
    size: 15,
    font: bold,
    color: rgb(0.1, 0.12, 0.16),
  });
  y -= 28;

  for (const para of translatedText.split('\n')) {
    for (const line of wrapTextLines(sanitizePdfText(para), 80)) {
      if (y < 48) {
        page = doc.addPage([595.28, 841.89]);
        y = 790;
      }
      page.drawText(line, { x: 44, y, size: 10.5, font: regular, color: rgb(0.16, 0.18, 0.22) });
      y -= 15;
    }
  }

  const saved = await doc.save();
  return {
    translatedText,
    engineUsed,
    pdfOutput: {
      blob: new Blob([saved.slice().buffer], { type: 'application/pdf' }),
      filename: `${file.name.replace(/\.pdf$/i, '')}-${targetLang.toLowerCase()}.pdf`,
      mimeType: 'application/pdf',
      summary: `Exported ${targetLang} translation (${engineUsed === 'gemini-ai' ? 'Gemini Enhanced' : 'Code-First Local Engine'}).`,
      outputBytes: saved.byteLength,
      previewText: translatedText,
    },
  };
}

export type WorkflowStepType =
  | 'merge'
  | 'rotate-90'
  | 'watermark'
  | 'page-numbers'
  | 'compress'
  | 'pdfa';

export async function runPdfWorkflowPipeline(
  files: File[],
  steps: WorkflowStepType[],
  watermarkText: string,
  onStep?: (stepIndex: number, label: string) => void
): Promise<PdfOutput> {
  if (!files.length) throw new Error('Add at least one PDF file to run the workflow.');
  if (!steps.length) throw new Error('Select at least one step for your workflow pipeline.');

  let currentFile = files[0];
  let stepIdx = 0;

  // If multiple files are provided and merge is selected (or implicitly needed)
  if (files.length > 1 || steps.includes('merge')) {
    onStep?.(stepIdx++, `Merging ${files.length} PDF document(s)...`);
    const merged = await mergePdfs(files);
    currentFile = new File([merged.blob], merged.filename, { type: 'application/pdf' });
  }

  for (const step of steps) {
    if (step === 'merge') continue;
    if (step === 'rotate-90') {
      onStep?.(stepIdx++, 'Rotating pages 90° clockwise...');
      const r = await rotatePdf(currentFile, 90);
      currentFile = new File([r.blob], r.filename, { type: 'application/pdf' });
    } else if (step === 'watermark') {
      onStep?.(stepIdx++, `Stamping watermark "${watermarkText || 'STARK'}"...`);
      const w = await watermarkPdf(currentFile, {
        text: watermarkText || 'STARK',
        opacity: 0.28,
        fontSize: 42,
        rotation: 38,
        colorHex: '#E5322D',
        position: 'center',
      });
      currentFile = new File([w.blob], w.filename, { type: 'application/pdf' });
    } else if (step === 'page-numbers') {
      onStep?.(stepIdx++, 'Adding footer page numbers...');
      const n = await addPageNumbers(currentFile, {
        position: 'bottom-center',
        format: 'page-of',
        startAt: 1,
        fontSize: 10,
      });
      currentFile = new File([n.blob], n.filename, { type: 'application/pdf' });
    } else if (step === 'compress') {
      onStep?.(stepIdx++, 'Optimizing & compressing PDF streams...');
      const c = await compressPdf(currentFile, 'medium');
      currentFile = new File([c.blob], c.filename, { type: 'application/pdf' });
    } else if (step === 'pdfa') {
      onStep?.(stepIdx++, 'Applying ISO PDF/A-2b archival metadata...');
      const a = await convertToPdfA(currentFile, 'PDF/A-2b');
      currentFile = new File([a.blob], a.filename, { type: 'application/pdf' });
    }
  }

  const finalBuf = await currentFile.arrayBuffer();
  return {
    blob: new Blob([finalBuf], { type: 'application/pdf' }),
    filename: 'stark-workflow-output.pdf',
    mimeType: 'application/pdf',
    summary: `Executed ${steps.length} automated workflow step(s) locally in sequence.`,
    outputBytes: finalBuf.byteLength,
  };
}
