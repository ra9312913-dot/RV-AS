import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Hand,
  Highlighter,
  Minus,
  MousePointer,
  PenTool,
  Plus,
  Redo2,
  StickyNote as StickyIcon,
  Undo2,
} from 'lucide-react';
import type { InkTool, StickyNote, StickyNoteColor, Stroke, StrokePoint } from '../types';
import { uid } from '../db/studyDb';
import { downloadFileOffline } from '../utils/nativeBridge';
import type { PdfOverlayTool } from './AnnotatablePdfCanvas';
import {
  createStickyNote,
  drawStickyNotesToExportCanvas,
  STICKY_COLORS,
  TextbookStickyOverlay,
} from './TextbookStickyOverlay';
import { getSafeDpr } from '../utils/deviceMemory';
import {
  createStylusGuardState,
  hasLockedDrawingPointer,
  initGlobalStylusMonitor,
  isContactOversized,
  isHardwareStylusEvent,
  isPenHoldPalmWindowActive,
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

interface AnnotatableTextCanvasProps {
  title: string;
  textContent: string;
  scale: number;
  strokes: Stroke[];
  stickyNotes?: StickyNote[];
  fingerDraw: boolean;
  onToggleFingerDraw?: () => void;
  onChangeScale?: (nextScale: number) => void;
  onChangeStrokes: (next: Stroke[]) => void;
  onChangeStickyNotes?: (next: StickyNote[]) => void;
  onToast: (msg: string) => void;
  hideToolbar?: boolean;
  externalTool?: PdfOverlayTool;
  externalColor?: string;
  externalWidth?: number;
  externalStickyColor?: StickyNoteColor;
  focusStickyId?: string | null;
  onInteract?: () => void;
}

const HIGHLIGHT_COLORS = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4'];
const PEN_COLORS = ['#1d2b3a', '#1d4ed8', '#b3402f', '#15803d', '#7e22ce'];
const NORM = 1000;
const BASE_W = 760;
const PAD_X = 48;
const PAD_Y = 52;

interface WrappedLine {
  text: string;
  isHeading: boolean;
  isSubBullet: boolean;
  gapAfter: number;
}

function wrapTextLines(content: string): WrappedLine[] {
  const measureCanvas = document.createElement('canvas');
  const ctx = measureCanvas.getContext('2d');
  const maxTextW = BASE_W - PAD_X * 2;
  const paragraphs = (content || '').replace(/\r\n/g, '\n').split('\n');
  const out: WrappedLine[] = [];

  for (const raw of paragraphs) {
    const trimmed = raw.trimEnd();
    if (!trimmed) {
      out.push({ text: '', isHeading: false, isSubBullet: false, gapAfter: 12 });
      continue;
    }

    const isHeading =
      /^(\d+\.\s+\S|#{1,3}\s+\S)/.test(trimmed) ||
      (trimmed.length < 48 && trimmed.endsWith(':'));
    const isSubBullet = /^\s*[-•*]\s+/.test(trimmed);
    const clean = trimmed.replace(/^#{1,3}\s+/, '');

    if (!ctx) {
      out.push({ text: clean, isHeading, isSubBullet, gapAfter: isHeading ? 10 : 6 });
      continue;
    }

    ctx.font = isHeading
      ? '700 18px "Plus Jakarta Sans", Arial, sans-serif'
      : '400 15px "Plus Jakarta Sans", Arial, sans-serif';

    const indent = isSubBullet ? 16 : 0;
    const words = clean.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxTextW - indent && current) {
        out.push({ text: current, isHeading, isSubBullet, gapAfter: 6 });
        current = isSubBullet ? `  ${word}` : word;
      } else {
        current = candidate;
      }
    }
    if (current) {
      out.push({
        text: current,
        isHeading,
        isSubBullet,
        gapAfter: isHeading ? 10 : 6,
      });
    }
  }

  return out;
}

function drawNormalizedStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  w: number,
  h: number
) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = stroke.geometric ? 'miter' : 'round';

  const sx = w / NORM;
  const sy = h / NORM;
  const avgScale = (sx + sy) / 2;

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = stroke.color;
  } else if (stroke.tool === 'eraser') {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000000';
  } else {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = stroke.color;
  }

  if (pts.length === 1) {
    const p = pts[0];
    const r = Math.max(1, (stroke.width * avgScale) / 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(p.x * sx, p.y * sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stroke.geometric || pts.length === 2) {
    ctx.lineWidth = Math.max(1.5, stroke.width * avgScale);
    ctx.beginPath();
    ctx.moveTo(pts[0].x * sx, pts[0].y * sy);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x * sx, pts[i].y * sy);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const pScale = stroke.tool === 'pen' ? 0.5 + ((prev.p + curr.p) / 2) * 0.85 : 1;
    ctx.lineWidth = Math.max(1.5, stroke.width * avgScale * pScale);

    ctx.beginPath();
    if (i === 1) {
      ctx.moveTo(prev.x * sx, prev.y * sy);
      ctx.lineTo(((prev.x + curr.x) / 2) * sx, ((prev.y + curr.y) / 2) * sy);
    } else {
      const prev2 = pts[i - 2];
      ctx.moveTo(((prev2.x + prev.x) / 2) * sx, ((prev2.y + prev.y) / 2) * sy);
      ctx.quadraticCurveTo(
        prev.x * sx,
        prev.y * sy,
        ((prev.x + curr.x) / 2) * sx,
        ((prev.y + curr.y) / 2) * sy
      );
    }
    ctx.stroke();
  }

  const secondLast = pts[pts.length - 2];
  const last = pts[pts.length - 1];
  ctx.beginPath();
  ctx.moveTo(((secondLast.x + last.x) / 2) * sx, ((secondLast.y + last.y) / 2) * sy);
  ctx.lineTo(last.x * sx, last.y * sy);
  ctx.stroke();

  ctx.restore();
}

