import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from '../pdf/pdfjs';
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

export type PdfOverlayTool = 'read' | InkTool | 'sticky';
export type PdfFitMode = 'fit-width' | 'fit-page' | 'custom';

interface AnnotatablePdfCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNum: number;
  scale: number;
  fitMode?: PdfFitMode;
  strokes: Stroke[];
  stickyNotes?: StickyNote[];
  fingerDraw: boolean;
  onToggleFingerDraw?: () => void;
  onChangeScale?: (nextScale: number) => void;
  onChangeFitMode?: (mode: PdfFitMode) => void;
  onEffectiveScaleChange?: (resolvedScale: number) => void;
  onChangeStrokes: (next: Stroke[]) => void;
  onChangeStickyNotes?: (next: StickyNote[]) => void;
  onToast: (msg: string) => void;
  hideToolbar?: boolean;
  viewportClassName?: string;
  externalTool?: PdfOverlayTool;
  externalColor?: string;
  externalWidth?: number;
  externalStickyColor?: StickyNoteColor;
  focusStickyId?: string | null;
  onInteract?: () => void;
}

const HIGHLIGHT_COLORS = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4'];
const PEN_COLORS = ['#1d2b3a', '#1d4ed8', '#b3402f', '#15803d', '#7e22ce'];

// Normalized coordinates 0..1000 so annotations stay locked to exact PDF content across zoom & resize
const NORM = 1000;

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

  // Complete final half-segment cleanly to exact endpoint
  const secondLast = pts[pts.length - 2];
  const last = pts[pts.length - 1];
  ctx.beginPath();
  ctx.moveTo(((secondLast.x + last.x) / 2) * sx, ((secondLast.y + last.y) / 2) * sy);
  ctx.lineTo(last.x * sx, last.y * sy);
  ctx.stroke();

  ctx.restore();
}

