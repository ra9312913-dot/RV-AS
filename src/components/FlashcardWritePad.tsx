import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eraser, Hand, PenTool, ScanText, Undo2 } from 'lucide-react';
import type { InkTool, Stroke, StrokePoint } from '../types';
import { uid } from '../db/studyDb';
import { renderStroke } from '../utils/canvasRender';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import {
  createStylusGuardState,
  hasLockedDrawingPointer,
  initGlobalStylusMonitor,
  isContactOversized,
  isHardwareStylusEvent,
  isPointerLockedForDrawing,
  isStylusEraserEvent,
  lockPointerForDrawing,
  markHardwareStylusActivity,
  noteStylusHoverEvent,
  releaseLockedPointer,
  resolveCanvasPointerAction,
  safeCoalescedEvents,
  touchDrawActivity,
  usePalmSensitivity,
} from '../utils/stylusInput';
import { PalmSensitivitySlider } from './PalmSensitivitySlider';

interface FlashcardWritePadProps {
  label: string;
  strokes: Stroke[];
  textValue: string;
  fingerDraw: boolean;
  onToggleFingerDraw?: () => void;
  onChangeStrokes: (next: Stroke[]) => void;
  onRecognizedText: (text: string) => void;
  onTextChange: (text: string) => void;
  onToast?: (msg: string) => void;
  placeholder?: string;
}

const CARD_W = 960;
const CARD_H = 300;

function drawIndexCardLines(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#fffefb';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Classic index-card top red header rule + light blue writing rules
  ctx.strokeStyle = '#f2b8b5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 58);
  ctx.lineTo(CARD_W, 58);
  ctx.stroke();

  ctx.strokeStyle = '#dbe7f0';
  ctx.lineWidth = 1.4;
  for (const y of [130, 202, 274]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CARD_W, y);
    ctx.stroke();
  }
}

