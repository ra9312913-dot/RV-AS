import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Hand,
  Highlighter,
  PenTool,
  Redo2,
  StickyNote,
  Undo2,
  X,
} from 'lucide-react';
import type { InkTool, PaperStyle, Stroke, StrokePoint } from '../types';
import { dbGet, dbPut, uid } from '../db/studyDb';
import { drawPaperPattern, renderStroke } from '../utils/canvasRender';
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

export type ScratchSubjectId = 'mat' | 'phy' | 'che';

interface ScratchSubjectSheet {
  paper: PaperStyle;
  strokes: Stroke[];
  quickLine: string;
}

type ScratchStoreState = Record<ScratchSubjectId, ScratchSubjectSheet>;

interface ScratchPadModalProps {
  open: boolean;
  initialSubject?: ScratchSubjectId;
  fingerDraw: boolean;
  onToggleFingerDraw?: () => void;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

const PAD_W = 840;
const PAD_H = 480;
const KV_KEY = 'scratch_pad_v1';

const SUBJECT_META: Array<{
  id: ScratchSubjectId;
  label: string;
  icon: string;
  defaultPaper: PaperStyle;
  hints: string[];
}> = [
  {
    id: 'mat',
    label: 'Maths',
    icon: '📐',
    defaultPaper: 'grid',
    hints: ['π ≈ 3.1416', '√2 ≈ 1.414', 'x = (-b ± √(b²-4ac)) / 2a', 'a² - b² = (a-b)(a+b)'],
  },
  {
    id: 'phy',
    label: 'Physics',
    icon: '🔭',
    defaultPaper: 'ruled',
    hints: ['g = 9.8 m/s²', 'c = 3×10⁸ m/s', 'F = ma', 'v² = u² + 2as', 'V = IR'],
  },
  {
    id: 'che',
    label: 'Chemistry',
    icon: '🧪',
    defaultPaper: 'ruled',
    hints: ['Nₐ = 6.022×10²³', 'R = 8.314 J/mol·K', 'PV = nRT', 'n = m / M', 'pH = -log[H⁺]'],
  },
];

const PAD_COLORS = ['#1d2b3a', '#1d4ed8', '#b3402f', '#15803d'];
const PAD_HIGHLIGHT_COLORS = ['#fde047', '#86efac', '#93c5fd'];

const DEFAULT_STATE: ScratchStoreState = {
  mat: { paper: 'grid', strokes: [], quickLine: '' },
  phy: { paper: 'ruled', strokes: [], quickLine: '' },
  che: { paper: 'ruled', strokes: [], quickLine: '' },
};

export function normalizeScratchSubjectId(subjectId?: string): ScratchSubjectId {
  if (subjectId === 'phy') return 'phy';
  if (subjectId === 'che') return 'che';
  return 'mat';
}

export const ScratchPadModal: React.FC<ScratchPadModalProps> = ({
  open,
  initialSubject = 'mat',
  fingerDraw,
  onToggleFingerDraw,
  onClose,
  onToast,
}) => {
  const [activeSubj, setActiveSubj] = useState<ScratchSubjectId>(initialSubject);
  const [store, setStore] = useState<ScratchStoreState>(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);

  const [tool, setTool] = useState<InkTool>('pen');
  const [penColor, setPenColor] = useState<string>(PAD_COLORS[0]);
  const [hiColor, setHiColor] = useState<string>(PAD_HIGHLIGHT_COLORS[0]);
  const [width, setWidth] = useState<number>(3.2);
  const [redoBySubj, setRedoBySubj] = useState<Record<ScratchSubjectId, Stroke[]>>({
    mat: [],
    phy: [],
    che: [],
  });
  const [palmHintShown, setPalmHintShown] = useState(false);
  const [palmThreshold] = usePalmSensitivity();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const stylusGuardRef = useRef(createStylusGuardState());
  const storeRef = useRef<ScratchStoreState>(store);
  storeRef.current = store;

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  useEffect(() => {
    if (open) {
      setActiveSubj(initialSubject);
    }
  }, [open, initialSubject]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const rec = await dbGet<{ key: string; value: Partial<ScratchStoreState> }>('kv', KV_KEY);
        if (!mounted) return;
        if (rec?.value) {
          setStore({
            mat: rec.value.mat || DEFAULT_STATE.mat,
            phy: rec.value.phy || DEFAULT_STATE.phy,
            che: rec.value.che || DEFAULT_STATE.che,
          });
        }
      } catch {
        // Use defaults
      } finally {
        if (mounted) setLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persistStore = useCallback(async (next: ScratchStoreState) => {
    storeRef.current = next;
    setStore(next);
    try {
      await dbPut('kv', { key: KV_KEY, value: next });
    } catch {
      // Ignore storage fallback errors
    }
  }, []);

  const currentSheet = store[activeSubj];
  const currentMeta = SUBJECT_META.find((m) => m.id === activeSubj) || SUBJECT_META[0];

  const composite = useCallback(
    (liveStroke?: Stroke | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (!inkCanvasRef.current) {
        const off = document.createElement('canvas');
        off.width = PAD_W;
        off.height = PAD_H;
        inkCanvasRef.current = off;
      }
      const inkCanvas = inkCanvasRef.current;
      const inkCtx = inkCanvas.getContext('2d');
      if (!inkCtx) return;

      inkCtx.clearRect(0, 0, PAD_W, PAD_H);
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

      for (const s of storeRef.current[activeSubj].strokes) drawOne(s);
      if (liveStroke) drawOne(liveStroke);

      drawPaperPattern(ctx, PAD_W, PAD_H, storeRef.current[activeSubj].paper);
      ctx.drawImage(inkCanvas, 0, 0);
    },
    [activeSubj]
  );

  useEffect(() => {
    if (open && loaded) {
      composite(null);
    }
  }, [open, loaded, activeSubj, currentSheet.strokes, currentSheet.paper, composite]);

  if (!open) return null;

  const toPadPoint = (clientX: number, clientY: number, pressure: number): StrokePoint => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * PAD_W,
      y: ((clientY - rect.top) / rect.height) * PAD_H,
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
      if (action === 'pan' && !palmHintShown) {
        setPalmHintShown(true);
        onToast?.('Stylus-only mode: tap "Finger: On" to scribble with your finger');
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
    const color = effectiveTool === 'highlighter' ? hiColor : penColor;

    const stroke: Stroke = {
      id: uid(),
      tool: effectiveTool,
      color: effectiveTool === 'eraser' ? '#000000' : color,
      width:
        effectiveTool === 'highlighter'
          ? Math.max(18, width * 4.5)
          : effectiveTool === 'eraser'
          ? 24
          : width,
      points: [toPadPoint(e.clientX, e.clientY, e.pressure)],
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
      const pt = toPadPoint(ce.clientX, ce.clientY, ce.pressure);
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

    setRedoBySubj((r) => ({ ...r, [activeSubj]: [] }));
    const next: ScratchStoreState = {
      ...storeRef.current,
      [activeSubj]: {
        ...storeRef.current[activeSubj],
        strokes: [...storeRef.current[activeSubj].strokes, finished],
      },
    };
    void persistStore(next);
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

  const handleUndo = () => {
    const list = currentSheet.strokes;
    if (list.length === 0) return;
    const last = list[list.length - 1];
    setRedoBySubj((r) => ({ ...r, [activeSubj]: [...r[activeSubj], last] }));
    void persistStore({
      ...store,
      [activeSubj]: { ...currentSheet, strokes: list.slice(0, -1) },
    });
  };

  const handleRedo = () => {
    const rList = redoBySubj[activeSubj];
    if (rList.length === 0) return;
    const nextStroke = rList[rList.length - 1];
    setRedoBySubj((r) => ({ ...r, [activeSubj]: rList.slice(0, -1) }));
    void persistStore({
      ...store,
      [activeSubj]: { ...currentSheet, strokes: [...currentSheet.strokes, nextStroke] },
    });
  };

  const activePalette = tool === 'highlighter' ? PAD_HIGHLIGHT_COLORS : PAD_COLORS;
  const currentColor = tool === 'highlighter' ? hiColor : penColor;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Rough Work Scratch Pad"
    >
      <div className="slate-card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border border-[var(--line)] bg-[var(--card)] shadow-2xl">
        {/* Header: Subject Tabs + Close Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card2)] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 pr-1">
              <StickyNote className="h-4 w-4 text-[var(--or)]" />
              <span className="font-serif-display text-lg italic text-[var(--ink)]">
                Scratch Pad
              </span>
            </div>

            <div className="flex items-center gap-1">
              {SUBJECT_META.map((subj) => {
                const count = store[subj.id].strokes.length;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setActiveSubj(subj.id)}
                    className={`flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                      activeSubj === subj.id ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    <span>{subj.icon}</span>
                    <span>{subj.label}</span>
                    {count > 0 && (
                      <span className="opacity-75 tabular-nums">({count})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="slate-btn-inv flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>

        {/* Compact Stylus & Paper Toolbar (No bulk page-clear button!) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[var(--line)] bg-[var(--card)] px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setTool('pen')}
              className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium ${
                tool === 'pen' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              Pen
            </button>
            <button
              type="button"
              onClick={() => setTool('highlighter')}
              className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium ${
                tool === 'highlighter' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              <Highlighter className="h-3.5 w-3.5" />
              Mark
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium ${
                tool === 'eraser' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              Eraser
            </button>

            {tool !== 'eraser' && (
              <div className="ml-1 flex items-center gap-1">
                {activePalette.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => (tool === 'highlighter' ? setHiColor(c) : setPenColor(c))}
                    className={`h-6 w-6 rounded-full border-2 ${
                      currentColor === c ? 'scale-110 border-[var(--ink)]' : 'border-white shadow-xs'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            )}

            <div className="ml-1 flex items-center gap-1">
              {[
                { label: 'Fine', val: 2.2 },
                { label: 'Med', val: 3.2 },
                { label: 'Bold', val: 5.5 },
              ].map((sz) => (
                <button
                  key={sz.label}
                  type="button"
                  onClick={() => setWidth(sz.val)}
                  className={`min-h-[34px] rounded-lg px-2 text-xs font-medium ${
                    width === sz.val ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {onToggleFingerDraw && (
              <button
                type="button"
                onClick={onToggleFingerDraw}
                className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap ${
                  fingerDraw ? 'slate-btn-or' : 'slate-btn-inv'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                {fingerDraw ? 'Finger: On' : 'Stylus Only'}
              </button>
            )}
            <PalmSensitivitySlider compact />
            <select
              aria-label="Scratch pad paper"
              value={currentSheet.paper}
              onChange={(e) =>
                void persistStore({
                  ...store,
                  [activeSubj]: { ...currentSheet, paper: e.target.value as PaperStyle },
                })
              }
              className="slate-input min-h-[36px] px-2 text-xs font-medium"
            >
              <option value="grid">Grid</option>
              <option value="ruled">Ruled</option>
              <option value="dot">Dots</option>
              <option value="blank">Blank</option>
            </select>
            <button
              type="button"
              disabled={currentSheet.strokes.length === 0}
              onClick={handleUndo}
              aria-label="Undo scratch stroke"
              className="slate-btn flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={redoBySubj[activeSubj].length === 0}
              onClick={handleRedo}
              aria-label="Redo scratch stroke"
              className="slate-btn flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Rough Canvas + Quick Formula Reference */}
        <div className="space-y-2.5 overflow-y-auto p-3">
          <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white shadow-xs">
            <canvas
              ref={canvasRef}
              width={PAD_W}
              height={PAD_H}
              onPointerEnter={handlePointerHover}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onLostPointerCapture={handleLostPointerCapture}
              onContextMenu={(e) => e.preventDefault()}
              className="stylus-canvas block w-full cursor-crosshair bg-white"
              style={{
                aspectRatio: `${PAD_W} / ${PAD_H}`,
                touchAction: 'none',
              }}
            />
          </div>

          {/* Quick Reference Constants & 1-Line Rough Note */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--mute)]">
            <span className="font-semibold text-[var(--ink)]">{currentMeta.label} quick refs:</span>
            {currentMeta.hints.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() =>
                  void persistStore({
                    ...store,
                    [activeSubj]: {
                      ...currentSheet,
                      quickLine: currentSheet.quickLine
                        ? `${currentSheet.quickLine}  |  ${h}`
                        : h,
                    },
                  })
                }
                className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2 py-1 font-mono text-[11px] text-[var(--ink)] hover:border-[var(--or)]"
                title="Tap to copy into rough note below"
              >
                {h}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={currentSheet.quickLine}
            onChange={(e) =>
              void persistStore({
                ...store,
                [activeSubj]: { ...currentSheet, quickLine: e.target.value },
              })
            }
            placeholder={`Optional typed rough note for ${currentMeta.label}...`}
            className="slate-input min-h-[40px] w-full px-3 font-mono text-xs"
          />
        </div>
      </div>
    </div>
  );
};