export const AnnotatableTextCanvas: React.FC<AnnotatableTextCanvasProps> = ({
  title,
  textContent,
  scale,
  strokes,
  stickyNotes = [],
  fingerDraw,
  onToggleFingerDraw,
  onChangeScale,
  onChangeStrokes,
  onChangeStickyNotes,
  onToast,
  hideToolbar = false,
  externalTool,
  externalColor,
  externalWidth,
  externalStickyColor,
  focusStickyId,
  onInteract,
}) => {
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [localTool, setLocalTool] = useState<PdfOverlayTool>('highlighter');
  const [hiColor, setHiColor] = useState<string>(HIGHLIGHT_COLORS[0]);
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[2]);
  const [stickyColor, setStickyColor] = useState<StickyNoteColor>('amber');
  const [quickFocusStickyId, setQuickFocusStickyId] = useState<string | null>(null);
  const [localWidth, setLocalWidth] = useState<number>(3.5);
  const [straightMode, setStraightMode] = useState<boolean>(false);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const [palmHintCount, setPalmHintCount] = useState(0);
  const [palmThreshold] = usePalmSensitivity();

  const tool = externalTool ?? localTool;
  const activeStickyColor = externalStickyColor ?? stickyColor;

  const viewerRef = useRef<HTMLDivElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pinchRef = useRef<{ dist: number; scale: number } | null>(null);
  const fingerPanRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    scrolled: boolean;
  } | null>(null);
  const stylusGuardRef = useRef(createStylusGuardState());
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  const wrappedLines = useMemo(() => wrapTextLines(textContent), [textContent]);

  const logicalH = useMemo(() => {
    let y = PAD_Y + 42; // Title block height
    for (const line of wrappedLines) {
      y += (line.isHeading ? 24 : 20) + line.gapAfter;
    }
    return Math.max(880, y + PAD_Y);
  }, [wrappedLines]);

  const dims = {
    w: Math.round(BASE_W * scale),
    h: Math.round(logicalH * scale),
  };

  const renderInkOverlay = useCallback((live?: Stroke | null) => {
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of strokesRef.current) {
      drawNormalizedStroke(ctx, s, canvas.width, canvas.height);
    }
    if (live) {
      drawNormalizedStroke(ctx, live, canvas.width, canvas.height);
    }
  }, []);

  // Draw crisp paper text sheet
  useEffect(() => {
    const canvas = baseCanvasRef.current;
    if (!canvas) return;
    const dpr = getSafeDpr(1.5);
    canvas.width = Math.round(dims.w * dpr);
    canvas.height = Math.round(dims.h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(scale * dpr, scale * dpr);

    // Textbook page background
    ctx.fillStyle = '#fcfcfa';
    ctx.fillRect(0, 0, BASE_W, logicalH);

    // Subtle margin guide line
    ctx.strokeStyle = 'rgba(255, 107, 26, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X - 14, 24);
    ctx.lineTo(PAD_X - 14, logicalH - 24);
    ctx.stroke();

    // Header title
    ctx.fillStyle = '#0c0c0c';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText(title, PAD_X, PAD_Y);
    ctx.strokeStyle = 'rgba(12, 12, 12, 0.12)';
    ctx.beginPath();
    ctx.moveTo(PAD_X, PAD_Y + 12);
    ctx.lineTo(BASE_W - PAD_X, PAD_Y + 12);
    ctx.stroke();

    let y = PAD_Y + 42;
    for (const line of wrappedLines) {
      if (line.text) {
        ctx.fillStyle = line.isHeading ? '#0c0c0c' : '#1f2937';
        ctx.font = line.isHeading
          ? '700 17px "Plus Jakarta Sans", Arial, sans-serif'
          : '400 15px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillText(line.text, PAD_X + (line.isSubBullet ? 12 : 0), y);
      }
      y += (line.isHeading ? 24 : 20) + line.gapAfter;
    }

    ctx.restore();
    renderInkOverlay(null);
  }, [title, wrappedLines, logicalH, scale, dims.w, dims.h, renderInkOverlay]);

  useEffect(() => {
    renderInkOverlay(null);
  }, [strokes, dims.w, dims.h, renderInkOverlay]);

  const toNormalizedPoint = (clientX: number, clientY: number, pressure: number): StrokePoint => {
    const canvas = inkCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(NORM, Math.max(0, ((clientX - rect.left) / rect.width) * NORM));
    const y = Math.min(NORM, Math.max(0, ((clientY - rect.top) / rect.height) * NORM));
    const p = pressure && pressure > 0 ? Math.min(1, Math.max(0.15, pressure)) : 0.5;
    return { x, y, p };
  };

  const cancelActiveStroke = useCallback(
    (pointerId?: number) => {
      if (
        pointerId !== undefined &&
        fingerPanRef.current &&
        fingerPanRef.current.pointerId === pointerId
      ) {
        fingerPanRef.current = null;
      }
      const matchesPointer =
        pointerId === undefined ||
        activePointerIdRef.current === pointerId ||
        isPointerLockedForDrawing(stylusGuardRef.current, pointerId);
      if (!matchesPointer) return;

      releaseLockedPointer(stylusGuardRef.current, pointerId);
      activePointerIdRef.current = null;
      activeStrokeRef.current = null;
      renderInkOverlay(null);
    },
    [renderInkOverlay]
  );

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

    const isPenSignal = isHardwareStylusEvent(e.nativeEvent);
    if (pinchRef.current && !isPenSignal) return;
    if (isPenSignal) pinchRef.current = null;
    if (tool === 'read' || tool === 'sticky') return;

    const action = resolveCanvasPointerAction(
      e.nativeEvent,
      fingerDraw,
      stylusGuardRef.current,
      Date.now(),
      palmThreshold
    );
    if (action === 'ignore') return;

    if (action === 'pan') {
      fingerPanRef.current = {
        pointerId: e.pointerId,
        lastX: e.clientX,
        lastY: e.clientY,
        moved: false,
        scrolled: false,
      };
      return;
    }

    if (!lockPointerForDrawing(stylusGuardRef.current, e.nativeEvent)) {
      return;
    }
    fingerPanRef.current = null;

    e.preventDefault();
    const canvas = inkCanvasRef.current;
    if (canvas?.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    const isBarrelEraser = isStylusEraserEvent(e.nativeEvent);
    const effectiveTool: InkTool = isBarrelEraser ? 'eraser' : (tool as InkTool);
    onInteract?.();

    const baseWidth = externalWidth ?? localWidth;
    const resolvedColor =
      externalColor ?? (effectiveTool === 'highlighter' ? hiColor : penColor);
    const resolvedWidth =
      effectiveTool === 'highlighter'
        ? Math.max(20, baseWidth * 5)
        : effectiveTool === 'eraser'
        ? Math.max(24, baseWidth * 6)
        : baseWidth;

    const pt = toNormalizedPoint(e.clientX, e.clientY, e.pressure);
    const isStraight = !hideToolbar && straightMode && effectiveTool !== 'eraser';
    const stroke: Stroke = {
      id: uid(),
      tool: effectiveTool,
      color: resolvedColor,
      width: resolvedWidth,
      points: [pt],
      geometric: isStraight ? true : undefined,
    };

    activePointerIdRef.current = e.pointerId;
    activeStrokeRef.current = stroke;
    renderInkOverlay(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);

    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelActiveStroke(e.pointerId);
      return;
    }

    const pan = fingerPanRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      if (isPenHoldPalmWindowActive(stylusGuardRef.current)) {
        fingerPanRef.current = null;
        return;
      }
      const dx = e.clientX - pan.lastX;
      const dy = e.clientY - pan.lastY;
      pan.lastX = e.clientX;
      pan.lastY = e.clientY;
      if (Math.abs(dx) + Math.abs(dy) >= 2) pan.moved = true;
      if (viewerRef.current) {
        const bx = viewerRef.current.scrollLeft;
        const by = viewerRef.current.scrollTop;
        viewerRef.current.scrollLeft -= dx;
        viewerRef.current.scrollTop -= dy;
        if (
          Math.abs(viewerRef.current.scrollLeft - bx) >= 1 ||
          Math.abs(viewerRef.current.scrollTop - by) >= 1
        ) {
          pan.scrolled = true;
        }
      }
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

    const stroke = activeStrokeRef.current;
    if (stroke.geometric) {
      const start = stroke.points[0];
      const rawEnd = toNormalizedPoint(e.clientX, e.clientY, 0.58);
      const dx = rawEnd.x - start.x;
      const dy = rawEnd.y - start.y;
      const end =
        Math.abs(dy) < Math.abs(dx) * 0.14
          ? { x: rawEnd.x, y: start.y, p: 0.58 }
          : rawEnd;
      if (stroke.points.length === 1) stroke.points.push(end);
      else stroke.points[1] = end;
      renderInkOverlay(stroke);
      return;
    }

    const coalesced = safeCoalescedEvents(e.nativeEvent as PointerEvent, palmThreshold);
    const pts = stroke.points;
    for (const ce of coalesced) {
      const pt = toNormalizedPoint(ce.clientX, ce.clientY, ce.pressure);
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
        pts.push(pt);
      }
    }
    renderInkOverlay(stroke);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelActiveStroke(e.pointerId);
      return;
    }

    if (fingerPanRef.current && fingerPanRef.current.pointerId === e.pointerId) {
      const wasMoved = fingerPanRef.current.moved;
      const didScroll = fingerPanRef.current.scrolled;
      fingerPanRef.current = null;
      if ((!wasMoved || !didScroll) && !stylusGuardRef.current.seenHardwarePen && palmHintCount < 3) {
        setPalmHintCount((c) => c + 1);
        onToast('Stylus-only mode: tap "Finger: On" to draw/highlight with your finger.');
      }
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
    setRedoStack([]);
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

  const getTouchDist = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      hasLockedDrawingPointer(stylusGuardRef.current) ||
      activeStrokeRef.current ||
      isPenHoldPalmWindowActive(stylusGuardRef.current)
    ) {
      return;
    }
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i] as React.Touch & { radiusX?: number; radiusY?: number };
      if ((t.radiusX || 0) * 2 > palmThreshold || (t.radiusY || 0) * 2 > palmThreshold) {
        return;
      }
    }
    if (e.touches.length < 2) {
      pinchRef.current = null;
      return;
    }
    if (e.touches.length === 2 && onChangeScale) {
      fingerPanRef.current = null;
      pinchRef.current = {
        dist: getTouchDist(e.touches[0], e.touches[1]),
        scale: scale,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current && onChangeScale) {
      e.preventDefault();
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const ratio = dist / Math.max(10, pinchRef.current.dist);
      const next = Math.min(3, Math.max(0.55, +(pinchRef.current.scale * ratio).toFixed(2)));
      onChangeScale(next);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current = null;
    }
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    const last = strokes[strokes.length - 1];
    setRedoStack((r) => [...r, last]);
    onChangeStrokes(strokes.slice(0, -1));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    onChangeStrokes([...strokes, next]);
  };

  const handleQuickAddSticky = () => {
    if (!onChangeStickyNotes) return;
    const count = stickyNotes.length;
    const note = createStickyNote(
      660 - (count % 3) * 65,
      110 + (count % 4) * 85,
      activeStickyColor,
      ''
    );
    setQuickFocusStickyId(note.id);
    onChangeStickyNotes([...stickyNotes, note]);
    onToast('Pasted sticky note — write with your stylus or tap Aa to type');
  };

  const handleExportAnnotatedPage = async () => {
    const baseCanvas = baseCanvasRef.current;
    const inkCanvas = inkCanvasRef.current;
    if (!baseCanvas || !inkCanvas) return;

    const merged = document.createElement('canvas');
    merged.width = dims.w;
    merged.height = dims.h;
    const ctx = merged.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#fcfcfa';
    ctx.fillRect(0, 0, merged.width, merged.height);
    ctx.drawImage(baseCanvas, 0, 0, merged.width, merged.height);
    ctx.drawImage(inkCanvas, 0, 0, merged.width, merged.height);
    if (stickyNotes.length > 0) {
      drawStickyNotesToExportCanvas(ctx, stickyNotes, merged.width, merged.height);
    }

    const safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await downloadFileOffline(`${safeTitle}-annotated.png`, merged.toDataURL('image/png'), 'image/png');
    onToast('Saved annotated textbook sheet as PNG');
  };

  const activeColors = tool === 'highlighter' ? HIGHLIGHT_COLORS : PEN_COLORS;
  const currentColor = tool === 'highlighter' ? hiColor : penColor;

  return (
    <div className="space-y-2">
      {!hideToolbar && (
        <div className="slate-subcard flex flex-wrap items-center justify-between gap-2 p-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocalTool('highlighter')}
              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tool === 'highlighter' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              <Highlighter className="h-3.5 w-3.5" />
              Highlight
            </button>
            <button
              type="button"
              onClick={() => setLocalTool('pen')}
              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tool === 'pen' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              Pen
            </button>
            <button
              type="button"
              onClick={() => setLocalTool('eraser')}
              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tool === 'eraser' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              Eraser
            </button>
            <button
              type="button"
              onClick={() => setLocalTool('read')}
              className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                tool === 'read' ? 'slate-btn-or' : 'slate-btn'
              }`}
              title="Scroll page without drawing"
            >
              <MousePointer className="h-3.5 w-3.5" />
              Scroll
            </button>
            {onChangeStickyNotes && (
              <button
                type="button"
                onClick={() => setLocalTool('sticky')}
                className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  tool === 'sticky' ? 'slate-btn-or' : 'slate-btn'
                }`}
                title="Tap anywhere on the page to paste a small sticky note"
              >
                <StickyIcon className="h-3.5 w-3.5" />
                Sticky
              </button>
            )}

            {tool === 'sticky' && onChangeStickyNotes && (
              <>
                <div className="mx-0.5 h-6 w-px bg-[var(--line)]" />
                <div className="flex items-center gap-1">
                  {STICKY_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`Sticky ${c.label}`}
                      onClick={() => setStickyColor(c.id)}
                      className={`h-7 w-7 rounded-full border-2 ${
                        stickyColor === c.id ? 'scale-110 border-[var(--ink)]' : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: c.swatch }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleQuickAddSticky}
                  className="slate-btn-inv flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Paste Note
                </button>
              </>
            )}

            {(tool === 'highlighter' || tool === 'pen') && (
              <>
                <div className="mx-0.5 h-6 w-px bg-[var(--line)]" />
                <div className="flex items-center gap-1">
                  {activeColors.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Color ${c}`}
                      onClick={() => (tool === 'highlighter' ? setHiColor(c) : setPenColor(c))}
                      className={`h-7 w-7 rounded-full border-2 ${
                        currentColor === c ? 'scale-110 border-[var(--ink)]' : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setStraightMode((v) => !v)}
                  className={`flex min-h-[38px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                    straightMode ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                >
                  <Minus className="h-3.5 w-3.5" />
                  Straight
                </button>
              </>
            )}

            {(tool === 'highlighter' || tool === 'pen' || tool === 'eraser') && (
              <div className="flex items-center gap-1">
                {[
                  { label: 'Thin', val: 2.5 },
                  { label: 'Med', val: 3.5 },
                  { label: 'Bold', val: 6.5 },
                ].map((sz) => (
                  <button
                    key={sz.label}
                    type="button"
                    onClick={() => setLocalWidth(sz.val)}
                    className={`min-h-[38px] rounded-lg px-2 text-xs font-medium ${
                      localWidth === sz.val ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onChangeStickyNotes && tool !== 'sticky' && (
              <button
                type="button"
                onClick={handleQuickAddSticky}
                className="slate-btn flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0"
              >
                <StickyIcon className="h-3.5 w-3.5 text-[var(--or)]" />
                + Sticky
              </button>
            )}
            {onToggleFingerDraw && (
              <button
                type="button"
                onClick={onToggleFingerDraw}
                className={`flex min-h-[40px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap shrink-0 ${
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
              onClick={handleUndo}
              aria-label="Undo mark"
              className="slate-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              aria-label="Redo mark"
              className="slate-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg disabled:opacity-40"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleExportAnnotatedPage}
              aria-label="Export annotated sheet as PNG"
              title="Download page with highlights, ink & sticky notes as PNG"
              className="slate-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {!hideToolbar && tool === 'sticky' && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3 py-1.5 text-xs text-[var(--mute)]">
          Tap anywhere on the page to paste a sticky note — write directly with your stylus, or drag its top strip to reposition.
        </div>
      )}

      <div
        ref={viewerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className="max-h-[68vh] overflow-auto rounded-xl border border-[var(--line)] bg-[var(--bg2)] p-2.5 text-center"
      >
        <div
          className="relative mx-auto inline-block shadow-md"
          style={{ width: dims.w, height: dims.h }}
        >
          <canvas
            ref={baseCanvasRef}
            style={{ width: dims.w, height: dims.h }}
            className="block rounded bg-[#fcfcfa]"
          />
          <canvas
            ref={inkCanvasRef}
            width={dims.w}
            height={dims.h}
            onPointerEnter={handlePointerHover}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handleLostPointerCapture}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              touchAction: tool === 'read' || tool === 'sticky' ? 'pan-x pan-y' : 'none',
              pointerEvents: tool === 'read' || tool === 'sticky' ? 'none' : 'auto',
            }}
            className="stylus-canvas absolute inset-0 h-full w-full cursor-crosshair rounded"
          />
          {onChangeStickyNotes && (
            <TextbookStickyOverlay
              notes={stickyNotes}
              pageWidth={dims.w}
              pageHeight={dims.h}
              placementActive={tool === 'sticky'}
              defaultColor={activeStickyColor}
              fingerDraw={fingerDraw}
              focusNoteId={focusStickyId || quickFocusStickyId}
              onChangeNotes={onChangeStickyNotes}
              onToast={onToast}
            />
          )}
        </div>
      </div>
    </div>
  );
};
