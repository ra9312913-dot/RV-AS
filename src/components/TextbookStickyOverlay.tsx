import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  GripHorizontal,
  Maximize2,
  Minimize2,
  PenTool,
  RotateCcw,
  StickyNote as StickyIcon,
  Trash2,
  Type as TypeIcon,
  Undo2,
  X,
} from 'lucide-react';
import type { InkTool, StickyNote, StickyNoteColor, Stroke, StrokePoint } from '../types';
import { uid } from '../db/studyDb';
import { getSafeDpr } from '../utils/deviceMemory';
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

export const STICKY_COLORS: Array<{
  id: StickyNoteColor;
  label: string;
  bodyBg: string;
  headerBg: string;
  border: string;
  swatch: string;
}> = [
  {
    id: 'amber',
    label: 'Warm Yellow',
    bodyBg: '#fef9c3',
    headerBg: '#fde047',
    border: '#eab308',
    swatch: '#facc15',
  },
  {
    id: 'mint',
    label: 'Soft Mint',
    bodyBg: '#dcfce7',
    headerBg: '#86efac',
    border: '#22c55e',
    swatch: '#4ade80',
  },
  {
    id: 'sky',
    label: 'Sky Blue',
    bodyBg: '#e0f2fe',
    headerBg: '#7dd3fc',
    border: '#0ea5e9',
    swatch: '#38bdf8',
  },
  {
    id: 'rose',
    label: 'Soft Rose',
    bodyBg: '#fce7f3',
    headerBg: '#f9a8d4',
    border: '#ec4899',
    swatch: '#f472b6',
  },
];

const STICKY_INK_COLORS = ['#1c1917', '#1d4ed8', '#b3402f'];

export function getStickyTheme(color: StickyNoteColor) {
  return STICKY_COLORS.find((c) => c.id === color) || STICKY_COLORS[0];
}

export function createStickyNote(
  x = 680,
  y = 140,
  color: StickyNoteColor = 'amber',
  text = ''
): StickyNote {
  return {
    id: uid(),
    x: Math.max(40, Math.min(820, Math.round(x))),
    y: Math.max(30, Math.min(880, Math.round(y))),
    text,
    strokes: [],
    color,
    collapsed: false,
    updatedAt: Date.now(),
  };
}

interface TextbookStickyOverlayProps {
  notes: StickyNote[];
  pageWidth: number;
  pageHeight: number;
  placementActive: boolean;
  defaultColor: StickyNoteColor;
  fingerDraw?: boolean;
  focusNoteId?: string | null;
  onChangeNotes: (next: StickyNote[]) => void;
  onNoteCreated?: (note: StickyNote) => void;
  onToast?: (msg: string) => void;
}

const NOTE_W = 248;
const PAD_H = 136;
const NOTE_H_EST = 186;
const TAB_SIZE = 30;
const NORM = 1000;

function drawStickyStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, w: number, h: number) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const sx = w / NORM;
  const sy = h / NORM;
  const avgScale = (sx + sy) / 2;

  if (stroke.tool === 'eraser') {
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

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const pScale = stroke.tool === 'pen' ? 0.55 + ((prev.p + curr.p) / 2) * 0.8 : 1;
    ctx.lineWidth = Math.max(1.2, stroke.width * avgScale * pScale);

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

interface StickyInkCanvasProps {
  strokes: Stroke[];
  width: number;
  height: number;
  interactive: boolean;
  tool: 'pen' | 'eraser';
  inkColor: string;
  fingerDraw: boolean;
  onChangeStrokes: (next: Stroke[]) => void;
  onTouchBlocked: () => void;
}

const StickyInkCanvas: React.FC<StickyInkCanvasProps> = ({
  strokes,
  width,
  height,
  interactive,
  tool,
  inkColor,
  fingerDraw,
  onChangeStrokes,
  onTouchBlocked,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const stylusGuardRef = useRef(createStylusGuardState());
  const [palmThreshold] = usePalmSensitivity();
  const strokesRef = useRef<Stroke[]>(strokes);
  strokesRef.current = strokes;

  const dpr = getSafeDpr(1.5);
  const backingW = Math.max(1, Math.round(width * dpr));
  const backingH = Math.max(1, Math.round(height * dpr));

  const renderStrokes = useCallback((live?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of strokesRef.current) {
      drawStickyStroke(ctx, s, canvas.width, canvas.height);
    }
    if (live) {
      drawStickyStroke(ctx, live, canvas.width, canvas.height);
    }
  }, []);

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  useEffect(() => {
    renderStrokes(null);
  }, [strokes, backingW, backingH, renderStrokes]);

  const toNormalizedPoint = (clientX: number, clientY: number, pressure: number): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(NORM, Math.max(0, ((clientX - rect.left) / Math.max(1, rect.width)) * NORM));
    const y = Math.min(NORM, Math.max(0, ((clientY - rect.top) / Math.max(1, rect.height)) * NORM));
    const p = pressure && pressure > 0 ? Math.min(1, Math.max(0.18, pressure)) : 0.5;
    return { x, y, p };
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
    renderStrokes(null);
  };

  const handlePointerHover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);
    if (!interactive) return;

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

    e.stopPropagation();

    const action = resolveCanvasPointerAction(
      e.nativeEvent,
      fingerDraw,
      stylusGuardRef.current,
      Date.now(),
      palmThreshold
    );
    if (action !== 'draw') {
      if (action === 'pan') onTouchBlocked();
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
    const pt = toNormalizedPoint(e.clientX, e.clientY, e.pressure);

    const stroke: Stroke = {
      id: uid(),
      tool: effectiveTool,
      color: inkColor,
      width: effectiveTool === 'eraser' ? 38 : 9,
      points: [pt],
    };

    activePointerIdRef.current = e.pointerId;
    activeStrokeRef.current = stroke;
    renderStrokes(stroke);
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
    e.stopPropagation();

    const coalesced = safeCoalescedEvents(e.nativeEvent as PointerEvent, palmThreshold);
    const pts = activeStrokeRef.current.points;
    for (const ce of coalesced) {
      const pt = toNormalizedPoint(ce.clientX, ce.clientY, ce.pressure);
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 2.2) {
        pts.push(pt);
      }
    }
    renderStrokes(activeStrokeRef.current);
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
    e.stopPropagation();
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
    <canvas
      ref={canvasRef}
      width={backingW}
      height={backingH}
      onPointerEnter={handlePointerHover}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={handleLostPointerCapture}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        width,
        height,
        touchAction: interactive ? 'none' : 'pan-x pan-y',
        pointerEvents: interactive ? 'auto' : 'none',
      }}
      className={`stylus-canvas absolute inset-0 block ${
        interactive ? (tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair') : ''
      }`}
    />
  );
};

