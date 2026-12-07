import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Copy,
  Download,
  FolderArchive,
  Mic,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  analyzeTextMetrics,
  createZipArchive,
  encodeWavBlob,
  generateQrCodeAssets,
  inspectZipArchive,
  runDevTransform,
  transformTextStudio,
  type ZipEntryItem,
} from '../lib/multiSuiteEngine.ts';
import { formatBytes } from '../lib/pdfEngine.ts';
import { useApp } from '../context/AppContext.tsx';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function MultiSuitePanels({
  engine,
  onRunLogged,
}: {
  engine: string;
  onRunLogged: () => void;
}) {
  const { toast } = useApp();

  // ================= 1. QR CODE GENERATOR =================
  const [qrText, setQrText] = useState('https://starktools.io');
  const [qrDark, setQrDark] = useState('#111827');
  const [qrLight, setQrLight] = useState('#FFFFFF');
  const [qrSize, setQrSize] = useState(512);
  const [qrEcc, setQrEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [qrPreview, setQrPreview] = useState('');
  const [qrSvg, setQrSvg] = useState('');
  const [qrBlob, setQrBlob] = useState<Blob | null>(null);

  useEffect(() => {
    if (engine !== 'qr-generator') return;
    let active = true;
    generateQrCodeAssets(qrText, {
      darkColor: qrDark,
      lightColor: qrLight,
      size: qrSize,
      ecc: qrEcc,
    })
      .then((res) => {
        if (!active) return;
        setQrPreview(res.pngDataUrl);
        setQrSvg(res.svgText);
        setQrBlob(res.pngBlob);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [engine, qrText, qrDark, qrLight, qrSize, qrEcc]);

  // ================= 2. ZIP ARCHIVER & EXTRACTOR =================
  const [zipTab, setZipTab] = useState<'create' | 'extract'>('create');
  const [zipFiles, setZipFiles] = useState<File[]>([]);
  const [zipName, setZipName] = useState('stark-bundle');
  const [zipEntries, setZipEntries] = useState<ZipEntryItem[]>([]);
  const [zipBusy, setZipBusy] = useState(false);

  // ================= 3. DEV CONVERTER (JSON / CSV / BASE64) =================
  const [devInput, setDevInput] = useState(
    '[\n  {"tool": "Merge PDF", "suite": "pdf", "cost": "$0"},\n  {"tool": "Compress Image", "suite": "image", "cost": "$0"}\n]'
  );
  const [devOutput, setDevOutput] = useState('');
  const [devError, setDevError] = useState('');

  // ================= 4. WORD COUNTER & TEXT STUDIO =================
  const [studioText, setStudioText] = useState(
    'Stark runs 50 free PDF, Image, Media, and Web tools directly inside your web browser.\nZero cloud uploads. Instant speed across mobile and desktop.'
  );

  // ================= 5. VIDEO FRAME EXTRACTOR =================
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoName, setVideoName] = useState('');
  const [capturedFrames, setCapturedFrames] = useState<Array<{ id: string; time: string; dataUrl: string }>>([]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // ================= 6. VOICE RECORDER TO WAV =================
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [wavUrl, setWavUrl] = useState('');
  const [wavBlob, setWavBlob] = useState<Blob | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const timerRef = useRef<number | null>(null);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    const sampleRate = audioCtxRef.current?.sampleRate || 44100;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (pcmChunksRef.current.length > 0) {
      const blob = encodeWavBlob(pcmChunksRef.current, sampleRate);
      if (wavUrl) URL.revokeObjectURL(wavUrl);
      setWavBlob(blob);
      setWavUrl(URL.createObjectURL(blob));
      onRunLogged();
      toast('Recording saved to local WAV buffer.', 'success');
    }
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (audioStreamRef.current) audioStreamRef.current.getTracks().forEach((t) => t.stop());
      if (wavUrl) URL.revokeObjectURL(wavUrl);
    };
  }, [wavUrl]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      pcmChunksRef.current = [];

      processor.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        pcmChunksRef.current.push(new Float32Array(input));
      };

      source.connect(processor);
      processor.connect(ctx.destination);

      audioStreamRef.current = stream;
      audioCtxRef.current = ctx;
      processorRef.current = processor;
      setRecSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      toast('Microphone access denied or unavailable in this browser.', 'error');
    }
  };

  // ================= RENDER SWITCH =================
  if (engine === 'qr-generator') {
    return (
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--st-text)]">
              URL, Text, Email, or Wi-Fi Payload
            </label>
            <textarea
              rows={4}
              value={qrText}
              onChange={(e) => setQrText(e.target.value)}
              placeholder="https://yourwebsite.com or WIFI:T:WPA;S:MyNetwork;P:MyPass;;"
              className="st-input w-full p-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">Foreground</label>
              <input
                type="color"
                value={qrDark}
                onChange={(e) => setQrDark(e.target.value)}
                className="h-10 w-full cursor-pointer rounded border border-[var(--st-border)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Background</label>
              <input
                type="color"
                value={qrLight}
                onChange={(e) => setQrLight(e.target.value)}
                className="h-10 w-full cursor-pointer rounded border border-[var(--st-border)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Resolution</label>
              <select
                value={qrSize}
                onChange={(e) => setQrSize(Number(e.target.value))}
                className="st-input w-full px-2.5 py-2 text-sm tabular-nums"
              >
                <option value={256}>256 px</option>
                <option value={512}>512 px</option>
                <option value={1024}>1024 px</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Error Correction</label>
              <select
                value={qrEcc}
                onChange={(e) => setQrEcc(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                className="st-input w-full px-2.5 py-2 text-sm"
              >
                <option value="L">Low (7%)</option>
                <option value="M">Medium (15%)</option>
                <option value="Q">Quartile (25%)</option>
                <option value="H">High (30%)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                if (qrBlob) {
                  downloadBlob(qrBlob, 'stark-qrcode.png');
                  onRunLogged();
                  toast('Downloaded PNG QR code.', 'success');
                }
              }}
              className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-semibold"
            >
              <Download size={16} />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (qrSvg) {
                  downloadBlob(new Blob([qrSvg], { type: 'image/svg+xml' }), 'stark-qrcode.svg');
                  onRunLogged();
                  toast('Downloaded scalable SVG QR code.', 'success');
                }
              }}
              className="st-btn-secondary inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-semibold"
            >
              <Download size={16} />
              <span>Download Vector SVG</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-6 lg:col-span-5">
          {qrPreview ? (
            <img
              src={qrPreview}
              alt="Generated QR code preview"
              className="h-56 w-56 rounded-lg border border-[var(--st-border)] bg-white p-2 shadow-sm"
            />
          ) : (
            <p className="text-xs text-[var(--st-muted)]">Generating QR code...</p>
          )}
          <p className="mt-3 text-xs text-[var(--st-muted)]">
            Permanent static QR code · Never expires · Zero tracking redirects
          </p>
        </div>
      </div>
    );
  }

  if (engine === 'zip-tools') {
    return (
      <div className="space-y-5">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setZipTab('create')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold ${
              zipTab === 'create'
                ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
            }`}
          >
            Create ZIP Archive
          </button>
          <button
            type="button"
            onClick={() => setZipTab('extract')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold ${
              zipTab === 'extract'
                ? 'bg-[var(--st-accent)] text-[var(--st-accent-fg)]'
                : 'border border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)]'
            }`}
          >
            Inspect & Unzip Archive
          </button>
        </div>

        {zipTab === 'create' ? (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[var(--st-border)] bg-[var(--st-surface-alt)] p-8 text-center hover:border-[var(--st-accent)]">
              <Upload size={26} style={{ color: 'var(--st-accent)' }} />
              <p className="mt-2 text-sm font-semibold text-[var(--st-text)]">
                Drop any files to bundle into a compressed .ZIP
              </p>
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={(e) => {
                  if (e.target.files) setZipFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
                  e.target.value = '';
                }}
              />
            </label>

            {zipFiles.length > 0 && (
              <div className="space-y-2">
                {zipFiles.map((f, i) => (
                  <div
                    key={`${f.name}-${i}`}
                    className="flex items-center justify-between rounded border border-[var(--st-border)] bg-[var(--st-surface-alt)] px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-[var(--st-text)]">
                      {f.name} ({formatBytes(f.size)})
                    </span>
                    <button
                      type="button"
                      onClick={() => setZipFiles(zipFiles.filter((_, idx) => idx !== i))}
                      className="cursor-pointer text-[var(--st-muted)] hover:text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <input
                    type="text"
                    value={zipName}
                    onChange={(e) => setZipName(e.target.value)}
                    placeholder="archive-name"
                    className="st-input px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={zipBusy}
                    onClick={async () => {
                      setZipBusy(true);
                      try {
                        const out = await createZipArchive(zipFiles, zipName);
                        downloadBlob(out.blob, out.filename);
                        onRunLogged();
                        toast(out.summary, 'success');
                      } catch (err: unknown) {
                        toast(err instanceof Error ? err.message : 'ZIP failed.', 'error');
                      } finally {
                        setZipBusy(false);
                      }
                    }}
                    className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-5 py-2 text-sm font-semibold"
                  >
                    <FolderArchive size={16} />
                    <span>{zipBusy ? 'Compressing...' : 'Download .ZIP Archive'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[var(--st-border)] bg-[var(--st-surface-alt)] p-8 text-center hover:border-[var(--st-accent)]">
              <FolderArchive size={26} style={{ color: 'var(--st-accent)' }} />
              <p className="mt-2 text-sm font-semibold text-[var(--st-text)]">
                Select a .ZIP file to inspect and extract contents locally
              </p>
              <input
                type="file"
                accept=".zip,application/zip"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const list = await inspectZipArchive(f);
                    setZipEntries(list);
                    onRunLogged();
                    toast(`Found ${list.length} file(s) inside ${f.name}.`, 'success');
                  } catch {
                    toast('Unable to read ZIP archive.', 'error');
                  }
                  e.target.value = '';
                }}
              />
            </label>

            {zipEntries.length > 0 && (
              <div className="divide-y divide-[var(--st-border)] rounded-lg border border-[var(--st-border)]">
                {zipEntries.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="truncate font-mono-tabular text-xs text-[var(--st-text)]">
                      {entry.name}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const blob = await entry.getBlob();
                        downloadBlob(blob, entry.name.split('/').pop() || entry.name);
                      }}
                      className="st-btn-secondary inline-flex cursor-pointer items-center gap-1 px-3 py-1 text-xs font-semibold shrink-0"
                    >
                      <Download size={13} />
                      <span>Extract</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (engine === 'dev-converter') {
    const actions: Array<{ id: Parameters<typeof runDevTransform>[0]; label: string }> = [
      { id: 'json-format', label: 'Format JSON' },
      { id: 'json-minify', label: 'Minify JSON' },
      { id: 'json-to-csv', label: 'JSON → CSV' },
      { id: 'csv-to-json', label: 'CSV → JSON' },
      { id: 'base64-encode', label: 'Base64 Encode' },
      { id: 'base64-decode', label: 'Base64 Decode' },
    ];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {actions.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={() => {
                setDevError('');
                try {
                  const res = runDevTransform(act.id, devInput);
                  setDevOutput(res);
                  onRunLogged();
                } catch (err: unknown) {
                  setDevError(err instanceof Error ? err.message : 'Transform failed.');
                }
              }}
              className="st-btn-secondary cursor-pointer px-3.5 py-2 text-xs font-semibold"
            >
              {act.label}
            </button>
          ))}
        </div>

        {devError && (
          <p className="rounded-md bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">
            {devError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--st-muted)]">Input</label>
            <textarea
              rows={11}
              value={devInput}
              onChange={(e) => setDevInput(e.target.value)}
              className="st-input font-mono-tabular w-full p-3 text-xs leading-relaxed"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--st-muted)]">Output</label>
              {devOutput && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(devOutput);
                    toast('Copied output to clipboard.', 'success');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--st-accent)' }}
                >
                  <Copy size={12} /> Copy
                </button>
              )}
            </div>
            <textarea
              rows={11}
              readOnly
              value={devOutput}
              placeholder="Click any transform button above..."
              className="st-input font-mono-tabular w-full bg-[var(--st-surface-alt)] p-3 text-xs leading-relaxed"
            />
          </div>
        </div>
      </div>
    );
  }

  if (engine === 'text-studio') {
    const m = analyzeTextMetrics(studioText);
    const ops: Array<{ id: Parameters<typeof transformTextStudio>[1]; label: string }> = [
      { id: 'upper', label: 'UPPERCASE' },
      { id: 'lower', label: 'lowercase' },
      { id: 'title', label: 'Title Case' },
      { id: 'slug', label: 'url-slug' },
      { id: 'dedupe', label: 'Remove Duplicate Lines' },
      { id: 'trim-lines', label: 'Strip Blank Lines' },
    ];

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {[
            { label: 'Words', val: m.words },
            { label: 'Characters', val: m.chars },
            { label: 'No Spaces', val: m.charsNoSpaces },
            { label: 'Sentences', val: m.sentences },
            { label: 'Lines', val: m.lines },
            { label: 'Read Time', val: `${m.readingSeconds}s` },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-3 text-center"
            >
              <p className="font-mono-tabular text-lg font-bold text-[var(--st-text)]">{stat.val}</p>
              <p className="text-[11px] text-[var(--st-muted)]">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {ops.map((op) => (
            <button
              key={op.id}
              type="button"
              onClick={() => {
                setStudioText(transformTextStudio(studioText, op.id));
                onRunLogged();
              }}
              className="st-btn-secondary cursor-pointer px-3 py-1.5 text-xs font-semibold"
            >
              {op.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(studioText);
              toast('Copied text to clipboard.', 'success');
            }}
            className="st-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
          >
            <Copy size={13} /> Copy Result
          </button>
        </div>

        <textarea
          rows={10}
          value={studioText}
          onChange={(e) => setStudioText(e.target.value)}
          placeholder="Paste or type text here..."
          className="st-input w-full p-4 text-sm leading-relaxed"
        />
      </div>
    );
  }

  if (engine === 'video-thumbnail') {
    const captureVideoFrame = () => {
      const video = videoElRef.current;
      if (!video || !video.videoWidth) {
        toast('Load a video file first and wait for it to preview.', 'error');
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/png');
      const mins = Math.floor(video.currentTime / 60);
      const secs = (video.currentTime % 60).toFixed(1).padStart(4, '0');
      setCapturedFrames((prev) => [
        { id: `${Date.now()}`, time: `${mins}:${secs}`, dataUrl },
        ...prev,
      ]);
      onRunLogged();
      toast(`Captured frame at ${mins}:${secs}.`, 'success');
    };

    return (
      <div className="space-y-5">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[var(--st-border)] bg-[var(--st-surface-alt)] p-7 text-center hover:border-[var(--st-accent)]">
          <Upload size={26} style={{ color: 'var(--st-accent)' }} />
          <p className="mt-2 text-sm font-semibold text-[var(--st-text)]">
            {videoName ? `Loaded: ${videoName}` : 'Select an MP4, WebM, or MOV video file'}
          </p>
          <p className="mt-1 text-xs text-[var(--st-muted)]">
            Decoded strictly inside your browser — zero video upload wait times
          </p>
          <input
            type="file"
            accept="video/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (videoUrl) URL.revokeObjectURL(videoUrl);
              setVideoUrl(URL.createObjectURL(f));
              setVideoName(f.name);
              setCapturedFrames([]);
            }}
          />
        </label>

        {videoUrl && (
          <div className="space-y-3">
            <video
              ref={videoElRef}
              src={videoUrl}
              controls
              className="mx-auto max-h-96 w-full rounded-lg border border-[var(--st-border)] bg-black"
            />
            <div className="flex justify-center">
              <button
                type="button"
                onClick={captureVideoFrame}
                className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-5 py-2.5 text-sm font-semibold"
              >
                <Camera size={16} />
                <span>Capture Current Frame as PNG</span>
              </button>
            </div>
          </div>
        )}

        {capturedFrames.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {capturedFrames.map((frame) => (
              <div key={frame.id} className="st-card overflow-hidden p-3">
                <img
                  src={frame.dataUrl}
                  alt={`Video frame at ${frame.time}`}
                  className="aspect-video w-full rounded object-cover"
                />
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="font-mono-tabular font-semibold text-[var(--st-muted)]">
                    Timestamp {frame.time}
                  </span>
                  <a
                    href={frame.dataUrl}
                    download={`stark-frame-${frame.time.replace(':', '-')}.png`}
                    className="font-semibold hover:underline"
                    style={{ color: 'var(--st-accent)' }}
                  >
                    Download PNG
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ================= AUDIO RECORDER TO WAV =================
  return (
    <div className="flex flex-col items-center space-y-5 py-4 text-center">
      <div className="font-mono-tabular text-4xl font-bold text-[var(--st-text)]">
        {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:
        {String(recSeconds % 60).padStart(2, '0')}
      </div>
      <p className="max-w-md text-xs text-[var(--st-muted)]">
        Audio is captured via Web Audio API and encoded into standard 16-bit PCM .WAV locally in browser memory.
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        {!recording ? (
          <button
            type="button"
            onClick={startRecording}
            className="st-btn-primary inline-flex cursor-pointer items-center gap-2 px-6 py-3 text-sm font-semibold"
          >
            <Mic size={17} />
            <span>Start Microphone Recording</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--st-radius)] bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700"
          >
            <Square size={15} />
            <span>Stop & Encode WAV</span>
          </button>
        )}
      </div>

      {wavUrl && wavBlob && (
        <div className="w-full max-w-lg space-y-3 rounded-lg border border-[var(--st-border)] bg-[var(--st-surface-alt)] p-5">
          <audio src={wavUrl} controls className="w-full" />
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono-tabular text-[var(--st-muted)]">
              WAV Output · {formatBytes(wavBlob.size)}
            </span>
            <button
              type="button"
              onClick={() => downloadBlob(wavBlob, `stark-recording-${Date.now()}.wav`)}
              className="st-btn-primary inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <Download size={14} />
              <span>Download .WAV</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
