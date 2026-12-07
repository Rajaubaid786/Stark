import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FilePlus2,
  Loader2,
  Play,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiRequest } from '../lib/api.ts';
import {
  addPageNumbers,
  applyAnnotationsToPdf,
  buildInteractivePdfForm,
  compressPdf,
  convertToPdfA,
  createSamplePdf,
  cropPdf,
  formatBytes,
  inspectExistingFormFields,
  mergePdfs,
  organizePdf,
  protectPdf,
  redactPdfPermanently,
  renderPdfThumbnails,
  repairPdf,
  rotatePdf,
  splitPdf,
  unlockPdf,
  watermarkPdf,
  type FormFieldSpec,
  type PageThumbnail,
  type PdfAnnotation,
  type PdfOutput,
  type RedactionBox,
} from '../lib/pdfEngine.ts';
import {
  comparePdfs,
  excelToPdf,
  htmlToPdf,
  imagesToPdf,
  pdfToExcel,
  pdfToJpg,
  pdfToMarkdown,
  pdfToPowerpoint,
  pdfToWord,
  powerpointToPdf,
  runOcrOnPdf,
  wordToPdf,
  type CompareDiffLine,
} from '../lib/docConverters.ts';
import {
  runPdfWorkflowPipeline,
  summarizePdfDocument,
  translatePdfDocument,
  type SummaryResult,
  type WorkflowStepType,
} from '../lib/codeIntelligence.ts';
import {
  addHeaderFooterPdf,
  extractPdfPlainText,
  flattenPdf,
  nupBookletPdf,
  pdfToGrayscale,
  pdfToPng,
  readPdfMetadata,
  removePdfPages,
  updatePdfMetadata,
  type PdfMetadataInfo,
} from '../lib/pdfPowerTools.ts';
import {
  compressImages,
  convertImageFormats,
  resizeImageFile,
  watermarkAndFilterImage,
} from '../lib/multiSuiteEngine.ts';
import { MultiSuitePanels } from './MultiSuitePanels.tsx';
import { ToolIcon } from './ToolIcon.tsx';
import { AdSlot } from './AdSlot.tsx';
import { VisualPageCanvas } from './VisualPageCanvas.tsx';
import type { ToolRecord } from '../shared/types.ts';

function getAcceptTypes(engine: string): string {
  switch (engine) {
    case 'jpg-to-pdf':
    case 'scan-to-pdf':
    case 'compress-image':
    case 'resize-image':
    case 'convert-image':
    case 'watermark-image':
      return 'image/jpeg,image/png,image/webp';
    case 'word-to-pdf':
      return '.docx,.doc,.txt,.rtf';
    case 'excel-to-pdf':
      return '.xlsx,.xls,.csv';
    case 'powerpoint-to-pdf':
      return '.pptx';
    case 'html-to-pdf':
      return '.html,.htm,.txt';
    case 'unlock-pdf':
      return '.pdf,.stark-locked.pdf';
    default:
      return 'application/pdf,.pdf';
  }
}

