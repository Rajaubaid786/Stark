import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Plus, Trash2 } from 'lucide-react';
import type {
  FormFieldSpec,
  PageThumbnail,
  PdfAnnotation,
  RedactionBox,
} from '../lib/pdfEngine.ts';

interface VisualPageCanvasProps {
  mode: 'edit-pdf' | 'sign-pdf' | 'redact-pdf' | 'pdf-forms';
  thumbnails: PageThumbnail[];
  annotations: PdfAnnotation[];
  onChangeAnnotations: (items: PdfAnnotation[]) => void;
  redactions: RedactionBox[];
  onChangeRedactions: (items: RedactionBox[]) => void;
  formFields: FormFieldSpec[];
  onChangeFormFields: (items: FormFieldSpec[]) => void;
  existingFormNames?: string[];
}

export function VisualPageCanvas({
  mode,
  thumbnails,
  annotations,
  onChangeAnnotations,
  redactions,
  onChangeRedactions,
  formFields,
  onChangeFormFields,
  existingFormNames = [],
}: VisualPageCanvasProps) {
  const [pageIdx, setPageIdx] = useState(0);

  // Edit PDF state
  const [editTool, setEditTool] = useState<'text' | 'rect'>('text');
  const [editText, setEditText] = useState('Approved by Stark');
  const [editFontSize, setEditFontSize] = useState(16);
  const [editColor, setEditColor] = useState('#E5322D');

  // Sign PDF state
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [sigDataUrl, setSigDataUrl] = useState('');
  const [typedSig, setTypedSig] = useState('');

  // Form builder state
  const [fieldType, setFieldType] = useState<'text' | 'checkbox' | 'dropdown'>('text');
  const [fieldName, setFieldName] = useState('Full Name');
  const [fieldDefault, setFieldDefault] = useState('');

  // Redact drag box state
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (pageIdx >= thumbnails.length) setPageIdx(0);
  }, [thumbnails.length, pageIdx]);

  const currentThumb = thumbnails[pageIdx];

  const clearSigPad = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setSigDataUrl('');
  };

  const renderTypedSignature = (text: string) => {
    setTypedSig(text);
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!text.trim()) {
      setSigDataUrl('');
      return;
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = 'italic 34px Georgia, serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 20, canvas.height / 2);
    setSigDataUrl(canvas.toDataURL('image/png'));
  };

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const onSigDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerCoords(e);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
  };

  const onSigMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const onSigUp = () => {
    if (!drawing) return;
    setDrawing(false);
    const canvas = sigCanvasRef.current;
    if (canvas) {
      setSigDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode === 'redact-pdf') return; // Handled via drag
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0.02, Math.min(0.88, (e.clientX - rect.left) / rect.width));
    const yPct = Math.max(0.02, Math.min(0.92, (e.clientY - rect.top) / rect.height));
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (mode === 'edit-pdf') {
      if (editTool === 'text') {
        onChangeAnnotations([
          ...annotations,
          {
            id,
            pageIndex: pageIdx,
            type: 'text',
            xPct,
            yPct,
            text: editText || 'Text',
            fontSize: editFontSize,
            colorHex: editColor,
          },
        ]);
      } else {
        onChangeAnnotations([
          ...annotations,
          {
            id,
            pageIndex: pageIdx,
            type: 'rect',
            xPct,
            yPct,
            wPct: 0.24,
            hPct: 0.06,
            colorHex: editColor,
          },
        ]);
      }
    } else if (mode === 'sign-pdf') {
      if (!sigDataUrl) return;
      onChangeAnnotations([
        ...annotations,
        {
          id,
          pageIndex: pageIdx,
          type: 'signature',
          xPct: Math.max(0.02, xPct - 0.12),
          yPct: Math.max(0.02, yPct - 0.04),
          wPct: 0.28,
          hPct: 0.1,
          imageDataUrl: sigDataUrl,
        },
      ]);
    } else if (mode === 'pdf-forms') {
      onChangeFormFields([
        ...formFields,
        {
          id,
          name: fieldName || `Field_${formFields.length + 1}`,
          type: fieldType,
          pageIndex: pageIdx,
          xPct,
          yPct,
          defaultValue: fieldDefault,
          options: fieldType === 'dropdown' ? ['Approved', 'Pending Review', 'Rejected'] : undefined,
        },
      ]);
    }
  };

  const handleRedactDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode !== 'redact-pdf') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handleRedactMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart || mode !== 'redact-pdf') return;
    const rect = e.currentTarget.getBoundingClientRect();
    setDragCurrent({
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    });
  };

  const handleRedactUp = () => {
    if (!dragStart || !dragCurrent || mode !== 'redact-pdf') return;
    const xPct = Math.min(dragStart.x, dragCurrent.x);
    const yPct = Math.min(dragStart.y, dragCurrent.y);
    const wPct = Math.abs(dragCurrent.x - dragStart.x);
    const hPct = Math.abs(dragCurrent.y - dragStart.y);

    if (wPct > 0.02 && hPct > 0.015) {
      onChangeRedactions([
        ...redactions,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          pageIndex: pageIdx,
          xPct,
          yPct,
          wPct,
          hPct,
        },
      ]);
    }
    setDragStart(null);
    setDragCurrent(null);
  };

  if (!currentThumb) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--st-border)] p-8 text-center text-sm text-[var(--st-muted)]">
        Rendering PDF pages for visual editing...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Controls Column */}
      <div className="space-y-4 lg:col-span-5">
        {thumbnails.length > 1 && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--st-text)]">
              Active Page ({pageIdx + 1} of {thumbnails.length})
            </label>
            <div className="flex flex-wrap gap-1.5">
              {thumbnails.map((t, i) => (
                <button
                  key={t.pageNumber}
                  type="button"
                  onClick={() => setPageIdx(i)}
                  className={`min-h-[36px] min-w-[36px] cursor-pointer rounded-md border px-2.5 text-xs font-semibold tabular-nums ${
                    i === pageIdx
                      ? 'border-[var(--st-accent)] bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                      : 'border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                  }`}
                >
                  {t.pageNumber}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'edit-pdf' && (
          <div className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
            <p className="text-xs font-semibold text-[var(--st-text)]">
              1. Pick tool, then click anywhere on the page preview
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditTool('text')}
                className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold ${
                  editTool === 'text'
                    ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                    : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                }`}
              >
                Add Text
              </button>
              <button
                type="button"
                onClick={() => setEditTool('rect')}
                className={`flex-1 cursor-pointer rounded-md px-3 py-2 text-xs font-semibold ${
                  editTool === 'rect'
                    ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                    : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                }`}
              >
                Highlight Box
              </button>
            </div>
            {editTool === 'text' && (
              <>
                <input
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  placeholder="Enter annotation text..."
                  className="st-input w-full px-3 py-2 text-sm"
                />
                <div className="flex items-center gap-3">
                  <label className="text-xs text-[var(--st-muted)]">Size</label>
                  <input
                    type="number"
                    min={10}
                    max={48}
                    value={editFontSize}
                    onChange={(e) => setEditFontSize(Number(e.target.value) || 16)}
                    className="st-input w-20 px-2 py-1 text-sm tabular-nums"
                  />
                  <label className="text-xs text-[var(--st-muted)]">Color</label>
                  <input
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value)}
                    className="h-8 w-10 cursor-pointer rounded border border-[var(--st-border)]"
                  />
                </div>
              </>
            )}
            {annotations.length > 0 && (
              <div className="border-t border-[var(--st-border)] pt-3">
                <div className="flex items-center justify-between text-xs text-[var(--st-muted)]">
                  <span>{annotations.length} annotation(s) placed</span>
                  <button
                    type="button"
                    onClick={() => onChangeAnnotations([])}
                    className="cursor-pointer text-red-600 hover:underline"
                  >
                    Clear all
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'sign-pdf' && (
          <div className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--st-text)]">
                <PenTool size={14} /> Draw or type your signature
              </p>
              <button
                type="button"
                onClick={clearSigPad}
                className="flex cursor-pointer items-center gap-1 text-xs text-[var(--st-muted)] hover:text-[var(--st-text)]"
              >
                <Eraser size={13} /> Clear
              </button>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={360}
              height={110}
              onPointerDown={onSigDown}
              onPointerMove={onSigMove}
              onPointerUp={onSigUp}
              onPointerLeave={onSigUp}
              className="w-full touch-none rounded-md border border-[var(--st-border)] bg-white cursor-crosshair"
            />
            <input
              type="text"
              value={typedSig}
              onChange={(e) => renderTypedSignature(e.target.value)}
              placeholder="Or type name to generate cursive signature..."
              className="st-input w-full px-3 py-2 text-sm"
            />
            <p className="text-xs text-[var(--st-muted)]">
              {sigDataUrl
                ? 'Signature ready — click anywhere on the PDF page preview to stamp it.'
                : 'Draw on the white pad or type your name above first.'}
            </p>
            {annotations.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeAnnotations([])}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-red-600 hover:underline"
              >
                <Trash2 size={13} /> Remove {annotations.length} placed signature(s)
              </button>
            )}
          </div>
        )}

        {mode === 'redact-pdf' && (
          <div className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
            <p className="text-xs font-semibold text-[var(--st-text)]">
              Click and drag over sensitive text on the page preview
            </p>
            <p className="text-xs leading-relaxed text-[var(--st-muted)]">
              Stark permanently rasterizes each redacted page into a flattened image so hidden text cannot be copied, searched, or recovered.
            </p>
            <div className="flex items-center justify-between border-t border-[var(--st-border)] pt-3 text-xs">
              <span className="font-semibold tabular-nums text-[var(--st-text)]">
                {redactions.length} redaction box(es) marked
              </span>
              {redactions.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChangeRedactions([])}
                  className="cursor-pointer font-medium text-red-600 hover:underline"
                >
                  Reset masks
                </button>
              )}
            </div>
          </div>
        )}

        {mode === 'pdf-forms' && (
          <div className="space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-4">
            <p className="text-xs font-semibold text-[var(--st-text)]">
              Configure a field, then click on the page to insert it
            </p>
            {existingFormNames.length > 0 && (
              <div className="rounded border border-[var(--st-border)] bg-[var(--st-surface)] p-2.5 text-xs text-[var(--st-muted)]">
                Detected existing fields: {existingFormNames.join(', ')}
              </div>
            )}
            <div className="grid grid-cols-3 gap-1.5">
              {(['text', 'checkbox', 'dropdown'] as const).map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => setFieldType(ft)}
                  className={`cursor-pointer rounded-md px-2 py-2 text-xs font-semibold capitalize ${
                    fieldType === ft
                      ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                      : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
                  }`}
                >
                  {ft}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
              placeholder="Field label (e.g. Client Name)"
              className="st-input w-full px-3 py-2 text-sm"
            />
            {fieldType === 'text' && (
              <input
                type="text"
                value={fieldDefault}
                onChange={(e) => setFieldDefault(e.target.value)}
                placeholder="Optional default text value"
                className="st-input w-full px-3 py-2 text-sm"
              />
            )}
            {formFields.length > 0 && (
              <div className="space-y-1.5 border-t border-[var(--st-border)] pt-3">
                <div className="flex items-center justify-between text-xs text-[var(--st-muted)]">
                  <span>{formFields.length} new field(s) ready</span>
                  <button
                    type="button"
                    onClick={() => onChangeFormFields([])}
                    className="cursor-pointer text-red-600 hover:underline"
                  >
                    Clear
                  </button>
                </div>
                {formFields.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded bg-[var(--st-surface)] px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate font-medium text-[var(--st-text)]">
                      {f.name} ({f.type} · p.{f.pageIndex + 1})
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeFormFields(formFields.filter((x) => x.id !== f.id))}
                      className="cursor-pointer text-[var(--st-muted)] hover:text-red-600"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive Page Stage */}
      <div className="lg:col-span-7">
        <div className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-3">
          <div
            onClick={handleStageClick}
            onPointerDown={handleRedactDown}
            onPointerMove={handleRedactMove}
            onPointerUp={handleRedactUp}
            onPointerCancel={() => {
              setDragStart(null);
              setDragCurrent(null);
            }}
            className={`relative mx-auto w-full max-w-[540px] select-none overflow-hidden rounded border border-[var(--st-border)] bg-white shadow-sm cursor-crosshair ${
              mode === 'redact-pdf' ? 'touch-none' : ''
            }`}
          >
            <img
              src={currentThumb.dataUrl}
              alt={`PDF Page ${currentThumb.pageNumber}`}
              draggable={false}
              className="block w-full h-auto"
            />

            {/* Rendered Edit/Sign Overlays */}
            {annotations
              .filter((a) => a.pageIndex === pageIdx)
              .map((ann) => (
                <div
                  key={ann.id}
                  style={{
                    left: `${ann.xPct * 100}%`,
                    top: `${ann.yPct * 100}%`,
                    width: ann.wPct ? `${ann.wPct * 100}%` : undefined,
                    height: ann.hPct ? `${ann.hPct * 100}%` : undefined,
                  }}
                  className="pointer-events-none absolute"
                >
                  {ann.type === 'text' && (
                    <span
                      style={{ color: ann.colorHex, fontSize: `${Math.max(11, (ann.fontSize || 16) * 0.78)}px` }}
                      className="font-bold whitespace-nowrap"
                    >
                      {ann.text}
                    </span>
                  )}
                  {ann.type === 'rect' && (
                    <div
                      style={{ backgroundColor: `${ann.colorHex}45`, borderColor: ann.colorHex }}
                      className="h-full w-full border-2"
                    />
                  )}
                  {ann.type === 'signature' && ann.imageDataUrl && (
                    <img src={ann.imageDataUrl} alt="Signature" className="h-full w-full object-contain" />
                  )}
                </div>
              ))}

            {/* Rendered Permanent Redaction Masks */}
            {redactions
              .filter((r) => r.pageIndex === pageIdx)
              .map((box) => (
                <div
                  key={box.id}
                  style={{
                    left: `${box.xPct * 100}%`,
                    top: `${box.yPct * 100}%`,
                    width: `${box.wPct * 100}%`,
                    height: `${box.hPct * 100}%`,
                  }}
                  className="pointer-events-none absolute bg-black"
                />
              ))}

            {/* Active Redaction Drag Preview */}
            {dragStart && dragCurrent && (
              <div
                style={{
                  left: `${Math.min(dragStart.x, dragCurrent.x) * 100}%`,
                  top: `${Math.min(dragStart.y, dragCurrent.y) * 100}%`,
                  width: `${Math.abs(dragCurrent.x - dragStart.x) * 100}%`,
                  height: `${Math.abs(dragCurrent.y - dragStart.y) * 100}%`,
                }}
                className="pointer-events-none absolute border-2 border-red-500 bg-black/75"
              />
            )}

            {/* Rendered Interactive Form Fields */}
            {formFields
              .filter((f) => f.pageIndex === pageIdx)
              .map((f) => (
                <div
                  key={f.id}
                  style={{ left: `${f.xPct * 100}%`, top: `${f.yPct * 100}%` }}
                  className="pointer-events-none absolute flex items-center gap-1 rounded border-2 border-indigo-600 bg-indigo-50/90 px-2 py-0.5 text-[11px] font-semibold text-indigo-900"
                >
                  <Plus size={11} />
                  <span>{f.name}</span>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}