export const TextbookStickyOverlay: React.FC<TextbookStickyOverlayProps> = ({
  notes,
  pageWidth,
  pageHeight,
  placementActive,
  defaultColor,
  fingerDraw = false,
  focusNoteId,
  onChangeNotes,
  onNoteCreated,
  onToast,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const [modeById, setModeById] = useState<Record<string, 'draw' | 'type'>>({});
  const [drawToolById, setDrawToolById] = useState<Record<string, 'pen' | 'eraser'>>({});
  const [inkColorById, setInkColorById] = useState<Record<string, string>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const palmHintCountRef = useRef(0);
  const dragStateRef = useRef<{
    id: string;
    startClientX: number;
    startClientY: number;
    origNormX: number;
    origNormY: number;
    moved: boolean;
  } | null>(null);

  const notesRef = useRef<StickyNote[]>(notes);
  notesRef.current = notes;

  useEffect(() => {
    if (!focusNoteId) return;
    const note = notesRef.current.find((n) => n.id === focusNoteId);
    if (!note) return;
    const isTypedOnly = Boolean(note.text.trim()) && (!note.strokes || note.strokes.length === 0);
    if (isTypedOnly || modeById[note.id] === 'type') {
      textareaRefs.current[note.id]?.focus();
    }
  }, [focusNoteId, modeById]);

  const getNoteMode = (note: StickyNote): 'draw' | 'type' => {
    const explicit = modeById[note.id];
    if (explicit) return explicit;
    if (note.text.trim() && (!note.strokes || note.strokes.length === 0)) {
      return 'type';
    }
    return 'draw';
  };

  const clampNorm = (normX: number, normY: number, collapsed?: boolean) => {
    const boxW = collapsed ? TAB_SIZE : Math.min(NOTE_W, Math.max(150, pageWidth - 16));
    const boxH = collapsed ? TAB_SIZE : NOTE_H_EST;
    const maxX = Math.max(20, NORM - (boxW / Math.max(200, pageWidth)) * NORM);
    const maxY = Math.max(20, NORM - (boxH / Math.max(200, pageHeight)) * NORM);
    return {
      x: Math.max(6, Math.min(maxX, normX)),
      y: Math.max(6, Math.min(maxY, normY)),
    };
  };

  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!placementActive) return;
    if (e.target !== e.currentTarget) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * NORM;
    const rawY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * NORM;
    const pos = clampNorm(rawX - 60, rawY - 25, false);
    const created = createStickyNote(pos.x, pos.y, defaultColor, '');
    setModeById((m) => ({ ...m, [created.id]: 'draw' }));
    onChangeNotes([...notesRef.current, created]);
    onNoteCreated?.(created);
  };

  const updateNote = (id: string, patch: Partial<StickyNote>) => {
    onChangeNotes(
      notesRef.current.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n
      )
    );
  };

  const removeNote = (id: string) => {
    onChangeNotes(notesRef.current.filter((n) => n.id !== id));
  };

  const cycleColor = (note: StickyNote) => {
    const idx = STICKY_COLORS.findIndex((c) => c.id === note.color);
    const nextColor = STICKY_COLORS[(idx + 1) % STICKY_COLORS.length].id;
    updateNote(note.id, { color: nextColor });
  };

  const handleTouchBlocked = () => {
    if (palmHintCountRef.current < 2) {
      palmHintCountRef.current += 1;
      onToast?.('Stylus-only mode: write with your stylus or tap "Finger: On" in the toolbar.');
    }
  };

  const startDrag = (e: React.PointerEvent<HTMLElement>, note: StickyNote) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    dragStateRef.current = {
      id: note.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origNormX: note.x,
      origNormY: note.y,
      moved: false,
    };
    setDraggingId(note.id);
  };

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const rect = containerRef.current?.getBoundingClientRect();
    const w = rect?.width || pageWidth || 600;
    const h = rect?.height || pageHeight || 800;
    const target = notesRef.current.find((n) => n.id === drag.id);
    const nextPos = clampNorm(
      drag.origNormX + (dx / Math.max(1, w)) * NORM,
      drag.origNormY + (dy / Math.max(1, h)) * NORM,
      target?.collapsed
    );
    updateNote(drag.id, nextPos);
  };

  const endDrag = (_e: React.PointerEvent<HTMLElement>, note: StickyNote, expandOnTap?: boolean) => {
    const drag = dragStateRef.current;
    if (!drag || drag.id !== note.id) return;
    const wasMoved = drag.moved;
    dragStateRef.current = null;
    setDraggingId(null);
    if (!wasMoved && expandOnTap) {
      updateNote(note.id, { collapsed: false });
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handleSurfacePointerDown}
      className={`absolute inset-0 z-20 ${
        placementActive ? 'pointer-events-auto cursor-copy' : 'pointer-events-none'
      }`}
    >
      {notes.map((note) => {
        const theme = getStickyTheme(note.color);
        const leftPx = (note.x / NORM) * pageWidth;
        const topPx = (note.y / NORM) * pageHeight;
        const noteW = Math.min(NOTE_W, Math.max(150, pageWidth - 16));
        const padH = pageWidth < 360 ? 116 : PAD_H;
        const clampedLeft = Math.max(
          4,
          Math.min(pageWidth - (note.collapsed ? TAB_SIZE + 4 : noteW + 4), leftPx)
        );
        const clampedTop = Math.max(
          4,
          Math.min(pageHeight - (note.collapsed ? TAB_SIZE + 4 : padH + 54), topPx)
        );
        const noteStrokes = note.strokes || [];
        const noteMode = getNoteMode(note);
        const drawTool = drawToolById[note.id] || 'pen';
        const inkColor = inkColorById[note.id] || STICKY_INK_COLORS[0];

        if (note.collapsed) {
          return (
            <button
              key={note.id}
              type="button"
              onPointerDown={(e) => startDrag(e, note)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, note, true)}
              onPointerCancel={(e) => endDrag(e, note, false)}
              style={{
                left: clampedLeft,
                top: clampedTop,
                backgroundColor: theme.headerBg,
                borderColor: theme.border,
              }}
              title={
                note.text
                  ? `Sticky: ${note.text}`
                  : noteStrokes.length > 0
                  ? 'Open handwritten sticky note'
                  : 'Open sticky note'
              }
              aria-label="Open sticky note"
              className="pointer-events-auto absolute flex h-[30px] items-center gap-1 rounded-md rounded-br-none border px-1.5 text-[11px] font-semibold text-[#1c1917] shadow-md transition-transform hover:scale-105"
            >
              <StickyIcon className="h-3.5 w-3.5 shrink-0" />
              {note.text.trim() ? (
                <span className="max-w-[78px] truncate">{note.text.trim()}</span>
              ) : noteStrokes.length > 0 ? (
                <span className="text-[10px]">Ink</span>
              ) : (
                <Maximize2 className="h-3 w-3 shrink-0" />
              )}
            </button>
          );
        }

        return (
          <div
            key={note.id}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: clampedLeft,
              top: clampedTop,
              width: noteW,
              backgroundColor: theme.bodyBg,
              borderColor: theme.border,
            }}
            className={`pointer-events-auto absolute flex flex-col overflow-hidden rounded-lg border text-left shadow-md ${
              draggingId === note.id ? 'opacity-90 shadow-xl' : ''
            }`}
          >
            {/* Compact Sticky Drag Handle & Stylus / Type Controls */}
            <div
              onPointerDown={(e) => startDrag(e, note)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, note)}
              onPointerCancel={(e) => endDrag(e, note)}
              style={{ backgroundColor: theme.headerBg }}
              className="flex h-7 cursor-grab items-center justify-between px-1.5 text-[#1c1917] active:cursor-grabbing"
              title="Drag to move sticky note"
            >
              <div className="flex items-center gap-1">
                <GripHorizontal className="h-3.5 w-3.5 opacity-60" />
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => cycleColor(note)}
                  aria-label="Change sticky note color"
                  title="Change sticky paper color"
                  className="h-3 w-3 rounded-full border border-black/30"
                  style={{ backgroundColor: theme.swatch }}
                />
              </div>

              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setModeById((m) => ({ ...m, [note.id]: 'draw' }));
                    setDrawToolById((t) => ({ ...t, [note.id]: 'pen' }));
                  }}
                  aria-label="Write with stylus"
                  title="Write with stylus"
                  className={`flex h-5 w-5 items-center justify-center rounded ${
                    noteMode === 'draw' && drawTool === 'pen'
                      ? 'bg-[#1c1917] text-white'
                      : 'hover:bg-black/10'
                  }`}
                >
                  <PenTool className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setModeById((m) => ({ ...m, [note.id]: 'draw' }));
                    setDrawToolById((t) => ({ ...t, [note.id]: 'eraser' }));
                  }}
                  aria-label="Erase sticky ink"
                  title="Erase sticky ink"
                  className={`flex h-5 w-5 items-center justify-center rounded ${
                    noteMode === 'draw' && drawTool === 'eraser'
                      ? 'bg-[#1c1917] text-white'
                      : 'hover:bg-black/10'
                  }`}
                >
                  <Eraser className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  disabled={noteStrokes.length === 0}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    if (noteStrokes.length === 0) return;
                    updateNote(note.id, { strokes: noteStrokes.slice(0, -1) });
                  }}
                  aria-label="Undo sticky ink stroke"
                  title="Undo last ink stroke"
                  className="flex h-5 w-5 items-center justify-center rounded hover:bg-black/10 disabled:opacity-35"
                >
                  <Undo2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setModeById((m) => ({ ...m, [note.id]: 'type' }));
                    window.setTimeout(() => textareaRefs.current[note.id]?.focus(), 10);
                  }}
                  aria-label="Type on sticky note"
                  title="Type with keyboard"
                  className={`flex h-5 w-5 items-center justify-center rounded ${
                    noteMode === 'type' ? 'bg-[#1c1917] text-white' : 'hover:bg-black/10'
                  }`}
                >
                  <TypeIcon className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => updateNote(note.id, { collapsed: true })}
                  aria-label="Minimize sticky note"
                  title="Fold into small corner pin"
                  className="flex h-5 w-5 items-center justify-center rounded hover:bg-black/10"
                >
                  <Minimize2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => removeNote(note.id)}
                  aria-label="Delete sticky note"
                  title="Remove sticky note"
                  className="flex h-5 w-5 items-center justify-center rounded hover:bg-black/10"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Dual-Layer Sticky Pad: Ruled Sticky Surface + Optional Text + Live Stylus Ink Canvas */}
            <div
              className="relative w-full overflow-hidden"
              style={{
                height: padH,
                backgroundImage:
                  'repeating-linear-gradient(to bottom, transparent, transparent 21px, rgba(28, 25, 23, 0.08) 21px, rgba(28, 25, 23, 0.08) 22px)',
              }}
            >
              <textarea
                ref={(el) => {
                  textareaRefs.current[note.id] = el;
                }}
                value={note.text}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => updateNote(note.id, { text: e.target.value })}
                readOnly={noteMode !== 'type'}
                placeholder={noteMode === 'type' ? 'Write or paste sticky note...' : ''}
                className={`h-full w-full resize-none bg-transparent px-2 py-1 text-[12px] leading-[22px] text-[#1c1917] placeholder:text-[#57534e] focus:outline-none ${
                  noteMode === 'type' ? 'pointer-events-auto' : 'pointer-events-none select-none'
                }`}
              />

              <StickyInkCanvas
                strokes={noteStrokes}
                width={noteW}
                height={padH}
                interactive={noteMode === 'draw'}
                tool={drawTool}
                inkColor={inkColor}
                fingerDraw={fingerDraw}
                onChangeStrokes={(next) => updateNote(note.id, { strokes: next })}
                onTouchBlocked={handleTouchBlocked}
              />

              {noteMode === 'draw' && noteStrokes.length === 0 && !note.text.trim() && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-3 text-center text-[11px] font-medium text-[#57534e]/75">
                  Write with stylus here · or tap Aa to type
                </div>
              )}
            </div>

            {/* Compact Ink Color & Clear Footer in Draw Mode */}
            {noteMode === 'draw' && (
              <div
                style={{ borderColor: `${theme.border}66` }}
                className="flex h-6 items-center justify-between border-t px-2 text-[10px] text-[#44403c]"
              >
                <div className="flex items-center gap-1.5">
                  {STICKY_INK_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setInkColorById((prev) => ({ ...prev, [note.id]: c }));
                        setDrawToolById((prev) => ({ ...prev, [note.id]: 'pen' }));
                      }}
                      aria-label={`Ink color ${c}`}
                      className={`h-3.5 w-3.5 rounded-full border ${
                        inkColor === c && drawTool === 'pen'
                          ? 'scale-115 border-[#1c1917] ring-1 ring-black/30'
                          : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                {noteStrokes.length > 0 ? (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => updateNote(note.id, { strokes: [] })}
                    className="flex items-center gap-0.5 rounded px-1 py-0.5 font-medium hover:bg-black/10"
                    title="Clear sticky ink"
                  >
                    <Trash2 className="h-2.5 w-2.5" />
                    Clear
                  </button>
                ) : (
                  <span className="flex items-center gap-1 opacity-75">
                    <RotateCcw className="h-2.5 w-2.5" />
                    Stylus ready
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export function drawStickyNotesToExportCanvas(
  ctx: CanvasRenderingContext2D,
  notes: StickyNote[],
  canvasWidth: number,
  canvasHeight: number
) {
  for (const note of notes) {
    const theme = getStickyTheme(note.color);
    const noteStrokes = note.strokes || [];
    const x = Math.max(8, Math.min(canvasWidth - 256, (note.x / NORM) * canvasWidth));
    const y = Math.max(8, Math.min(canvasHeight - 168, (note.y / NORM) * canvasHeight));

    ctx.save();
    if (note.collapsed) {
      const tw = 38;
      const th = 26;
      ctx.fillStyle = theme.headerBg;
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, tw, th);
      ctx.strokeRect(x, y, tw, th);
      ctx.fillStyle = '#1c1917';
      ctx.font = '600 10px sans-serif';
      ctx.fillText(noteStrokes.length > 0 && !note.text.trim() ? 'Ink' : 'Note', x + 6, y + 16);
      ctx.restore();
      continue;
    }

    const w = Math.min(NOTE_W, Math.max(150, canvasWidth - 16));
    const headerH = 22;
    ctx.font = '12px sans-serif';
    const rawLines = (note.text || '').split('\n');
    const wrapped: string[] = [];
    for (const raw of rawLines) {
      if (!raw) continue;
      const words = raw.split(' ');
      let cur = '';
      for (const word of words) {
        const test = cur ? `${cur} ${word}` : word;
        if (ctx.measureText(test).width > w - 16) {
          if (cur) wrapped.push(cur);
          cur = word;
        } else {
          cur = test;
        }
      }
      if (cur) wrapped.push(cur);
    }
    const padH = noteStrokes.length > 0 ? PAD_H : Math.max(82, 16 + wrapped.length * 18);
    const h = headerH + padH;

    ctx.shadowColor = 'rgba(0,0,0,0.18)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = theme.bodyBg;
    ctx.fillRect(x, y, w, h);

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(x, y, w, headerH);

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    if (wrapped.length > 0) {
      ctx.fillStyle = '#1c1917';
      ctx.font = '12px sans-serif';
      wrapped.forEach((line, idx) => {
        ctx.fillText(line, x + 8, y + headerH + 16 + idx * 18);
      });
    }

    if (noteStrokes.length > 0) {
      const inkLayer = document.createElement('canvas');
      inkLayer.width = Math.max(1, Math.round(w * 2));
      inkLayer.height = Math.max(1, Math.round(padH * 2));
      const inkCtx = inkLayer.getContext('2d');
      if (inkCtx) {
        for (const s of noteStrokes) {
          drawStickyStroke(inkCtx, s, inkLayer.width, inkLayer.height);
        }
        ctx.drawImage(inkLayer, x, y + headerH, w, padH);
      }
    }
    ctx.restore();
  }
}