export function ToolWorkspace({ tool }: { tool: ToolRecord }) {
  const { tools, settings, navigate, toast } = useApp();
  const engine = tool.engine_type;

  const [files, setFiles] = useState<File[]>([]);
  const [secondFile, setSecondFile] = useState<File | null>(null);
  const [thumbnails, setThumbnails] = useState<PageThumbnail[]>([]);
  const [orgOrder, setOrgOrder] = useState<Array<{ id: string; sourceIndex: number; blank?: boolean; thumbUrl?: string }>>([]);

  const [processing, setProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [output, setOutput] = useState<PdfOutput | null>(null);

  // Tool-specific options
  const [splitMode, setSplitMode] = useState<'range' | 'all'>('range');
  const [splitRange, setSplitRange] = useState('1-2');
  const [compressLevel, setCompressLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.32);
  const [wmSize, setWmSize] = useState(44);
  const [wmAngle, setWmAngle] = useState(38);
  const [wmColor, setWmColor] = useState('#E5322D');
  const [wmPos, setWmPos] = useState<'center' | 'top-right' | 'bottom-left' | 'tiled'>('center');

  const [numPos, setNumPos] = useState<'bottom-center' | 'bottom-right' | 'top-right' | 'top-center'>('bottom-center');
  const [numFmt, setNumFmt] = useState<'number' | 'page-of' | 'slash'>('page-of');
  const [numStart, setNumStart] = useState(1);

  const [cropTop, setCropTop] = useState(36);
  const [cropRight, setCropRight] = useState(24);
  const [cropBottom, setCropBottom] = useState(36);
  const [cropLeft, setCropLeft] = useState(24);
  const [cropAll, setCropAll] = useState(true);

  const [pdfaLevel, setPdfaLevel] = useState<'PDF/A-1b' | 'PDF/A-2b' | 'PDF/A-3b'>('PDF/A-2b');
  const [jpgQuality, setJpgQuality] = useState(0.88);
  const [imgOrientation, setImgOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [imgMargin, setImgMargin] = useState(24);
  const [scanEnhance, setScanEnhance] = useState(true);
  const [excelLandscape, setExcelLandscape] = useState(true);

  const [protectPassword, setProtectPassword] = useState('');
  const [protectMode, setProtectMode] = useState<'aes-vault' | 'flatten-lock'>('aes-vault');
  const [unlockPassword, setUnlockPassword] = useState('');

  const [htmlInput, setHtmlInput] = useState(
    `<h1>Stark Project Proposal</h1>\n<p>This document was converted from sanitized HTML directly inside your browser with zero server uploads.</p>\n<ul>\n  <li>Zero cloud storage cost</li>\n  <li>Instant PDF pagination</li>\n  <li>Mobile and desktop ready</li>\n</ul>`
  );

  // Visual overlays state
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [redactions, setRedactions] = useState<RedactionBox[]>([]);
  const [formFields, setFormFields] = useState<FormFieldSpec[]>([]);
  const [existingFormNames, setExistingFormNames] = useState<string[]>([]);

  // Compare, Summary, Translate, Workflows state
  const [compareResult, setCompareResult] = useState<{
    diffs: CompareDiffLine[];
    addedCount: number;
    removedCount: number;
    unchangedCount: number;
    pagesA: number;
    pagesB: number;
  } | null>(null);
  const [summaryStyle, setSummaryStyle] = useState<'brief' | 'executive' | 'detailed'>('executive');
  const [summaryRes, setSummaryRes] = useState<SummaryResult | null>(null);
  const [targetLang, setTargetLang] = useState('Spanish');
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStepType[]>([
    'merge',
    'watermark',
    'page-numbers',
    'compress',
  ]);

  // New PDF Power Tools state
  const [flattenMode, setFlattenMode] = useState<'forms' | 'full-raster'>('forms');
  const [pdfMeta, setPdfMeta] = useState<Omit<PdfMetadataInfo, 'pageCount'>>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
  });
  const [pngScale, setPngScale] = useState<number>(2.0);
  const [removeRange, setRemoveRange] = useState('2');
  const [headerText, setHeaderText] = useState('STARK DOCUMENT — {date}');
  const [footerText, setFooterText] = useState('Page {page} of {total}');
  const [hfFontSize, setHfFontSize] = useState(10);
  const [nupPerSheet, setNupPerSheet] = useState<2 | 4>(2);

  // New Image Suite state
  const [imgCompressQuality, setImgCompressQuality] = useState(0.74);
  const [imgCompressMime, setImgCompressMime] = useState<'image/jpeg' | 'image/webp'>('image/jpeg');
  const [resizeWidth, setResizeWidth] = useState(1200);
  const [resizeHeight, setResizeHeight] = useState(800);
  const [resizeKeepAspect, setResizeKeepAspect] = useState(true);
  const [resizeMime, setResizeMime] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [convertImgMime, setConvertImgMime] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/webp');
  const [convertImgQuality, setConvertImgQuality] = useState(0.9);
  const [imgWmText, setImgWmText] = useState('STARK STUDIO');
  const [imgWmOpacity, setImgWmOpacity] = useState(0.42);
  const [imgWmColor, setImgWmColor] = useState('#FFFFFF');
  const [imgWmFilter, setImgWmFilter] = useState<'none' | 'grayscale' | 'sepia' | 'contrast' | 'brightness'>('none');

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Camera capture for Scan to PDF
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  // Reset state whenever switching between tools
  useEffect(() => {
    setFiles([]);
    setSecondFile(null);
    setThumbnails([]);
    setOrgOrder([]);
    setOutput(null);
    setErrorMsg('');
    setProgressPct(0);
    setStatusMsg('');
    setAnnotations([]);
    setRedactions([]);
    setFormFields([]);
    setExistingFormNames([]);
    setCompareResult(null);
    setSummaryRes(null);
    setPdfMeta({
      title: '',
      author: '',
      subject: '',
      keywords: '',
      creator: '',
      producer: '',
    });
    stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool.slug]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  // Generate thumbnails automatically for visual & organize tools
  useEffect(() => {
    const needsThumbs = [
      'organize-pdf',
      'edit-pdf',
      'sign-pdf',
      'redact-pdf',
      'pdf-forms',
    ].includes(engine);
    if (!needsThumbs || files.length === 0) {
      setThumbnails([]);
      setOrgOrder([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const buf = await files[0].arrayBuffer();
        const thumbs = await renderPdfThumbnails(buf, engine === 'organize-pdf' ? 0.45 : 1.15, 24);
        if (cancelled) return;
        setThumbnails(thumbs);
        if (engine === 'organize-pdf') {
          setOrgOrder(
            thumbs.map((t, idx) => ({
              id: `p-${idx}-${Date.now()}`,
              sourceIndex: idx,
              thumbUrl: t.dataUrl,
            }))
          );
        }
        if (engine === 'pdf-forms') {
          const names = await inspectExistingFormFields(files[0]);
          if (!cancelled) setExistingFormNames(names);
        }
      } catch {
        if (!cancelled) setThumbnails([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [files, engine]);

  // Auto-load PDF metadata or Image natural dimensions when file changes
  useEffect(() => {
    if (files.length === 0) return;
    let active = true;

    if (engine === 'edit-pdf-metadata') {
      readPdfMetadata(files[0])
        .then((info) => {
          if (!active) return;
          setPdfMeta({
            title: info.title,
            author: info.author,
            subject: info.subject,
            keywords: info.keywords,
            creator: info.creator,
            producer: info.producer,
          });
        })
        .catch(() => {});
    }

    if (engine === 'resize-image') {
      const url = URL.createObjectURL(files[0]);
      const img = new Image();
      img.onload = () => {
        if (active) {
          setResizeWidth(img.naturalWidth);
          setResizeHeight(img.naturalHeight);
        }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    }

    return () => {
      active = false;
    };
  }, [files, engine]);

  const handleAddFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    const maxBytes = settings.max_file_mb * 1024 * 1024;
    const valid = arr.filter((f) => {
      if (f.size > maxBytes) {
        toast(`${f.name} exceeds the ${settings.max_file_mb} MB limit.`, 'error');
        return false;
      }
      return true;
    });

    if (!valid.length) return;
    setOutput(null);
    setErrorMsg('');

    const isMulti = [
      'merge-pdf',
      'jpg-to-pdf',
      'scan-to-pdf',
      'workflows',
      'compress-image',
      'convert-image',
    ].includes(engine);
    setFiles((prev) => (isMulti ? [...prev, ...valid] : [valid[0]]));
  };

  const handleLoadSample = async () => {
    try {
      setErrorMsg('');
      if (engine === 'compare-pdf') {
        const [f1, f2] = await Promise.all([createSamplePdf('report'), createSamplePdf('contract')]);
        setFiles([f1]);
        setSecondFile(f2);
        toast('Loaded two sample PDFs for side-by-side comparison.', 'info');
        return;
      }
      if (engine === 'merge-pdf' || engine === 'workflows') {
        const [f1, f2] = await Promise.all([createSamplePdf('report'), createSamplePdf('invoice')]);
        setFiles([f1, f2]);
        toast('Loaded 2 sample PDFs ready to process.', 'info');
        return;
      }
      if (
        ['jpg-to-pdf', 'scan-to-pdf', 'compress-image', 'resize-image', 'convert-image', 'watermark-image'].includes(
          engine
        )
      ) {
        const isPhotoTool = ['compress-image', 'resize-image', 'convert-image', 'watermark-image'].includes(engine);
        const canvas = document.createElement('canvas');
        canvas.width = isPhotoTool ? 1280 : 900;
        canvas.height = isPhotoTool ? 800 : 1200;
        const ctx = canvas.getContext('2d')!;
        if (isPhotoTool) {
          const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
          grad.addColorStop(0, '#0F172A');
          grad.addColorStop(0.55, '#1D4ED8');
          grad.addColorStop(1, '#0EA5E9');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.arc(980, 220, 260, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 54px sans-serif';
          ctx.fillText('STARK IMAGE STUDIO', 96, 360);
          ctx.font = '28px sans-serif';
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillText('1280 × 800 Sample Graphic · Local Browser Canvas Engine', 96, 424);
        } else {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, 900, 1200);
          ctx.fillStyle = '#1E2229';
          ctx.font = 'bold 38px sans-serif';
          ctx.fillText('STARK SCANNED DOCUMENT SAMPLE', 70, 120);
          ctx.font = '24px sans-serif';
          ctx.fillStyle = '#475569';
          ctx.fillText('Captured locally in browser memory · Zero cloud upload', 70, 180);
          ctx.strokeStyle = '#CBD5E1';
          ctx.strokeRect(70, 230, 760, 420);
        }
        const mime = isPhotoTool ? 'image/png' : 'image/jpeg';
        const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), mime, 0.92));
        const imgFile = new File([blob], isPhotoTool ? 'stark-sample-image.png' : 'stark-sample-scan.jpg', {
          type: mime,
        });
        setFiles((prev) => (isPhotoTool && engine === 'resize-image' ? [imgFile] : [...prev, imgFile]));
        toast('Generated a sample image in browser memory.', 'info');
        return;
      }
      const sample = await createSamplePdf(engine === 'sign-pdf' || engine === 'redact-pdf' ? 'contract' : 'report');
      setFiles([sample]);
      toast(`Loaded ${sample.name} in browser memory.`, 'info');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create sample document.');
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      toast('Camera permission unavailable. You can upload photos or use Load Sample.', 'error');
    }
  };

  const captureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1080;
    canvas.height = video.videoHeight || 1440;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/jpeg', 0.92));
    const file = new File([blob], `scan-page-${files.length + 1}.jpg`, { type: 'image/jpeg' });
    setFiles((prev) => [...prev, file]);
    toast(`Captured page ${files.length + 1}.`, 'success');
  };

  const recordToolRun = () => {
    apiRequest('/api/analytics/run', {
      method: 'POST',
      body: JSON.stringify({ slug: tool.slug }),
    }).catch(() => {});
  };

  const handleRun = async () => {
    setErrorMsg('');
    setOutput(null);
    setCompareResult(null);
    setSummaryRes(null);
    setProcessing(true);
    setProgressPct(15);
    setStatusMsg('Processing locally inside browser memory...');

    try {
      let res: PdfOutput | null = null;

      switch (engine) {
        case 'merge-pdf':
          if (files.length < 2) throw new Error('Add at least 2 PDF files to merge.');
          res = await mergePdfs(files);
          break;
        case 'split-pdf':
          if (!files[0]) throw new Error('Select a PDF file to split.');
          res = await splitPdf(files[0], splitMode, splitRange);
          break;
        case 'organize-pdf':
          if (!files[0]) throw new Error('Select a PDF file to organize.');
          res = await organizePdf(files[0], orgOrder);
          break;
        case 'compress-pdf':
          if (!files[0]) throw new Error('Select a PDF file to compress.');
          res = await compressPdf(files[0], compressLevel, (p) => setProgressPct(p));
          break;
        case 'rotate-pdf':
          if (!files[0]) throw new Error('Select a PDF file to rotate.');
          res = await rotatePdf(files[0], rotateAngle);
          break;
        case 'watermark':
          if (!files[0]) throw new Error('Select a PDF file to watermark.');
          res = await watermarkPdf(files[0], {
            text: wmText,
            opacity: wmOpacity,
            fontSize: wmSize,
            rotation: wmAngle,
            colorHex: wmColor,
            position: wmPos,
          });
          break;
        case 'page-numbers':
          if (!files[0]) throw new Error('Select a PDF file to number.');
          res = await addPageNumbers(files[0], {
            position: numPos,
            format: numFmt,
            startAt: numStart,
            fontSize: 10.5,
          });
          break;
        case 'crop-pdf':
          if (!files[0]) throw new Error('Select a PDF file to crop.');
          res = await cropPdf(files[0], {
            top: cropTop,
            right: cropRight,
            bottom: cropBottom,
            left: cropLeft,
            applyToAll: cropAll,
            pageIndex: 0,
          });
          break;
        case 'repair-pdf':
          if (!files[0]) throw new Error('Select a PDF file to repair.');
          res = await repairPdf(files[0]);
          break;
        case 'pdf-to-pdfa':
          if (!files[0]) throw new Error('Select a PDF file for archival conversion.');
          res = await convertToPdfA(files[0], pdfaLevel);
          break;
        case 'protect-pdf':
          if (!files[0]) throw new Error('Select a PDF file to protect.');
          res = await protectPdf(files[0], protectPassword, protectMode);
          break;
        case 'unlock-pdf':
          if (!files[0]) throw new Error('Select a protected PDF file to unlock.');
          res = await unlockPdf(files[0], unlockPassword);
          break;
        case 'edit-pdf':
          if (!files[0]) throw new Error('Select a PDF file to edit.');
          if (!annotations.length) throw new Error('Click on the page preview to place at least one annotation.');
          res = await applyAnnotationsToPdf(files[0], annotations, 'edited');
          break;
        case 'sign-pdf':
          if (!files[0]) throw new Error('Select a PDF file to sign.');
          if (!annotations.length) throw new Error('Draw/type a signature and click on the page preview to stamp it.');
          res = await applyAnnotationsToPdf(files[0], annotations, 'signed');
          break;
        case 'redact-pdf':
          if (!files[0]) throw new Error('Select a PDF file to redact.');
          if (!redactions.length) throw new Error('Drag over at least one area on the page preview to mark redaction.');
          res = await redactPdfPermanently(files[0], redactions);
          break;
        case 'pdf-forms':
          if (!files[0]) throw new Error('Select a PDF file to add interactive fields.');
          if (!formFields.length) throw new Error('Click on the page preview to insert at least one form field.');
          res = await buildInteractivePdfForm(files[0], formFields);
          break;
        case 'pdf-to-jpg':
          if (!files[0]) throw new Error('Select a PDF file to export images.');
          res = await pdfToJpg(files[0], jpgQuality, 1.65, (p) => setProgressPct(p));
          break;
        case 'jpg-to-pdf':
          if (!files.length) throw new Error('Add one or more JPG/PNG images.');
          res = await imagesToPdf(files, { orientation: imgOrientation, margin: imgMargin });
          break;
        case 'scan-to-pdf':
          if (!files.length) throw new Error('Capture a page from camera or upload scanned photos.');
          res = await imagesToPdf(files, {
            orientation: 'portrait',
            margin: 16,
            enhanceScan: scanEnhance,
          });
          break;
        case 'pdf-to-word':
          if (!files[0]) throw new Error('Select a PDF file to convert to Word.');
          res = await pdfToWord(files[0]);
          break;
        case 'pdf-to-powerpoint':
          if (!files[0]) throw new Error('Select a PDF file to convert to PowerPoint.');
          res = await pdfToPowerpoint(files[0], (p) => setProgressPct(p));
          break;
        case 'pdf-to-excel':
          if (!files[0]) throw new Error('Select a PDF file to extract tables to Excel.');
          res = await pdfToExcel(files[0]);
          break;
        case 'word-to-pdf':
          if (!files[0]) throw new Error('Select a .docx or text document.');
          res = await wordToPdf(files[0]);
          break;
        case 'excel-to-pdf':
          if (!files[0]) throw new Error('Select an .xlsx, .xls, or .csv spreadsheet.');
          res = await excelToPdf(files[0], excelLandscape);
          break;
        case 'powerpoint-to-pdf':
          if (!files[0]) throw new Error('Select a .pptx presentation.');
          res = await powerpointToPdf(files[0]);
          break;
        case 'html-to-pdf': {
          let markup = htmlInput;
          if (files[0]) markup = await files[0].text();
          if (!markup.trim()) throw new Error('Enter HTML markup or upload an .html file.');
          res = await htmlToPdf(markup, files[0]?.name.replace(/\.html?$/i, '') || 'stark-html');
          break;
        }
        case 'pdf-to-markdown':
          if (!files[0]) throw new Error('Select a PDF file to convert to Markdown.');
          res = await pdfToMarkdown(files[0]);
          break;
        case 'ocr-pdf':
          if (!files[0]) throw new Error('Select a scanned PDF for OCR.');
          res = await runOcrOnPdf(files[0], 'eng', (p, s) => {
            setProgressPct(p);
            setStatusMsg(s);
          });
          break;
        case 'compare-pdf': {
          if (!files[0] || !secondFile) throw new Error('Upload both Original and Revised PDF files.');
          const diff = await comparePdfs(files[0], secondFile);
          setCompareResult(diff);
          recordToolRun();
          setProgressPct(100);
          toast('Document comparison complete.', 'success');
          return;
        }
        case 'ai-summarizer': {
          if (!files[0]) throw new Error('Select a PDF document to summarize.');
          const sum = await summarizePdfDocument(files[0], summaryStyle, settings.ai_enabled);
          setSummaryRes(sum);
          const mdText = `# Summary: ${files[0].name}\n\n## Overview\n${sum.overview}\n\n## Key Points\n${sum.keyPoints.map((k) => `- ${k}`).join('\n')}`;
          const blob = new Blob([mdText], { type: 'text/markdown' });
          setOutput({
            blob,
            filename: `${files[0].name.replace(/\.pdf$/i, '')}-summary.md`,
            mimeType: 'text/markdown',
            summary: `Generated ${summaryStyle} summary (${sum.engineUsed === 'gemini-ai' ? 'Gemini AI Enhanced' : 'Code-First Local Engine'}).`,
            outputBytes: blob.size,
            previewText: mdText,
          });
          recordToolRun();
          setProgressPct(100);
          toast('Summary generated.', 'success');
          return;
        }
        case 'translate-pdf': {
          if (!files[0]) throw new Error('Select a PDF document to translate.');
          const tr = await translatePdfDocument(files[0], targetLang, settings.ai_enabled);
          res = tr.pdfOutput;
          break;
        }
        case 'workflows':
          res = await runPdfWorkflowPipeline(files, workflowSteps, wmText, (idx, label) => {
            setStatusMsg(label);
            setProgressPct(Math.min(95, Math.round(((idx + 1) / Math.max(1, workflowSteps.length)) * 90)));
          });
          break;
        case 'flatten-pdf':
          if (!files[0]) throw new Error('Select a PDF file to flatten.');
          res = await flattenPdf(files[0], flattenMode, (p) => setProgressPct(p));
          break;
        case 'pdf-to-grayscale':
          if (!files[0]) throw new Error('Select a PDF file to convert to grayscale.');
          res = await pdfToGrayscale(files[0], (p) => setProgressPct(p));
          break;
        case 'extract-pdf-text':
          if (!files[0]) throw new Error('Select a PDF file to extract plain text.');
          res = await extractPdfPlainText(files[0]);
          break;
        case 'edit-pdf-metadata':
          if (!files[0]) throw new Error('Select a PDF file to update metadata.');
          res = await updatePdfMetadata(files[0], pdfMeta);
          break;
        case 'pdf-to-png':
          if (!files[0]) throw new Error('Select a PDF file to export lossless PNG pages.');
          res = await pdfToPng(files[0], pngScale, (p) => setProgressPct(p));
          break;
        case 'remove-pdf-pages':
          if (!files[0]) throw new Error('Select a PDF file to remove pages from.');
          res = await removePdfPages(files[0], removeRange);
          break;
        case 'header-footer-pdf':
          if (!files[0]) throw new Error('Select a PDF file to add headers or footers.');
          res = await addHeaderFooterPdf(files[0], {
            headerText,
            footerText,
            fontSize: hfFontSize,
          });
          break;
        case 'nup-pdf':
          if (!files[0]) throw new Error('Select a PDF file to arrange into multi-up sheets.');
          res = await nupBookletPdf(files[0], nupPerSheet);
          break;
        case 'compress-image':
          if (!files.length) throw new Error('Select one or more JPG, PNG, or WebP images.');
          res = await compressImages(files, imgCompressQuality, imgCompressMime);
          break;
        case 'resize-image':
          if (!files[0]) throw new Error('Select an image file to resize.');
          res = await resizeImageFile(files[0], resizeWidth, resizeHeight, resizeKeepAspect, resizeMime);
          break;
        case 'convert-image':
          if (!files.length) throw new Error('Select one or more images to convert.');
          res = await convertImageFormats(files, convertImgMime, convertImgQuality);
          break;
        case 'watermark-image':
          if (!files[0]) throw new Error('Select an image file to watermark or filter.');
          res = await watermarkAndFilterImage(files[0], {
            text: imgWmText,
            opacity: imgWmOpacity,
            color: imgWmColor,
            filter: imgWmFilter,
          });
          break;
        default:
          if (!files[0]) throw new Error('Please upload a file to process.');
          res = await repairPdf(files[0]);
      }

      if (res) {
        setOutput(res);
        setProgressPct(100);
        recordToolRun();
        toast(`${tool.name} finished successfully.`, 'success');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  const triggerDownload = (out: PdfOutput) => {
    const url = URL.createObjectURL(out.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = out.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const relatedTools = useMemo(
    () => tools.filter((t) => t.slug !== tool.slug && t.category === tool.category).slice(0, 4),
    [tools, tool]
  );

  const isVisualMode = ['edit-pdf', 'sign-pdf', 'redact-pdf', 'pdf-forms'].includes(engine);
  const isMultiSuitePanel = [
    'qr-generator',
    'zip-tools',
    'dev-converter',
    'text-studio',
    'video-thumbnail',
    'audio-recorder',
  ].includes(engine);
  const needsFileUpload = engine !== 'html-to-pdf' && !isMultiSuitePanel;

  return (
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Breadcrumb & Title */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[var(--st-muted)] hover:text-[var(--st-text)]"
        >
          <ArrowLeft size={16} />
          <span>All {settings.brand_name} Tools</span>
        </button>
        <div className="flex items-center gap-2 text-xs text-[var(--st-muted)]">
          <ShieldCheck size={15} style={{ color: 'var(--st-accent)' }} />
          <span>Local Browser Processing · Files never uploaded</span>
        </div>
      </div>

      <div className="text-center">
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${tool.accent_color}18` }}
        >
          <ToolIcon name={tool.icon} color={tool.accent_color} size={28} />
        </div>
        <h1 className="font-display mt-4 text-3xl font-bold tracking-tight text-[var(--st-text)] sm:text-4xl">
          {tool.name}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl text-base text-[var(--st-muted)]">
          {tool.description}
        </p>
      </div>

      <AdSlot slotKey="tool_workspace_top" className="mt-7" />

      {/* Main Interactive Workspace Card */}
      <section className="st-card mt-7 p-6 sm:p-8">
        {isMultiSuitePanel ? (
          <MultiSuitePanels engine={engine} onRunLogged={recordToolRun} />
        ) : (
          <>
        {/* Dropzone / Input Stage */}
        {needsFileUpload && (
          <div className={engine === 'compare-pdf' ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : ''}>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files.length) handleAddFiles(e.dataTransfer.files);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-[var(--st-radius)] border-2 border-dashed border-[var(--st-border)] bg-[var(--st-surface-alt)] px-6 py-9 text-center transition-colors hover:border-[var(--st-accent)]"
            >
              <Upload size={28} style={{ color: 'var(--st-accent)' }} />
              <p className="font-display mt-3 text-base font-semibold text-[var(--st-text)]">
                {engine === 'compare-pdf'
                  ? files[0]
                    ? `Original: ${files[0].name}`
                    : 'Drop Original PDF (Version A)'
                  : files.length
                    ? 'Add or replace files'
                    : `Select files for ${tool.name}`}
              </p>
              <p className="mt-1 text-xs text-[var(--st-muted)]">
                Drag and drop here or click to browse · Max {settings.max_file_mb} MB per file
              </p>
              <input
                type="file"
                multiple={[
                  'merge-pdf',
                  'jpg-to-pdf',
                  'scan-to-pdf',
                  'workflows',
                  'compress-image',
                  'convert-image',
                ].includes(engine)}
                accept={getAcceptTypes(engine)}
                onChange={(e) => {
                  if (e.target.files) handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>

            {engine === 'compare-pdf' && (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files[0]) setSecondFile(e.dataTransfer.files[0]);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-[var(--st-radius)] border-2 border-dashed border-[var(--st-border)] bg-[var(--st-surface-alt)] px-6 py-9 text-center transition-colors hover:border-[var(--st-accent)]"
              >
                <Upload size={28} style={{ color: 'var(--st-accent)' }} />
                <p className="font-display mt-3 text-base font-semibold text-[var(--st-text)]">
                  {secondFile ? `Revised: ${secondFile.name}` : 'Drop Revised PDF (Version B)'}
                </p>
                <p className="mt-1 text-xs text-[var(--st-muted)]">
                  Compare line-by-line text changes locally
                </p>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    if (e.target.files?.[0]) setSecondFile(e.target.files[0]);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        )}

        {/* Quick Actions Row: Load Sample PDF / Camera Capture */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {needsFileUpload && (
              <button
                type="button"
                onClick={handleLoadSample}
                className="st-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
              >
                <FilePlus2 size={14} />
                <span>Load Sample Document</span>
              </button>
            )}
            {engine === 'scan-to-pdf' && !cameraActive && (
              <button
                type="button"
                onClick={startCamera}
                className="st-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
              >
                <Camera size={14} />
                <span>Start Device Camera</span>
              </button>
            )}
          </div>
          {files.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                setSecondFile(null);
                setOutput(null);
                setCompareResult(null);
                setSummaryRes(null);
                setPdfMeta({
                  title: '',
                  author: '',
                  subject: '',
                  keywords: '',
                  creator: '',
                  producer: '',
                });
              }}
              className="cursor-pointer text-xs font-medium text-[var(--st-muted)] hover:text-red-600"
            >
              Clear memory ({files.length} file{files.length > 1 ? 's' : ''})
            </button>
          )}
        </div>

        {/* Live Camera Stage for Scan to PDF */}
        {engine === 'scan-to-pdf' && cameraActive && (
          <div className="mt-5 rounded-lg border border-[var(--st-border)] bg-black p-4 text-center">
            <video ref={videoRef} playsInline muted className="mx-auto max-h-80 rounded" />
            <div className="mt-3 flex justify-center gap-3">
              <button
                type="button"
                onClick={captureCameraFrame}
                className="st-btn-primary cursor-pointer px-4 py-2 text-xs font-semibold"
              >
                Capture Page
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="st-btn-secondary cursor-pointer px-4 py-2 text-xs font-semibold"
              >
                Stop Camera
              </button>
            </div>
          </div>
        )}

        {/* File Queue List */}
        {files.length > 0 && engine !== 'compare-pdf' && (
          <div className="mt-5 space-y-2">
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[var(--st-text)]">
                    {idx + 1}. {f.name}
                  </p>
                  <p className="font-mono-tabular text-xs text-[var(--st-muted)]">{formatBytes(f.size)}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {files.length > 1 && idx > 0 && (
                    <button
                      type="button"
                      aria-label="Move up"
                      onClick={() => {
                        const next = [...files];
                        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                        setFiles(next);
                      }}
                      className="cursor-pointer rounded p-1.5 text-[var(--st-muted)] hover:bg-[var(--st-surface)]"
                    >
                      <ArrowUp size={15} />
                    </button>
                  )}
                  {files.length > 1 && idx < files.length - 1 && (
                    <button
                      type="button"
                      aria-label="Move down"
                      onClick={() => {
                        const next = [...files];
                        [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                        setFiles(next);
                      }}
                      className="cursor-pointer rounded p-1.5 text-[var(--st-muted)] hover:bg-[var(--st-surface)]"
                    >
                      <ArrowDown size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={() => setFiles(files.filter((_, i) => i !== idx))}
                    className="cursor-pointer rounded p-1.5 text-[var(--st-muted)] hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ================= TOOL-SPECIFIC CONFIGURATION PANELS ================= */}
        <div className="mt-6">
          {engine === 'split-pdf' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--st-text)]">Split Mode</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSplitMode('range')}
                    className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold ${
                      splitMode === 'range'
                        ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                        : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                    }`}
                  >
                    Extract Range
                  </button>
                  <button
                    type="button"
                    onClick={() => setSplitMode('all')}
                    className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold ${
                      splitMode === 'all'
                        ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                        : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                    }`}
                  >
                    Every Page (ZIP)
                  </button>
                </div>
              </div>
              {splitMode === 'range' && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--st-text)]">
                    Page Ranges (e.g. 1-2, 4)
                  </label>
                  <input
                    type="text"
                    value={splitRange}
                    onChange={(e) => setSplitRange(e.target.value)}
                    className="st-input w-full px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {engine === 'organize-pdf' && orgOrder.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--st-text)]">
                  Reorder, remove, or insert blank pages ({orgOrder.length} pages)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setOrgOrder((prev) => [
                      ...prev,
                      { id: `blank-${Date.now()}`, sourceIndex: -1, blank: true },
                    ])
                  }
                  className="st-btn-secondary cursor-pointer px-3 py-1.5 text-xs font-semibold"
                >
                  + Insert Blank Page
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {orgOrder.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-2 text-center"
                  >
                    {entry.blank ? (
                      <div className="flex aspect-[3/4] items-center justify-center rounded border border-dashed border-[var(--st-border)] bg-white text-xs text-slate-500">
                        Blank Page
                      </div>
                    ) : (
                      <img
                        src={entry.thumbUrl}
                        alt={`Page ${entry.sourceIndex + 1}`}
                        className="aspect-[3/4] w-full rounded border border-[var(--st-border)] bg-white object-contain"
                      />
                    )}
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className="font-mono-tabular text-[var(--st-muted)]">#{idx + 1}</span>
                      <div className="flex gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...orgOrder];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              setOrgOrder(next);
                            }}
                            className="cursor-pointer rounded bg-[var(--st-surface)] px-1.5 py-0.5 text-[11px]"
                          >
                            ←
                          </button>
                        )}
                        {idx < orgOrder.length - 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...orgOrder];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              setOrgOrder(next);
                            }}
                            className="cursor-pointer rounded bg-[var(--st-surface)] px-1.5 py-0.5 text-[11px]"
                          >
                            →
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOrgOrder(orgOrder.filter((_, i) => i !== idx))}
                          className="cursor-pointer rounded bg-[var(--st-surface)] px-1.5 py-0.5 text-[11px] text-red-600"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {engine === 'compress-pdf' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  { id: 'low', label: 'Lossless Clean', desc: 'Strips metadata & compacts object streams' },
                  { id: 'medium', label: 'Balanced (Recommended)', desc: 'Strong size reduction with crisp legibility' },
                  { id: 'high', label: 'Extreme Shrink', desc: 'Smallest email-ready file size' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCompressLevel(opt.id)}
                  className={`cursor-pointer rounded-lg border p-3.5 text-left transition-colors ${
                    compressLevel === opt.id
                      ? 'border-[var(--st-accent)] bg-[var(--st-surface-alt)]'
                      : 'border-[var(--st-border)] bg-[var(--st-surface)]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--st-text)]">{opt.label}</p>
                  <p className="mt-1 text-xs text-[var(--st-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}

          {engine === 'rotate-pdf' && (
            <div className="flex flex-wrap gap-2">
              {([90, 180, 270] as const).map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setRotateAngle(deg)}
                  className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold ${
                    rotateAngle === deg
                      ? 'border-[var(--st-accent)] bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                      : 'border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                  }`}
                >
                  Rotate {deg}° Clockwise
                </button>
              ))}
            </div>
          )}

          {engine === 'watermark' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Watermark Text</label>
                <input
                  type="text"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Position</label>
                <select
                  value={wmPos}
                  onChange={(e) => setWmPos(e.target.value as typeof wmPos)}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  <option value="center">Center Diagonal</option>
                  <option value="tiled">Tiled Across Page</option>
                  <option value="top-right">Top Right Header</option>
                  <option value="bottom-left">Bottom Left Footer</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Opacity ({Math.round(wmOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Font Size ({wmSize}pt)</label>
                <input
                  type="number"
                  min={14}
                  max={96}
                  value={wmSize}
                  onChange={(e) => setWmSize(Number(e.target.value) || 40)}
                  className="st-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Rotation ({wmAngle}°)</label>
                <input
                  type="number"
                  min={-90}
                  max={90}
                  value={wmAngle}
                  onChange={(e) => setWmAngle(Number(e.target.value) || 0)}
                  className="st-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Color</label>
                <input
                  type="color"
                  value={wmColor}
                  onChange={(e) => setWmColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded border border-[var(--st-border)]"
                />
              </div>
            </div>
          )}

          {engine === 'page-numbers' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Position</label>
                <select
                  value={numPos}
                  onChange={(e) => setNumPos(e.target.value as typeof numPos)}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="top-center">Top Center</option>
                  <option value="top-right">Top Right</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Format</label>
                <select
                  value={numFmt}
                  onChange={(e) => setNumFmt(e.target.value as typeof numFmt)}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  <option value="page-of">Page 1 of N</option>
                  <option value="number">1, 2, 3</option>
                  <option value="slash">1 / N</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Starting Number</label>
                <input
                  type="number"
                  min={1}
                  value={numStart}
                  onChange={(e) => setNumStart(Math.max(1, Number(e.target.value) || 1))}
                  className="st-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
          )}

          {engine === 'crop-pdf' && (
            <div className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Top Trim (pt)', val: cropTop, set: setCropTop },
                  { label: 'Right Trim (pt)', val: cropRight, set: setCropRight },
                  { label: 'Bottom Trim (pt)', val: cropBottom, set: setCropBottom },
                  { label: 'Left Trim (pt)', val: cropLeft, set: setCropLeft },
                ].map((c) => (
                  <div key={c.label}>
                    <label className="mb-1 block text-xs font-semibold">{c.label}</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={c.val}
                      onChange={(e) => c.set(Math.max(0, Number(e.target.value) || 0))}
                      className="st-input w-full px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--st-text)]">
                <input
                  type="checkbox"
                  checked={cropAll}
                  onChange={(e) => setCropAll(e.target.checked)}
                />
                Apply crop margins to every page in the document
              </label>
            </div>
          )}

          {engine === 'pdf-to-pdfa' && (
            <div className="flex flex-wrap gap-2">
              {(['PDF/A-1b', 'PDF/A-2b', 'PDF/A-3b'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setPdfaLevel(lvl)}
                  className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-semibold ${
                    pdfaLevel === lvl
                      ? 'border-[var(--st-accent)] bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                      : 'border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}

          {engine === 'pdf-to-jpg' && (
            <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <label className="mb-1 block text-xs font-semibold">
                JPG Image Quality ({Math.round(jpgQuality * 100)}%)
              </label>
              <input
                type="range"
                min={0.5}
                max={1}
                step={0.05}
                value={jpgQuality}
                onChange={(e) => setJpgQuality(Number(e.target.value))}
                className="w-full max-w-sm"
              />
            </div>
          )}

          {engine === 'jpg-to-pdf' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Orientation</label>
                <div className="flex gap-2">
                  {(['portrait', 'landscape'] as const).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => setImgOrientation(o)}
                      className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold capitalize ${
                        imgOrientation === o
                          ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                          : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Page Margin ({imgMargin}pt)</label>
                <input
                  type="range"
                  min={0}
                  max={64}
                  step={8}
                  value={imgMargin}
                  onChange={(e) => setImgMargin(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          )}

          {engine === 'scan-to-pdf' && (
            <label className="flex items-center gap-2 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-3.5 text-sm text-[var(--st-text)]">
              <input
                type="checkbox"
                checked={scanEnhance}
                onChange={(e) => setScanEnhance(e.target.checked)}
              />
              Apply high-contrast grayscale document scan filter
            </label>
          )}

          {engine === 'excel-to-pdf' && (
            <label className="flex items-center gap-2 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-3.5 text-sm text-[var(--st-text)]">
              <input
                type="checkbox"
                checked={excelLandscape}
                onChange={(e) => setExcelLandscape(e.target.checked)}
              />
              Use wide Landscape orientation for multi-column spreadsheets
            </label>
          )}

          {engine === 'protect-pdf' && (
            <div className="space-y-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setProtectMode('aes-vault')}
                  className={`cursor-pointer rounded-lg border p-3.5 text-left ${
                    protectMode === 'aes-vault'
                      ? 'border-[var(--st-accent)] bg-[var(--st-surface)]'
                      : 'border-[var(--st-border)]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--st-text)]">AES-256-GCM Password Vault</p>
                  <p className="mt-1 text-xs text-[var(--st-muted)]">
                    True cryptographic PBKDF2 + AES-256 encryption. Unlockable anytime with your password in Stark Unlock PDF.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setProtectMode('flatten-lock')}
                  className={`cursor-pointer rounded-lg border p-3.5 text-left ${
                    protectMode === 'flatten-lock'
                      ? 'border-[var(--st-accent)] bg-[var(--st-surface)]'
                      : 'border-[var(--st-border)]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--st-text)]">Copy-Protect Read-Only PDF</p>
                  <p className="mt-1 text-xs text-[var(--st-muted)]">
                    Flattens pages so any PDF viewer opens it while blocking text copy and editing.
                  </p>
                </button>
              </div>
              {protectMode === 'aes-vault' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">Encryption Password</label>
                  <input
                    type="password"
                    value={protectPassword}
                    onChange={(e) => setProtectPassword(e.target.value)}
                    placeholder="Enter strong password (min 4 characters)"
                    className="st-input w-full max-w-md px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {engine === 'unlock-pdf' && (
            <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <label className="mb-1 block text-xs font-semibold">
                Document Password (required for AES-256 vaults or open-password PDFs)
              </label>
              <input
                type="password"
                value={unlockPassword}
                onChange={(e) => setUnlockPassword(e.target.value)}
                placeholder="Enter password (leave blank to strip owner copy restrictions)"
                className="st-input w-full max-w-md px-3 py-2 text-sm"
              />
            </div>
          )}

          {engine === 'html-to-pdf' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[var(--st-text)]">
                  HTML Markup (scripts stripped safely before PDF export)
                </label>
                <label className="cursor-pointer text-xs font-semibold underline" style={{ color: 'var(--st-accent)' }}>
                  Upload .html file
                  <input
                    type="file"
                    accept=".html,.htm"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setHtmlInput(await f.text());
                        toast(`Loaded ${f.name}`, 'info');
                      }
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={8}
                value={htmlInput}
                onChange={(e) => setHtmlInput(e.target.value)}
                className="st-input font-mono-tabular w-full p-3 text-xs leading-relaxed"
              />
            </div>
          )}

          {engine === 'ai-summarizer' && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <div className="flex flex-wrap gap-2">
                {(['brief', 'executive', 'detailed'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSummaryStyle(s)}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                      summaryStyle === s
                        ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                        : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                    }`}
                  >
                    {s} Summary
                  </button>
                ))}
              </div>
              <span className="text-xs text-[var(--st-muted)]">
                Active Engine: {settings.ai_enabled ? 'Gemini AI Enhanced (Admin Enabled)' : 'Code-First TF-IDF Local Engine'}
              </span>
            </div>
          )}

          {engine === 'translate-pdf' && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-[var(--st-text)]">Target Language</label>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="st-input px-3 py-1.5 text-sm"
                >
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Portuguese">Portuguese</option>
                  <option value="Arabic">Arabic</option>
                  <option value="Urdu">Urdu</option>
                  <option value="Hindi">Hindi</option>
                </select>
              </div>
              <span className="text-xs text-[var(--st-muted)]">
                Active Engine: {settings.ai_enabled ? 'Gemini AI Enhanced (Admin Enabled)' : 'Code-First Local Glossary'}
              </span>
            </div>
          )}

          {engine === 'workflows' && (
            <div className="space-y-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <p className="text-xs font-semibold text-[var(--st-text)]">
                Select pipeline steps to run sequentially in browser memory:
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    { id: 'merge', label: '1. Merge PDFs' },
                    { id: 'rotate-90', label: '2. Rotate 90° CW' },
                    { id: 'watermark', label: '3. Stamp Watermark' },
                    { id: 'page-numbers', label: '4. Add Page Numbers' },
                    { id: 'compress', label: '5. Compress Size' },
                    { id: 'pdfa', label: '6. PDF/A Archival' },
                  ] as Array<{ id: WorkflowStepType; label: string }>
                ).map((step) => {
                  const active = workflowSteps.includes(step.id);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() =>
                        setWorkflowSteps((prev) =>
                          prev.includes(step.id) ? prev.filter((x) => x !== step.id) : [...prev, step.id]
                        )
                      }
                      className={`cursor-pointer rounded-md border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[var(--st-accent)] bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                          : 'border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                      }`}
                    >
                      {step.label}
                    </button>
                  );
                })}
              </div>
              {workflowSteps.includes('watermark') && (
                <div className="max-w-xs">
                  <label className="mb-1 block text-xs font-semibold">Pipeline Watermark Text</label>
                  <input
                    type="text"
                    value={wmText}
                    onChange={(e) => setWmText(e.target.value)}
                    className="st-input w-full px-3 py-1.5 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {engine === 'flatten-pdf' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setFlattenMode('forms')}
                className={`cursor-pointer rounded-lg border p-3.5 text-left transition-colors ${
                  flattenMode === 'forms'
                    ? 'border-[var(--st-accent)] bg-[var(--st-surface-alt)]'
                    : 'border-[var(--st-border)] bg-[var(--st-surface)]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--st-text)]">Flatten Form Fields (Vector)</p>
                <p className="mt-1 text-xs text-[var(--st-muted)]">
                  Locks interactive AcroForm fields while preserving sharp selectable vector text.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setFlattenMode('full-raster')}
                className={`cursor-pointer rounded-lg border p-3.5 text-left transition-colors ${
                  flattenMode === 'full-raster'
                    ? 'border-[var(--st-accent)] bg-[var(--st-surface-alt)]'
                    : 'border-[var(--st-border)] bg-[var(--st-surface)]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--st-text)]">Full Visual Layer Lock</p>
                <p className="mt-1 text-xs text-[var(--st-muted)]">
                  Bakes all layers, comments, signatures, and annotations into tamper-resistant pages.
                </p>
              </button>
            </div>
          )}

          {engine === 'edit-pdf-metadata' && (
            <div className="space-y-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--st-text)]">
                  PDF Document Properties (auto-read on upload)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setPdfMeta({
                      title: '',
                      author: '',
                      subject: '',
                      keywords: '',
                      creator: '',
                      producer: '',
                    })
                  }
                  className="st-btn-secondary cursor-pointer px-3 py-1 text-xs font-semibold"
                >
                  Strip All Metadata
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    { key: 'title', label: 'Title' },
                    { key: 'author', label: 'Author' },
                    { key: 'subject', label: 'Subject' },
                    { key: 'keywords', label: 'Keywords (comma-separated)' },
                    { key: 'creator', label: 'Creator App' },
                    { key: 'producer', label: 'Producer Engine' },
                  ] as const
                ).map((field) => (
                  <div key={field.key}>
                    <label className="mb-1 block text-xs font-semibold">{field.label}</label>
                    <input
                      type="text"
                      value={pdfMeta[field.key]}
                      onChange={(e) => setPdfMeta((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      className="st-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {engine === 'pdf-to-png' && (
            <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <label className="mb-2 block text-xs font-semibold text-[var(--st-text)]">
                Render Resolution Scale
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { scale: 1.5, label: 'Standard (1.5×)' },
                  { scale: 2.0, label: 'High-DPI (2.0×)' },
                  { scale: 2.5, label: 'Ultra Print (2.5×)' },
                ].map((opt) => (
                  <button
                    key={opt.scale}
                    type="button"
                    onClick={() => setPngScale(opt.scale)}
                    className={`cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold ${
                      pngScale === opt.scale
                        ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                        : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {engine === 'remove-pdf-pages' && (
            <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <label className="mb-1.5 block text-xs font-semibold text-[var(--st-text)]">
                Page Numbers or Ranges to Delete (e.g. 2 or 1, 3-4)
              </label>
              <input
                type="text"
                value={removeRange}
                onChange={(e) => setRemoveRange(e.target.value)}
                placeholder="2, 4-5"
                className="st-input w-full max-w-sm px-3 py-2 text-sm"
              />
            </div>
          )}

          {engine === 'header-footer-pdf' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Top Header Text</label>
                <input
                  type="text"
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder="Optional running header"
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Bottom Footer Text</label>
                <input
                  type="text"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Page {page} of {total}"
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Font Size ({hfFontSize}pt)</label>
                <input
                  type="number"
                  min={7}
                  max={24}
                  value={hfFontSize}
                  onChange={(e) => setHfFontSize(Math.max(7, Math.min(24, Number(e.target.value) || 10)))}
                  className="st-input w-full px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <p className="text-xs text-[var(--st-muted)] sm:col-span-3">
                Supported dynamic tokens: <code className="font-mono-tabular">{'{page}'}</code>,{' '}
                <code className="font-mono-tabular">{'{total}'}</code>,{' '}
                <code className="font-mono-tabular">{'{date}'}</code>.
              </p>
            </div>
          )}

          {engine === 'nup-pdf' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                { n: 2 as const, title: '2 Pages Per Sheet (2-Up Landscape)', desc: 'Ideal for handouts and slide decks' },
                { n: 4 as const, title: '4 Pages Per Sheet (4-Up Grid)', desc: 'Saves 75% paper on long reference prints' },
              ]).map((opt) => (
                <button
                  key={opt.n}
                  type="button"
                  onClick={() => setNupPerSheet(opt.n)}
                  className={`cursor-pointer rounded-lg border p-3.5 text-left transition-colors ${
                    nupPerSheet === opt.n
                      ? 'border-[var(--st-accent)] bg-[var(--st-surface-alt)]'
                      : 'border-[var(--st-border)] bg-[var(--st-surface)]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[var(--st-text)]">{opt.title}</p>
                  <p className="mt-1 text-xs text-[var(--st-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>
          )}

          {engine === 'compress-image' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Compression Quality ({Math.round(imgCompressQuality * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.3}
                  max={0.95}
                  step={0.05}
                  value={imgCompressQuality}
                  onChange={(e) => setImgCompressQuality(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Output Format</label>
                <div className="flex gap-2">
                  {(
                    [
                      { mime: 'image/jpeg', label: 'JPG (Universal)' },
                      { mime: 'image/webp', label: 'WebP (Smallest)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.mime}
                      type="button"
                      onClick={() => setImgCompressMime(opt.mime)}
                      className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold ${
                        imgCompressMime === opt.mime
                          ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                          : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {engine === 'resize-image' && (
            <div className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Width (px)</label>
                  <input
                    type="number"
                    min={16}
                    max={8000}
                    value={resizeWidth}
                    onChange={(e) => setResizeWidth(Math.max(16, Number(e.target.value) || 16))}
                    className="st-input w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Height (px){resizeKeepAspect ? ' (Auto)' : ''}
                  </label>
                  <input
                    type="number"
                    min={16}
                    max={8000}
                    disabled={resizeKeepAspect}
                    value={resizeHeight}
                    onChange={(e) => setResizeHeight(Math.max(16, Number(e.target.value) || 16))}
                    className="st-input w-full px-3 py-2 text-sm tabular-nums disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Output Format</label>
                  <select
                    value={resizeMime}
                    onChange={(e) => setResizeMime(e.target.value as typeof resizeMime)}
                    className="st-input w-full px-3 py-2 text-sm"
                  >
                    <option value="image/jpeg">JPG</option>
                    <option value="image/png">PNG</option>
                    <option value="image/webp">WebP</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--st-text)]">
                <input
                  type="checkbox"
                  checked={resizeKeepAspect}
                  onChange={(e) => setResizeKeepAspect(e.target.checked)}
                />
                Lock original aspect ratio (auto-calculates height from width)
              </label>
            </div>
          )}

          {engine === 'convert-image' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Target Format</label>
                <div className="flex gap-2">
                  {(
                    [
                      { mime: 'image/webp', label: 'WebP' },
                      { mime: 'image/png', label: 'PNG' },
                      { mime: 'image/jpeg', label: 'JPG' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.mime}
                      type="button"
                      onClick={() => setConvertImgMime(opt.mime)}
                      className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold ${
                        convertImgMime === opt.mime
                          ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                          : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Encoder Quality ({Math.round(convertImgQuality * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={1}
                  step={0.05}
                  value={convertImgQuality}
                  onChange={(e) => setConvertImgQuality(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>
          )}

          {engine === 'watermark-image' && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Watermark Text</label>
                <input
                  type="text"
                  value={imgWmText}
                  onChange={(e) => setImgWmText(e.target.value)}
                  placeholder="Optional text overlay"
                  className="st-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Visual Filter</label>
                <select
                  value={imgWmFilter}
                  onChange={(e) => setImgWmFilter(e.target.value as typeof imgWmFilter)}
                  className="st-input w-full px-3 py-2 text-sm"
                >
                  <option value="none">Original Colors</option>
                  <option value="grayscale">Black & White</option>
                  <option value="sepia">Vintage Sepia</option>
                  <option value="contrast">High Contrast</option>
                  <option value="brightness">Brighten (+20%)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Opacity ({Math.round(imgWmOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.95}
                  step={0.05}
                  value={imgWmOpacity}
                  onChange={(e) => setImgWmOpacity(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Stamp Color</label>
                <input
                  type="color"
                  value={imgWmColor}
                  onChange={(e) => setImgWmColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded border border-[var(--st-border)]"
                />
              </div>
            </div>
          )}

          {isVisualMode && files.length > 0 && (
            <VisualPageCanvas
              mode={engine as 'edit-pdf' | 'sign-pdf' | 'redact-pdf' | 'pdf-forms'}
              thumbnails={thumbnails}
              annotations={annotations}
              onChangeAnnotations={setAnnotations}
              redactions={redactions}
              onChangeRedactions={setRedactions}
              formFields={formFields}
              onChangeFormFields={setFormFields}
              existingFormNames={existingFormNames}
            />
          )}
        </div>

        {/* Error Display */}
        {errorMsg && (
          <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400">
            {errorMsg}
          </div>
        )}

        {/* Primary Process CTA & Progress */}
        <div className="mt-6 flex flex-col items-center gap-3">
          <button
            type="button"
            disabled={processing}
            onClick={handleRun}
            className="st-btn-primary inline-flex min-h-[48px] w-full max-w-sm cursor-pointer items-center justify-center gap-2 px-6 py-3 text-base font-semibold disabled:opacity-60"
          >
            {processing ? <Loader2 size={18} className="animate-spin" /> : <Play size={17} />}
            <span>{processing ? statusMsg || 'Processing...' : `Run ${tool.name}`}</span>
          </button>

          {processing && (
            <div className="w-full max-w-sm">
              <div className="h-2 overflow-hidden rounded-full bg-[var(--st-surface-alt)]">
                <div
                  className="h-full transition-all duration-200"
                  style={{ width: `${progressPct}%`, backgroundColor: 'var(--st-accent)' }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Summary Visual Result */}
        {summaryRes && (
          <div className="mt-8 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--st-border)] pb-3">
              <h3 className="font-display text-base font-bold text-[var(--st-text)]">Document Summary</h3>
              <span className="font-mono-tabular text-xs text-[var(--st-muted)]">
                {summaryRes.wordCount} words · {summaryRes.readingMinutes} min read ·{' '}
                {summaryRes.engineUsed === 'gemini-ai' ? 'Gemini AI' : 'Code-First Local'}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--st-text)]">{summaryRes.overview}</p>
            {summaryRes.keyPoints.length > 0 && (
              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--st-text)]">
                {summaryRes.keyPoints.map((kp, i) => (
                  <li key={i}>{kp}</li>
                ))}
              </ul>
            )}
            {summaryRes.keywords.length > 0 && (
              <p className="mt-4 text-xs text-[var(--st-muted)]">
                Key terms: {summaryRes.keywords.join(' · ')}
              </p>
            )}
          </div>
        )}

        {/* Compare Side-by-Side Diff Result */}
        {compareResult && (
          <div className="mt-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-4 py-3 text-xs font-semibold tabular-nums">
              <span>
                Pages: {compareResult.pagesA} vs {compareResult.pagesB}
              </span>
              <div className="flex gap-4">
                <span className="text-emerald-600 dark:text-emerald-400">
                  +{compareResult.addedCount} added
                </span>
                <span className="text-red-600 dark:text-red-400">
                  -{compareResult.removedCount} removed
                </span>
                <span className="text-[var(--st-muted)]">{compareResult.unchangedCount} unchanged</span>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto rounded-lg border border-[var(--st-border)] bg-[var(--st-surface)] p-4 font-mono-tabular text-xs leading-relaxed">
              {compareResult.diffs.map((d, idx) => (
                <div
                  key={idx}
                  className={`rounded px-2 py-0.5 ${
                    d.type === 'added'
                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : d.type === 'removed'
                        ? 'bg-red-500/15 text-red-800 dark:text-red-300 line-through'
                        : 'text-[var(--st-muted)]'
                  }`}
                >
                  {d.type === 'added' ? '+ ' : d.type === 'removed' ? '- ' : '  '}
                  {d.text}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completed Output Card */}
        {output && (
          <div className="mt-8 rounded-lg border border-emerald-600/30 bg-emerald-500/10 p-5">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="font-display text-base font-bold text-[var(--st-text)]">
                    {output.filename}
                  </h3>
                  <p className="mt-0.5 text-sm text-[var(--st-muted)]">{output.summary}</p>
                  <p className="font-mono-tabular mt-1 text-xs text-[var(--st-muted)]">
                    Output size: {formatBytes(output.outputBytes)}
                    {output.originalBytes ? ` · Input: ${formatBytes(output.originalBytes)}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => triggerDownload(output)}
                  className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-semibold"
                >
                  <Download size={16} />
                  <span>Download File</span>
                </button>
                {output.previewText && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(output.previewText || '');
                      toast('Copied text to clipboard.', 'success');
                    }}
                    className="st-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold"
                  >
                    <Copy size={15} />
                    <span>Copy Text</span>
                  </button>
                )}
              </div>
            </div>

            {output.previewText && (
              <pre className="mt-4 max-h-64 overflow-y-auto whitespace-pre-wrap rounded border border-[var(--st-border)] bg-[var(--st-surface)] p-3.5 font-mono-tabular text-xs leading-relaxed text-[var(--st-text)]">
                {output.previewText}
              </pre>
            )}

            <AdSlot slotKey="post_download" className="mt-4" />
          </div>
        )}
          </>
        )}
      </section>

      {/* SEO Instructional Content + Sidebar Ad Placement */}
      <section className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-8">
          {/* 3-Step How-To Guide */}
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--st-text)]">
              How to use {tool.name} online
            </h2>
            <ol className="mt-5 space-y-4">
              {tool.howto_steps.map((step, i) => (
                <li key={i} className="st-card flex items-start gap-4 p-5">
                  <span
                    className="font-mono-tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-sm font-bold text-white"
                    style={{ backgroundColor: 'var(--st-accent)' }}
                  >
                    0{i + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[var(--st-text)]">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--st-muted)]">
                      {step.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Tool FAQs */}
          <div>
            <h2 className="font-display text-2xl font-bold text-[var(--st-text)]">
              Frequently Asked Questions
            </h2>
            <div className="mt-4 divide-y divide-[var(--st-border)] rounded-[var(--st-radius)] border border-[var(--st-border)] bg-[var(--st-surface)]">
              {tool.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[var(--st-text)]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="px-5 pb-4 text-sm leading-relaxed text-[var(--st-muted)]">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar: AdSense Rectangle + Related Tools */}
        <aside className="space-y-6 lg:col-span-4">
          <AdSlot slotKey="tool_sidebar" />

          {relatedTools.length > 0 && (
            <div className="st-card p-5">
              <h3 className="font-display text-base font-bold text-[var(--st-text)]">
                Related {tool.category} Tools
              </h3>
              <ul className="mt-4 space-y-2">
                {relatedTools.map((rel) => (
                  <li key={rel.slug}>
                    <button
                      type="button"
                      onClick={() => navigate(`/tool/${rel.slug}`)}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-[var(--st-surface-alt)]"
                    >
                      <ToolIcon name={rel.icon} color={rel.accent_color} size={18} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--st-text)]">
                          {rel.name}
                        </p>
                        <p className="truncate text-xs text-[var(--st-muted)]">{rel.description}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}