export const FlashcardWritePad: React.FC<FlashcardWritePadProps> = ({
  label,
  strokes,
  textValue,
  fingerDraw,
  onToggleFingerDraw,
  onChangeStrokes,
  onRecognizedText,
  onTextChange,
  onToast,
  placeholder = 'Recognized text appears here...',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkLayerRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;

  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const stylusGuardRef = useRef(createStylusGuardState());

  const [tool, setTool] = useState<InkTool>('pen');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [palmHinted, setPalmHinted] = useState(false);
  const [palmThreshold] = usePalmSensitivity();
  const lastOcrSigRef = useRef<string>('');

  const composite = useCallback((live?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!inkLayerRef.current) {
      const off = document.createElement('canvas');
      off.width = CARD_W;
      off.height = CARD_H;
      inkLayerRef.current = off;
    }
    const inkCanvas = inkLayerRef.current;
    const inkCtx = inkCanvas.getContext('2d');
    if (!inkCtx) return;

    inkCtx.clearRect(0, 0, CARD_W, CARD_H);
    const drawOne = (s: Stroke) => {
      if (s.tool === 'eraser') {
        inkCtx.save();
        inkCtx.globalCompositeOperation = 'destination-out';
        renderStroke(inkCtx, { ...s, color: '#000000' });
        inkCtx.restore();
      } else {
        renderStroke(inkCtx, s);
      }
    };

    for (const s of strokesRef.current) drawOne(s);
    if (live) drawOne(live);

    drawIndexCardLines(ctx);
    ctx.drawImage(inkCanvas, 0, 0);
  }, []);

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  useEffect(() => {
    composite(null);
  }, [strokes, composite]);

  // Auto-run offline OCR smoothly after writing or erasing pauses
  const inkSig = strokes.map((s) => `${s.tool}:${s.points.length}`).join('|');

  useEffect(() => {
    const penCount = strokes.filter((s) => s.tool === 'pen').length;
    if (penCount === 0) {
      lastOcrSigRef.current = inkSig;
      return;
    }
    if (lastOcrSigRef.current === inkSig) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setOcrBusy(true);
      try {
        const text = await recognizeStrokesOffline(strokes);
        if (cancelled) return;
        lastOcrSigRef.current = inkSig;
        onRecognizedText(text);
      } finally {
        if (!cancelled) setOcrBusy(false);
      }
    }, 420);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inkSig]);

  const handleConvertNow = async () => {
    const penCount = strokes.filter((s) => s.tool === 'pen').length;
    if (penCount === 0) {
      onToast?.('Write on the card first');
      return;
    }
    setOcrBusy(true);
    try {
      const text = await recognizeStrokesOffline(strokes);
      lastOcrSigRef.current = inkSig;
      onRecognizedText(text);
      if (text) {
        onToast?.('Converted handwriting to text');
      } else {
        onToast?.('Could not detect clear words — try writing larger on the lines');
      }
    } finally {
      setOcrBusy(false);
    }
  };

  const toCardPoint = (clientX: number, clientY: number, pressure: number): StrokePoint => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CARD_W,
      y: ((clientY - rect.top) / rect.height) * CARD_H,
      p: pressure && pressure > 0 ? Math.min(1, Math.max(0.2, pressure)) : 0.55,
    };
  };

  const cancelActiveStroke = (pointerId?: number) => {
    const matchesPointer =
      pointerId === undefined ||
      activePointerIdRef.current === pointerId ||
      isPointerLockedForDrawing(stylusGuardRef.current, pointerId);
    if (!matchesPointer) return;

    releaseLockedPointer(stylusGuardRef.current, pointerId);
    activePointerIdRef.current = null;
    activeStrokeRef.current = null;
    composite(null);
  };

  const handlePointerHover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);

    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelActiveStroke(e.pointerId);
      return;
    }

    if (
      hasLockedDrawingPointer(stylusGuardRef.current) &&
      !isPointerLockedForDrawing(stylusGuardRef.current, e.pointerId)
    ) {
      return;
    }

    const action = resolveCanvasPointerAction(
      e.nativeEvent,
      fingerDraw,
      stylusGuardRef.current,
      Date.now(),
      palmThreshold
    );
    if (action !== 'draw') {
      if (action === 'pan' && !palmHinted) {
        setPalmHinted(true);
        onToast?.('Stylus-only mode: tap "Finger: On" above to write with your finger');
      }
      return;
    }

    if (!lockPointerForDrawing(stylusGuardRef.current, e.nativeEvent)) {
      return;
    }

    e.preventDefault();
    const canvas = canvasRef.current;
    if (canvas?.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    const isBarrelEraser = isStylusEraserEvent(e.nativeEvent);
    const effectiveTool: InkTool = isBarrelEraser ? 'eraser' : tool;

    const stroke: Stroke = {
      id: uid(),
      tool: effectiveTool,
      color: effectiveTool === 'eraser' ? '#000000' : '#162331',
      width: effectiveTool === 'eraser' ? 24 : 4.5,
      points: [toCardPoint(e.clientX, e.clientY, e.pressure)],
    };
    activePointerIdRef.current = e.pointerId;
    activeStrokeRef.current = stroke;
    composite(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);

    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelActiveStroke(e.pointerId);
      return;
    }

    if (
      activePointerIdRef.current !== e.pointerId ||
      !isPointerLockedForDrawing(stylusGuardRef.current, e.pointerId) ||
      !activeStrokeRef.current
    ) {
      return;
    }
    touchDrawActivity(stylusGuardRef.current);
    if (isHardwareStylusEvent(e.nativeEvent)) {
      markHardwareStylusActivity(stylusGuardRef.current);
    }
    e.preventDefault();

    const coalesced = safeCoalescedEvents(e.nativeEvent as PointerEvent, palmThreshold);
    const pts = activeStrokeRef.current.points;
    for (const ce of coalesced) {
      const pt = toCardPoint(ce.clientX, ce.clientY, ce.pressure);
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.2) {
        pts.push(pt);
      }
    }
    composite(activeStrokeRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelActiveStroke(e.pointerId);
      return;
    }
    if (
      activePointerIdRef.current !== e.pointerId &&
      !isPointerLockedForDrawing(stylusGuardRef.current, e.pointerId)
    ) {
      return;
    }
    if (stylusGuardRef.current.activePointerKind === 'pen' || isHardwareStylusEvent(e.nativeEvent)) {
      markHardwareStylusActivity(stylusGuardRef.current);
    }
    releaseLockedPointer(stylusGuardRef.current, e.pointerId);
    if (!activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    activePointerIdRef.current = null;
    onChangeStrokes([...strokesRef.current, finished]);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    cancelActiveStroke(e.pointerId);
  };

  const handleLostPointerCapture = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelActiveStroke(e.pointerId);
      return;
    }
    handlePointerUp(e);
  };

  return (
    <div className="slate-subcard space-y-2.5 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-sm font-semibold text-[var(--ink)]">{label}</span>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setTool('pen')}
            className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              tool === 'pen' ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Write
          </button>
          <button
            type="button"
            onClick={() => setTool('eraser')}
            className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
              tool === 'eraser' ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            Erase
          </button>
          {onToggleFingerDraw && (
            <button
              type="button"
              onClick={onToggleFingerDraw}
              className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                fingerDraw ? 'slate-btn-or' : 'slate-btn-inv'
              }`}
            >
              <Hand className="h-3.5 w-3.5" />
              {fingerDraw ? 'Finger: On' : 'Stylus Only'}
            </button>
          )}
          <PalmSensitivitySlider compact />
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => onChangeStrokes(strokes.slice(0, -1))}
            aria-label={`Undo ${label}`}
            className="slate-btn flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={ocrBusy || strokes.filter((s) => s.tool === 'pen').length === 0}
            onClick={handleConvertNow}
            className="slate-btn-or flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-40"
          >
            <ScanText className="h-3.5 w-3.5" />
            {ocrBusy ? 'Reading...' : 'OCR to Text'}
          </button>
        </div>
      </div>

      {/* Ruled Index Card Writing Area */}
      <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-xs">
        <canvas
          ref={canvasRef}
          width={CARD_W}
          height={CARD_H}
          onPointerEnter={handlePointerHover}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handleLostPointerCapture}
          onContextMenu={(e) => e.preventDefault()}
          className="stylus-canvas block w-full cursor-crosshair bg-[#fffefb]"
          style={{
            aspectRatio: `${CARD_W} / ${CARD_H}`,
            touchAction: 'none',
          }}
        />
      </div>

      {/* Editable OCR Output Text */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={textValue}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder={ocrBusy ? 'Converting handwriting to text...' : placeholder}
          className="slate-input min-h-[42px] flex-1 bg-[var(--card)] px-3 text-base"
        />
      </div>
    </div>
  );
};
