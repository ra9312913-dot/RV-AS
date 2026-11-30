import React, { useEffect, useRef, useState } from 'react';
import { GripHorizontal, Maximize2, Minimize2, StickyNote as StickyIcon, X } from 'lucide-react';
import type { StickyNote, StickyNoteColor } from '../types';
import { uid } from '../db/studyDb';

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
  focusNoteId?: string | null;
  onChangeNotes: (next: StickyNote[]) => void;
  onNoteCreated?: (note: StickyNote) => void;
}

const NOTE_W = 196;
const NOTE_H_EST = 112;
const TAB_SIZE = 30;
const NORM = 1000;

export const TextbookStickyOverlay: React.FC<TextbookStickyOverlayProps> = ({
  notes,
  pageWidth,
  pageHeight,
  placementActive,
  defaultColor,
  focusNoteId,
  onChangeNotes,
  onNoteCreated,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const [freshId, setFreshId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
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
    const targetId = focusNoteId || freshId;
    if (!targetId) return;
    const el = textareaRefs.current[targetId];
    if (el) {
      el.focus();
      setFreshId(null);
    }
  }, [focusNoteId, freshId, notes.length]);

  const clampNorm = (normX: number, normY: number, collapsed?: boolean) => {
    const boxW = collapsed ? TAB_SIZE : Math.min(NOTE_W, Math.max(120, pageWidth - 16));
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
    setFreshId(created.id);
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

  const endDrag = (e: React.PointerEvent<HTMLElement>, note: StickyNote, expandOnTap?: boolean) => {
    const drag = dragStateRef.current;
    if (!drag || drag.id !== note.id) return;
    const wasMoved = drag.moved;
    dragStateRef.current = null;
    setDraggingId(null);
    if (!wasMoved && expandOnTap) {
      updateNote(note.id, { collapsed: false });
      setFreshId(note.id);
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
        const noteW = Math.min(NOTE_W, Math.max(132, pageWidth - 16));
        const clampedLeft = Math.max(4, Math.min(pageWidth - (note.collapsed ? TAB_SIZE + 4 : noteW + 4), leftPx));
        const clampedTop = Math.max(4, Math.min(pageHeight - (note.collapsed ? TAB_SIZE + 4 : 96), topPx));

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
              title={note.text ? `Sticky: ${note.text}` : 'Open sticky note'}
              aria-label="Open sticky note"
              className="pointer-events-auto absolute flex h-[30px] items-center gap-1 rounded-md rounded-br-none border px-1.5 text-[11px] font-semibold text-[#1c1917] shadow-md transition-transform hover:scale-105"
            >
              <StickyIcon className="h-3.5 w-3.5 shrink-0" />
              {note.text.trim() ? (
                <span className="max-w-[78px] truncate">{note.text.trim()}</span>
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
            {/* Compact Sticky Drag Handle & Controls */}
            <div
              onPointerDown={(e) => startDrag(e, note)}
              onPointerMove={moveDrag}
              onPointerUp={(e) => endDrag(e, note)}
              onPointerCancel={(e) => endDrag(e, note)}
              style={{ backgroundColor: theme.headerBg }}
              className="flex h-6 cursor-grab items-center justify-between px-1.5 text-[#1c1917] active:cursor-grabbing"
              title="Drag to move sticky note"
            >
              <div className="flex items-center gap-1">
                <GripHorizontal className="h-3.5 w-3.5 opacity-60" />
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => cycleColor(note)}
                  aria-label="Change sticky note color"
                  title="Change sticky color"
                  className="h-3 w-3 rounded-full border border-black/30"
                  style={{ backgroundColor: theme.swatch }}
                />
              </div>

              <div className="flex items-center gap-0.5">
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

            <textarea
              ref={(el) => {
                textareaRefs.current[note.id] = el;
              }}
              value={note.text}
              rows={3}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => updateNote(note.id, { text: e.target.value })}
              placeholder="Write or paste sticky note..."
              className="w-full resize-y bg-transparent px-2 py-1.5 text-[12px] leading-snug text-[#1c1917] placeholder:text-[#57534e] focus:outline-none"
            />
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
    const x = Math.max(8, Math.min(canvasWidth - 188, (note.x / NORM) * canvasWidth));
    const y = Math.max(8, Math.min(canvasHeight - 98, (note.y / NORM) * canvasHeight));

    ctx.save();
    if (note.collapsed) {
      const tw = 34;
      const th = 26;
      ctx.fillStyle = theme.headerBg;
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, tw, th);
      ctx.strokeRect(x, y, tw, th);
      ctx.fillStyle = '#1c1917';
      ctx.font = '600 10px sans-serif';
      ctx.fillText('Note', x + 5, y + 16);
      ctx.restore();
      continue;
    }

    const w = Math.min(196, Math.max(140, canvasWidth - 16));
    const headerH = 20;
    ctx.font = '12px sans-serif';
    const rawLines = (note.text || '').split('\n');
    const wrapped: string[] = [];
    for (const raw of rawLines) {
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
      wrapped.push(cur);
    }
    const h = Math.max(72, headerH + 14 + wrapped.length * 16);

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

    ctx.fillStyle = '#1c1917';
    ctx.font = '12px sans-serif';
    wrapped.forEach((line, idx) => {
      ctx.fillText(line, x + 8, y + headerH + 16 + idx * 16);
    });
    ctx.restore();
  }
}
