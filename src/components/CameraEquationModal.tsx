import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  recognizeMathFromFileOrDataUrl,
  recognizeMathFromImageData,
} from '../ocr/mathImageOcr';
import { recognizeImageDataWithOnnx } from '../ocr/onnxOcrEngine';

interface CameraEquationModalProps {
  onClose: () => void;
  onTranscribeAndSolve: (text: string, imageDataUrl?: string, autoSend?: boolean) => void;
  onToast: (msg: string) => void;
}

export const CameraEquationModal: React.FC<CameraEquationModalProps> = ({
  onClose,
  onTranscribeAndSolve,
  onToast,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'live' | 'unavailable'>('starting');
  const [cameraError, setCameraError] = useState<string>('');
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [transcribed, setTranscribed] = useState<string>('');
  const [confidence, setConfidence] = useState<number>(0);
  const [processing, setProcessing] = useState(false);

  const stopStream = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  };

  const startCamera = async () => {
    setCameraState('starting');
    setCameraError('');
    stopStream();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('unavailable');
      setCameraError('Live camera preview is unavailable here. You can still take or upload a photo below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices
        .getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: true, audio: false }));

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraState('live');
    } catch (err) {
      setCameraState('unavailable');
      setCameraError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera permission was declined. Enable camera access or upload an equation photo below.'
          : 'No live camera found. Use Take / Upload Photo below to snap an equation.'
      );
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      stopStream();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const captureFromVideo = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      onToast('Camera frame not ready yet');
      return;
    }
    setProcessing(true);

    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      // Crop to central 82% x 42% equation alignment box
      const sw = Math.round(vw * 0.82);
      const sh = Math.round(vh * 0.42);
      const sx = Math.round((vw - sw) / 2);
      const sy = Math.round((vh - sh) / 2);

      const scale = Math.min(1, 960 / Math.max(sw, sh));
      const dw = Math.max(64, Math.round(sw * scale));
      const dh = Math.max(32, Math.round(sh * scale));

      const canvas = document.createElement('canvas');
      canvas.width = dw;
      canvas.height = dh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
      const imgData = ctx.getImageData(0, 0, dw, dh);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      let ocr = recognizeMathFromImageData(imgData);
      if (!ocr.text || ocr.confidence < 0.72) {
        const onnx = await recognizeImageDataWithOnnx(imgData);
        if (onnx.ok && onnx.text && (!ocr.text || onnx.confidence > ocr.confidence)) {
          ocr = { text: onnx.text, confidence: onnx.confidence, componentCount: ocr.componentCount || 1 };
        }
      }

      setCapturedUrl(dataUrl);
      setTranscribed(ocr.text);
      setConfidence(ocr.confidence);
      stopStream();

      if (!ocr.text) {
        onToast('Could not detect clear math text — type or retake closer');
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setProcessing(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      let ocr = await recognizeMathFromFileOrDataUrl(file);
      if (!ocr.text || ocr.confidence < 0.72) {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image decode failed'));
          el.src = dataUrl;
        });
        const c = document.createElement('canvas');
        const scale = Math.min(1, 960 / Math.max(1, img.naturalWidth || img.width, img.naturalHeight || img.height));
        c.width = Math.max(32, Math.round((img.naturalWidth || img.width) * scale));
        c.height = Math.max(32, Math.round((img.naturalHeight || img.height) * scale));
        const cx = c.getContext('2d');
        if (cx) {
          cx.drawImage(img, 0, 0, c.width, c.height);
          const onnx = await recognizeImageDataWithOnnx(cx.getImageData(0, 0, c.width, c.height));
          if (onnx.ok && onnx.text && (!ocr.text || onnx.confidence > ocr.confidence)) {
            ocr = { text: onnx.text, confidence: onnx.confidence, componentCount: ocr.componentCount || 1 };
          }
        }
      }
      setCapturedUrl(dataUrl);
      setTranscribed(ocr.text);
      setConfidence(ocr.confidence);
      stopStream();

      if (!ocr.text) {
        onToast('Equation unclear in photo — adjust below or retake closer');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to process equation photo');
    } finally {
      setProcessing(false);
    }
  };

  const retake = () => {
    setCapturedUrl(null);
    setTranscribed('');
    setConfidence(0);
    startCamera();
  };

  const handleSubmit = (autoSend: boolean) => {
    const clean = transcribed.trim();
    if (!clean) {
      onToast('Enter or scan an equation first');
      return;
    }
    stopStream();
    onTranscribeAndSolve(clean, capturedUrl || undefined, autoSend);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Scan Math Equation with Camera"
    >
      <div className="slate-card flex w-full max-w-xl flex-col gap-4 overflow-hidden p-4 sm:p-5">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--inv)] text-[var(--or)]">
              <Camera className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--ink)]">
                Scan Math Equation
              </h3>
              <p className="text-xs text-[var(--mute)]">
                100% offline transcription straight into Novi AI
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Close camera scanner"
            className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Camera Live View OR Captured Review */}
        {!capturedUrl ? (
          <>
            <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-2xl border border-[var(--line)] bg-black">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${
                  cameraState === 'live' ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Framing Guide Box */}
              {cameraState === 'live' && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-[42%] w-[82%] rounded-xl border-2 border-[var(--or)] shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]">
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-0.5 text-[11px] font-medium whitespace-nowrap text-white">
                      Center equation inside frame
                    </span>
                  </div>
                </div>
              )}

              {cameraState === 'starting' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-white/80">
                  <Camera className="h-6 w-6 animate-pulse text-[var(--or)]" />
                  <span>Starting camera...</span>
                </div>
              )}

              {cameraState === 'unavailable' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Camera className="h-8 w-8 text-[var(--or)]" />
                  <p className="max-w-xs text-xs leading-relaxed text-white/85">
                    {cameraError}
                  </p>
                </div>
              )}
            </div>

            {/* Capture Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleFileUpload(e.target.files?.[0]);
                  e.currentTarget.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processing}
                className="slate-btn flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap"
              >
                <ImagePlus className="h-4 w-4 text-[var(--or)]" />
                {cameraState === 'unavailable' ? 'Take or Upload Photo' : 'Pick Photo'}
              </button>

              {cameraState === 'live' && (
                <button
                  type="button"
                  onClick={captureFromVideo}
                  disabled={processing}
                  className="slate-btn-or flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap sm:flex-none"
                >
                  <Camera className="h-4 w-4" />
                  {processing ? 'Transcribing...' : 'Capture & Transcribe'}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Captured Photo Preview + Editable Transcription */}
            <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-black/90 p-2">
              <img
                src={capturedUrl}
                alt="Captured math equation"
                className="mx-auto max-h-40 rounded-xl object-contain"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">
                  Transcribed Equation (editable)
                </span>
                {confidence > 0 && (
                  <span className="text-[var(--mute)]">
                    Match {Math.round(confidence * 100)}%
                  </span>
                )}
              </div>

              <input
                type="text"
                value={transcribed}
                onChange={(e) => setTranscribed(e.target.value)}
                placeholder="Type or verify equation (e.g. 2x + 5 = 11)"
                className="slate-input min-h-[46px] w-full bg-[var(--bg)] px-3.5 font-mono text-base font-medium text-[var(--ink)]"
                autoFocus
              />

              {/* Quick Math Symbol Assist for Comfortable Editing */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {['+', '-', '*', '/', '=', '^2', '(', ')', '√(', 'x'].map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setTranscribed((prev) => prev + sym)}
                    className="slate-btn min-h-[32px] rounded-lg px-2.5 font-mono text-xs font-semibold"
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={retake}
                className="slate-btn flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retake
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  className="slate-btn flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5 text-[var(--or)]" />
                  Fill in Chat
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  Transcribe &amp; Solve
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