export const AnnotatablePdfCanvas: React.FC<AnnotatablePdfCanvasProps> = ({
  pdfDoc,
  pageNum,
  scale,
  fitMode = 'custom',
  strokes,
  stickyNotes = [],
  fingerDraw,
  onToggleFingerDraw,
  onChangeScale,
  onChangeFitMode,
  onEffectiveScaleChange,
  onChangeStrokes,
  onChangeStickyNotes,
  onToast,
  hideToolbar = false,
  viewportClassName,
  externalTool,
  externalColor,
  externalWidth,
  externalStickyColor,
  focusStickyId,
  onInteract,
}) => {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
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
  const [containerSize, setContainerSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [baseDims, setBaseDims] = useState<{ w: number; h: number } | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number; dpr: number }>({
    w: 600,
    h: 800,
    dpr: 1,
  });

  const tool = externalTool ?? localTool;
  const activeStickyColor = externalStickyColor ?? stickyColor;

  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const stylusGuardRef = useRef(createStylusGuardState());
  const fingerPanRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    scrolled: boolean;
  } | null>(null);
  const pinchRef = useRef<{ dist: number; scale: number } | null>(null);
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  useEffect(() => {
    setRedoStack([]);
  }, [pageNum]);

  // Measure the scrollable PDF viewport container so Fit Width / Fit Page adapt on tablet resize & rotation
  useLayoutEffect(() => {
    const el = viewerRef.current;
    if (!el) return;

    const measure = () => {
      const nextW = Math.floor(el.clientWidth);
      const nextH = Math.floor(el.clientHeight);
      if (nextW <= 0) return;
      setContainerSize((prev) =>
        Math.abs(prev.w - nextW) < 2 && Math.abs(prev.h - nextH) < 2
          ? prev
          : { w: nextW, h: nextH }
      );
    };

    measure();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, []);

  // Read unscaled PDF page dimensions (scale=1) so Fit Width & Fit Page scale accurately per page
  useEffect(() => {
    let cancelled = false;
    pdfDoc
      .getPage(pageNum)
      .then((page) => {
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        setBaseDims((prev) =>
          prev &&
          Math.abs(prev.w - base.width) < 0.5 &&
          Math.abs(prev.h - base.height) < 0.5
            ? prev
            : { w: base.width, h: base.height }
        );
      })
      .catch(() => {
        // Render effect handles and surfaces page errors
      });
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNum]);

  const resolvedScale = useMemo(() => {
    if (fitMode === 'custom') {
      return Math.min(3.5, Math.max(0.3, scale));
    }
    if (!baseDims || containerSize.w <= 0) {
      return scale;
    }
    // Reserve container padding + thin scrollbar allowance so Fit Width avoids horizontal overflow
    const availW = Math.max(180, containerSize.w - 24);
    const availH = Math.max(220, containerSize.h - 20);
    const fitW = availW / baseDims.w;
    const next = fitMode === 'fit-page' ? Math.min(fitW, availH / baseDims.h) : fitW;
    return Math.min(3.0, Math.max(0.3, +next.toFixed(3)));
  }, [fitMode, scale, baseDims, containerSize]);

  useEffect(() => {
    onEffectiveScaleChange?.(resolvedScale);
  }, [resolvedScale, onEffectiveScaleChange]);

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

  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);

  // Render PDF page onto base canvas at HiDPI resolution while matching exact CSS fitted dimensions
  useEffect(() => {
    if (fitMode !== 'custom' && (!baseDims || containerSize.w <= 0)) {
      return;
    }

    let cancelled = false;
    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // Ignore cancel errors
      }
      renderTaskRef.current = null;
    }

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;
        const cssViewport = page.getViewport({ scale: resolvedScale });
        const cssW = Math.max(1, Math.round(cssViewport.width));
        const cssH = Math.max(1, Math.round(cssViewport.height));
        const dpr = getSafeDpr(1.6);
        const renderViewport = page.getViewport({ scale: resolvedScale * dpr });

        const canvas = pdfCanvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.max(1, Math.round(renderViewport.width));
        canvas.height = Math.max(1, Math.round(renderViewport.height));
        setDims({ w: cssW, h: cssH, dpr });

        const task = page.render({ canvasContext: ctx, viewport: renderViewport });
        renderTaskRef.current = task;
        await task.promise;
        renderTaskRef.current = null;
        if (!cancelled) {
          renderInkOverlay(null);
        }
      } catch (err) {
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name?: string }).name === 'RenderingCancelledException'
        ) {
          return;
        }
        if (!cancelled) {
          onToast(
            'Could not render PDF page: ' +
              (err instanceof Error ? err.message : 'Render error')
          );
        }
      }
    })();
    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore cancel errors
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNum, resolvedScale, fitMode, baseDims, containerSize.w, renderInkOverlay, onToast]);

  useEffect(() => {
    renderInkOverlay(null);
  }, [strokes, dims, renderInkOverlay]);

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
      // Snap gently to horizontal highlight when nearly horizontal (< 8 deg)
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
        onToast('Stylus-only mode: tap "Finger: On" in the toolbar to highlight with your finger.');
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
        scale: resolvedScale,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current && onChangeScale) {
      e.preventDefault();
      const dist = getTouchDist(e.touches[0], e.touches[1]);
      const ratio = dist / Math.max(10, pinchRef.current.dist);
      const next = Math.min(3.5, Math.max(0.35, +(pinchRef.current.scale * ratio).toFixed(2)));
      onChangeFitMode?.('custom');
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
    const pdfCanvas = pdfCanvasRef.current;
    const inkCanvas = inkCanvasRef.current;
    if (!pdfCanvas || !inkCanvas) return;

    const merged = document.createElement('canvas');
    merged.width = pdfCanvas.width;
    merged.height = pdfCanvas.height;
    const ctx = merged.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, merged.width, merged.height);
    ctx.drawImage(pdfCanvas, 0, 0, merged.width, merged.height);
    ctx.drawImage(inkCanvas, 0, 0, merged.width, merged.height);
    if (stickyNotes.length > 0) {
      const exportScale = merged.width / Math.max(1, dims.w);
      ctx.save();
      ctx.scale(exportScale, exportScale);
      drawStickyNotesToExportCanvas(ctx, stickyNotes, dims.w, dims.h);
      ctx.restore();
    }

    await downloadFileOffline(
      `textbook-page-${pageNum}-annotated.png`,
      merged.toDataURL('image/png'),
      'image/png'
    );
    onToast(`Saved annotated page ${pageNum} as PNG`);
  };

  const activeColors = tool === 'highlighter' ? HIGHLIGHT_COLORS : PEN_COLORS;
  const currentColor = tool === 'highlighter' ? hiColor : penColor;

  return (
    <div className="space-y-2">
      {/* PDF Highlighter & Pen Toolbar (hidden when unified toolbar is active in Dual View) */}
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
              title="Scroll/pan PDF without drawing"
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
                  title="Drop a small sticky note onto this page now"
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
                  title="Draw straight horizontal or angled highlight/pen lines"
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
                title="Paste a small sticky note on this page"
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
                title="Toggle drawing with finger vs stylus-only palm rejection"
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
              aria-label="Undo PDF mark"
              className="slate-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              aria-label="Redo PDF mark"
              className="slate-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg disabled:opacity-40"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleExportAnnotatedPage}
              aria-label="Export annotated page as PNG"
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

      {/* Scrollable & Finger Pinch-Zoomable PDF + Synchronized Transparent Annotation Canvas + Sticky Notes */}
      <div
        ref={viewerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`flex overflow-auto rounded-xl border border-[var(--line)] bg-[var(--bg2)] p-2 ${
          viewportClassName || 'h-[calc(100vh-14.5rem)] min-h-[420px] max-h-[82vh]'
        }`}
      >
        <div
          className="relative m-auto shrink-0 shadow-md"
          style={{ width: dims.w, height: dims.h }}
        >
          <canvas
            ref={pdfCanvasRef}
            style={{ width: dims.w, height: dims.h }}
            className="block rounded bg-white"
          />
          <canvas
            ref={inkCanvasRef}
            width={Math.max(1, Math.round(dims.w * dims.dpr))}
            height={Math.max(1, Math.round(dims.h * dims.dpr))}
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
