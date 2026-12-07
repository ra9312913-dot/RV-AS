import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  FileUp,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  ocrCoordinator,
  ONNX_OCR_CATALOG,
  type OcrEnginePreference,
  type OcrEngineState,
} from '../ocr/ocrRouter';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import { StylusCanvas } from './StylusCanvas';
import type { PaperStyle, Stroke } from '../types';

interface OcrEngineModalProps {
  open: boolean;
  fingerDraw: boolean;
  onToggleFingerDraw: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const PREF_OPTIONS: Array<{ id: OcrEnginePreference; label: string }> = [
  { id: 'auto', label: 'Auto (Best Available)' },
  { id: 'mlkit', label: 'Android ML Kit' },
  { id: 'onnx', label: 'ONNX Neural' },
  { id: 'builtin', label: 'Built-in Ink' },
];

export const OcrEngineModal: React.FC<OcrEngineModalProps> = ({
  open,
  fingerDraw,
  onToggleFingerDraw,
  onClose,
  onToast,
}) => {
  const [ocrState, setOcrState] = useState<OcrEngineState>(() => ocrCoordinator.getState());
  const [testStrokes, setTestStrokes] = useState<Stroke[]>([]);
  const [testPaper, setTestPaper] = useState<PaperStyle>('ruled');
  const [testResult, setTestResult] = useState('');
  const [testing, setTesting] = useState(false);

  const onnxFileRef = useRef<HTMLInputElement | null>(null);
  const dictFileRef = useRef<HTMLInputElement | null>(null);
  const [pendingOnnxFile, setPendingOnnxFile] = useState<File | null>(null);
  const [pendingDictText, setPendingDictText] = useState<string>('');

  useEffect(() => {
    const unsub = ocrCoordinator.subscribe(setOcrState);
    return unsub;
  }, []);

  if (!open) return null;

  const isBusy = Boolean(ocrState.busyLabel);

  const handleInstallMlKit = async () => {
    const res = await ocrCoordinator.installAndroidInk();
    if (res.ok) {
      onToast('Android ML Kit Digital Ink ready offline');
    } else {
      onToast(res.error || 'Could not download ML Kit Digital Ink');
    }
  };

  const handleInstallOnnx = async (spec: (typeof ONNX_OCR_CATALOG)[number]) => {
    try {
      await ocrCoordinator.installCatalogOnnx(spec);
      onToast(`${spec.name} cached offline`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Download failed');
    }
  };

  const handleCustomImport = async () => {
    if (!pendingOnnxFile) {
      onToast('Choose a .onnx model file first');
      return;
    }
    try {
      const buf = await pendingOnnxFile.arrayBuffer();
      const stored = await ocrCoordinator.importCustomOnnx({
        name: pendingOnnxFile.name,
        onnxBytes: buf,
        charsetText: pendingDictText || undefined,
      });
      setPendingOnnxFile(null);
      setPendingDictText('');
      if (onnxFileRef.current) onnxFileRef.current.value = '';
      if (dictFileRef.current) dictFileRef.current.value = '';
      onToast(`Imported ${stored.name} offline`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid .onnx model file');
    }
  };

  const handleRunTest = async () => {
    if (testStrokes.filter((s) => s.tool === 'pen').length === 0) {
      onToast('Write a sample line on the pad first');
      return;
    }
    setTesting(true);
    try {
      const out = await recognizeStrokesOffline(testStrokes);
      setTestResult(out || '(No words detected)');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Handwriting OCR Engines"
    >
      <div className="slate-card flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--inv)] text-[var(--or)]">
              <Cpu className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-serif-display text-xl italic text-[var(--ink)]">
                Handwriting OCR Engines
              </h3>
              <p className="text-xs text-[var(--mute)]">
                All recognition runs 100% offline on your 3 GB tablet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close OCR settings"
            className="slate-btn flex h-10 w-10 items-center justify-center rounded-xl"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Busy Progress */}
          {ocrState.busyLabel && (
            <div className="slate-subcard space-y-2 p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink)]">
                <span>{ocrState.busyLabel}</span>
                <span className="tabular-nums">{ocrState.downloadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-black/10">
                <div
                  className="h-full bg-[var(--or)] transition-all"
                  style={{ width: `${Math.max(5, ocrState.downloadProgress)}%` }}
                />
              </div>
            </div>
          )}

          {/* Routing Priority Selector */}
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
              Recognition Priority
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PREF_OPTIONS.map((opt) => {
                const active = ocrState.preference === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => ocrCoordinator.setPreference(opt.id)}
                    className={`min-h-[42px] rounded-xl px-2.5 text-xs font-semibold transition ${
                      active ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tier 1: Android ML Kit Digital Ink */}
          <div className="slate-subcard space-y-2.5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[var(--or)]" />
                <span className="text-sm font-semibold text-[var(--ink)]">
                  Android ML Kit Digital Ink
                </span>
              </div>
              {ocrState.androidBridgeAvailable ? (
                ocrState.androidInkDownloaded ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ready Offline
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void ocrCoordinator.removeAndroidInk()}
                      className="slate-btn flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleInstallMlKit}
                    className="slate-btn-or flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download (~20 MB)
                  </button>
                )
              ) : (
                <span className="rounded-full border border-[var(--line)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--mute)]">
                  Android APK Only
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-[var(--mute)]">
              <span className="rounded-md border border-[var(--line)] px-2 py-0.5">
                Size: ~20 MB (en-US)
              </span>
              <span className="rounded-md border border-[var(--line)] px-2 py-0.5">
                Native RAM (Outside WebView)
              </span>
              <span className="rounded-md border border-[var(--line)] px-2 py-0.5">
                Cursive &amp; Multi-line Ink
              </span>
            </div>
          </div>

          {/* Tier 2: Pre-Trained Lightweight ONNX Models */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
              ONNX Neural Models (Browser &amp; Android WebView)
            </div>

            {ONNX_OCR_CATALOG.map((spec) => {
              const stored = ocrState.storedOnnxModels.find((m) => m.id === spec.id);
              const isActive = stored && ocrState.activeOnnxModelId === stored.id;
              return (
                <div
                  key={spec.id}
                  className="slate-subcard flex flex-wrap items-center justify-between gap-3 p-3.5"
                >
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[var(--ink)]">{spec.name}</div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--mute)]">
                      <span className="rounded-md border border-[var(--line)] px-2 py-0.5">
                        {spec.sizeLabel}
                      </span>
                      <span className="rounded-md border border-[var(--line)] px-2 py-0.5">
                        {spec.ramReq}
                      </span>
                      <span className="rounded-md border border-[var(--line)] px-2 py-0.5">
                        {spec.sourceRepo}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {stored ? (
                      <>
                        <button
                          type="button"
                          onClick={() => ocrCoordinator.selectOnnxModel(stored.id)}
                          className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                            isActive ? 'slate-btn-inv' : 'slate-btn'
                          }`}
                        >
                          {isActive ? 'Active' : 'Use'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void ocrCoordinator.removeOnnxModel(stored.id)}
                          aria-label={`Delete ${spec.name}`}
                          className="slate-btn flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[var(--danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleInstallOnnx(spec)}
                        className="slate-btn-or flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Stored Custom Imported ONNX Models */}
            {ocrState.storedOnnxModels
              .filter((m) => !ONNX_OCR_CATALOG.some((c) => c.id === m.id))
              .map((custom) => {
                const isActive = ocrState.activeOnnxModelId === custom.id;
                return (
                  <div
                    key={custom.id}
                    className="slate-subcard flex flex-wrap items-center justify-between gap-3 p-3.5"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ink)]">{custom.name}</div>
                      <div className="text-[11px] text-[var(--mute)]">
                        Custom ONNX · {(custom.sizeBytes / (1024 * 1024)).toFixed(1)} MB ·{' '}
                        {custom.charset.length} chars
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => ocrCoordinator.selectOnnxModel(custom.id)}
                        className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                          isActive ? 'slate-btn-inv' : 'slate-btn'
                        }`}
                      >
                        {isActive ? 'Active' : 'Use'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void ocrCoordinator.removeOnnxModel(custom.id)}
                        className="slate-btn flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

            {/* Import Custom .onnx + dict.txt */}
            <div className="slate-subcard space-y-2.5 p-3.5">
              <div className="text-xs font-semibold text-[var(--ink)]">
                Import Custom .onnx CTC Model (Exported from Colab / GitHub HTR)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={onnxFileRef}
                  type="file"
                  accept=".onnx"
                  onChange={(e) => setPendingOnnxFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <input
                  ref={dictFileRef}
                  type="file"
                  accept=".txt"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setPendingDictText(await f.text());
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => onnxFileRef.current?.click()}
                  className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                >
                  <FileUp className="h-3.5 w-3.5 text-[var(--or)]" />
                  {pendingOnnxFile ? pendingOnnxFile.name : 'Choose .onnx'}
                </button>
                <button
                  type="button"
                  onClick={() => dictFileRef.current?.click()}
                  className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                >
                  {pendingDictText ? 'Charset Loaded' : 'Optional dict.txt'}
                </button>
                <button
                  type="button"
                  disabled={!pendingOnnxFile || isBusy}
                  onClick={handleCustomImport}
                  className="slate-btn-or min-h-[38px] rounded-xl px-3.5 text-xs font-semibold disabled:opacity-45"
                >
                  Import Offline
                </button>
              </div>
            </div>
          </div>

          {/* Live Test Scratchpad */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--mute)]">
                Quick OCR Test Pad
              </span>
              <button
                type="button"
                disabled={testing}
                onClick={handleRunTest}
                className="slate-btn-or flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {testing ? 'Recognizing...' : 'Test Handwriting'}
              </button>
            </div>
            <StylusCanvas
              strokes={testStrokes}
              paper={testPaper}
              fingerDraw={fingerDraw}
              onToggleFingerDraw={onToggleFingerDraw}
              onChangeStrokes={setTestStrokes}
              onChangePaper={setTestPaper}
              onToast={onToast}
            />
            {testResult && (
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3.5 py-2.5 text-sm text-[var(--ink)]">
                <span className="text-xs font-semibold text-[var(--mute)]">Output: </span>
                <span className="font-medium">{testResult}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
