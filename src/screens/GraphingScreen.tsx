import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Home,
  Keyboard,
  Pause,
  PenTool,
  Play,
  Plus,
  Shapes,
  Sparkles,
  StickyNote,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { InkTool, Stroke, StrokePoint } from '../types';
import { dbGet, dbPut, uid } from '../db/studyDb';
import { downloadFileOffline } from '../utils/nativeBridge';
import { drawPaperPattern, renderStroke } from '../utils/canvasRender';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import { getSafeDpr } from '../utils/deviceMemory';
import {
  analyzeGraphExpression,
  evalAst,
  normalizeHandwrittenEquation,
  parseGraphInput,
} from '../utils/mathGraphParser';
import { ScratchPadModal } from '../components/ScratchPadModal';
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
import { PalmSensitivitySlider } from '../components/PalmSensitivitySlider';

interface GraphingScreenProps {
  fingerDraw: boolean;
  onToggleFingerDraw: () => void;
  onToast: (msg: string) => void;
}

interface GraphExpression {
  id: string;
  latex: string;
  color: string;
  visible: boolean;
}

interface SliderState {
  value: number;
  min: number;
  max: number;
  step: number;
  playing?: boolean;
}

interface GeometryObject {
  id: string;
  kind: 'segment' | 'circle' | 'triangle';
  label: string;
  color: string;
  points: Array<{ x: number; y: number }>;
  radius?: number;
}

interface SavedGraphState {
  expressions: GraphExpression[];
  sliders: Record<string, SliderState>;
  geometry: GeometryObject[];
}

interface PoiDot {
  x: number;
  y: number;
  kind: 'root' | 'yintercept' | 'extremum' | 'intersection' | 'point';
  color: string;
  label?: string;
}

const KV_KEY = 'graph_studio_v1';

const DESMOS_COLORS = [
  '#c74440', // Desmos red
  '#2d70b3', // Desmos blue
  '#388c46', // Desmos green
  '#6042a6', // Desmos purple
  '#fa7e19', // Desmos orange
  '#0f766e', // Teal
];

const DEFAULT_EXPRESSIONS: GraphExpression[] = [
  { id: 'ex1', latex: 'y = x^2 - 4', color: DESMOS_COLORS[0], visible: true },
  { id: 'ex2', latex: 'y = 2x + 1', color: DESMOS_COLORS[1], visible: true },
  { id: 'ex3', latex: 'x^2 + y^2 = 16', color: DESMOS_COLORS[2], visible: false },
];

const PRESETS: Array<{
  name: string;
  items: string[];
  sliders?: Record<string, SliderState>;
  geometry?: GeometryObject[];
}> = [
  {
    name: 'Parabola & Line',
    items: ['y = a*x^2 + b', 'y = m*x + 1'],
    sliders: {
      a: { value: 1, min: -5, max: 5, step: 0.1 },
      b: { value: -3, min: -8, max: 8, step: 0.2 },
      m: { value: 1.5, min: -5, max: 5, step: 0.1 },
    },
  },
  {
    name: 'Circle & Tangent',
    items: ['x^2 + y^2 = r^2', 'y = (25 - 3x)/4', '(3, 4)'],
    sliders: {
      r: { value: 5, min: 1, max: 10, step: 0.2 },
    },
  },
  {
    name: 'Sine & Cosine Wave',
    items: ['y = a*sin(b*x)', 'y = a*cos(b*x)'],
    sliders: {
      a: { value: 2, min: -5, max: 5, step: 0.1 },
      b: { value: 1, min: 0.2, max: 5, step: 0.1 },
    },
  },
  {
    name: 'Conics: Ellipse & Hyperbola',
    items: ['x^2/16 + y^2/9 = 1', 'x^2/4 - y^2/4 = 1'],
  },
  {
    name: 'Inequality Region',
    items: ['y <= 4 - x^2', 'y > x - 1'],
  },
  {
    name: 'Polar Rose Curve',
    items: ['r = 4*cos(k*theta)', 'x^2 + y^2 = 16'],
    sliders: {
      k: { value: 3, min: 1, max: 8, step: 1 },
    },
  },
  {
    name: 'Right Triangle Geometry',
    items: ['y = 0.75*x', '(0, 0)', '(4, 0)', '(4, 3)'],
    geometry: [
      {
        id: 'tri_demo',
        kind: 'triangle',
        label: 'Right △ (3-4-5)',
        color: '#2d70b3',
        points: [
          { x: 0, y: 0 },
          { x: 4, y: 0 },
          { x: 4, y: 3 },
        ],
      },
    ],
  },
];

const KEYPAD_BUTTONS: Array<{ label: string; insert: string }> = [
  { label: 'x', insert: 'x' },
  { label: 'y', insert: 'y' },
  { label: 'θ', insert: 'theta' },
  { label: 'a', insert: 'a' },
  { label: 'b', insert: 'b' },
  { label: '²', insert: '^2' },
  { label: '^', insert: '^' },
  { label: '√', insert: 'sqrt(' },
  { label: 'π', insert: 'pi' },
  { label: 'sin', insert: 'sin(' },
  { label: 'cos', insert: 'cos(' },
  { label: 'tan', insert: 'tan(' },
  { label: 'abs', insert: 'abs(' },
  { label: 'ln', insert: 'ln(' },
  { label: 'log', insert: 'log(' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: '=', insert: ' = ' },
  { label: '≤', insert: ' <= ' },
  { label: '≥', insert: ' >= ' },
  { label: '+', insert: ' + ' },
  { label: '−', insert: ' - ' },
  { label: '×', insert: '*' },
  { label: '÷', insert: '/' },
];

function niceStep(rawStep: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, rawStep))));
  const norm = rawStep / pow;
  if (norm < 1.5) return pow;
  if (norm < 3.5) return 2 * pow;
  if (norm < 7.5) return 5 * pow;
  return 10 * pow;
}

function fmtNum(v: number): string {
  if (!Number.isFinite(v)) return 'undef';
  const rounded = Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1000) / 1000;
  return String(rounded);
}

function brentOrBisectRoot(
  fn: (x: number) => number,
  a: number,
  b: number,
  iters = 22
): number | null {
  let fa = fn(a);
  let fb = fn(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) return null;
  if (Math.abs(fa) < 1e-9) return a;
  if (Math.abs(fb) < 1e-9) return b;
  if (fa * fb > 0) return null;

  let lo = a;
  let hi = b;
  let flo = fa;
  for (let i = 0; i < iters; i++) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (!Number.isFinite(fm)) return null;
    if (Math.abs(fm) < 1e-9) return mid;
    if (flo * fm <= 0) {
      hi = mid;
    } else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

export const GraphingScreen: React.FC<GraphingScreenProps> = ({
  fingerDraw,
  onToggleFingerDraw,
  onToast,
}) => {
  const [palmThreshold] = usePalmSensitivity();
  const [expressions, setExpressions] = useState<GraphExpression[]>(DEFAULT_EXPRESSIONS);
  const [sliders, setSliders] = useState<Record<string, SliderState>>({
    a: { value: 1, min: -5, max: 5, step: 0.1 },
    b: { value: 0, min: -8, max: 8, step: 0.2 },
    m: { value: 1, min: -5, max: 5, step: 0.1 },
    r: { value: 4, min: 0.5, max: 10, step: 0.2 },
  });
  const [geometry, setGeometry] = useState<GeometryObject[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [activeId, setActiveId] = useState<string>('ex1');
  const [leftTab, setLeftTab] = useState<'equations' | 'geometry'>('equations');
  const [showPresets, setShowPresets] = useState(false);
  const [showKeypad, setShowKeypad] = useState(true);
  const [scratchOpen, setScratchOpen] = useState(false);

  // Handwritten Equation Pad modal state
  const [writeEqOpen, setWriteEqOpen] = useState(false);
  const [eqStrokes, setEqStrokes] = useState<Stroke[]>([]);
  const [eqTool, setEqTool] = useState<InkTool>('pen');
  const [writtenLatex, setWrittenLatex] = useState('');
  const [eqRecognizing, setEqRecognizing] = useState(false);
  const eqCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const eqInkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const eqActiveStrokeRef = useRef<Stroke | null>(null);
  const eqPointerIdRef = useRef<number | null>(null);
  const eqStylusGuardRef = useRef(createStylusGuardState());
  const eqStrokesRef = useRef<Stroke[]>([]);
  eqStrokesRef.current = eqStrokes;

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  // Geometry builder inputs
  const [geoKind, setGeoKind] = useState<'segment' | 'circle' | 'triangle'>('triangle');
  const [geoX1, setGeoX1] = useState('0');
  const [geoY1, setGeoY1] = useState('0');
  const [geoX2, setGeoX2] = useState('4');
  const [geoY2, setGeoY2] = useState('0');
  const [geoX3, setGeoX3] = useState('2');
  const [geoY3, setGeoY3] = useState('3.46');
  const [geoRadius, setGeoRadius] = useState('3');

  // Graph Viewport state: center math coordinates + pixels per math unit
  const [view, setView] = useState<{ cx: number; cy: number; pxPerUnit: number }>({
    cx: 0,
    cy: 0,
    pxPerUnit: 42,
  });
  const [canvasSize, setCanvasSize] = useState<{ w: number; h: number }>({ w: 720, h: 520 });
  const [traceInfo, setTraceInfo] = useState<{
    x: number;
    y: number;
    label?: string;
    color: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const panRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    origCx: number;
    origCy: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{ dist: number; origPpu: number } | null>(null);

  // Load persisted equations & sliders
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const rec = await dbGet<{ key: string; value: SavedGraphState }>('kv', KV_KEY);
        if (!mounted) return;
        if (rec?.value?.expressions?.length) {
          setExpressions(rec.value.expressions);
          setActiveId(rec.value.expressions[0].id);
        }
        if (rec?.value?.sliders) setSliders(rec.value.sliders);
        if (rec?.value?.geometry) setGeometry(rec.value.geometry);
      } catch {
        // Ignore
      } finally {
        if (mounted) setLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes smoothly
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      void dbPut('kv', {
        key: KV_KEY,
        value: { expressions, sliders, geometry } satisfies SavedGraphState,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [expressions, sliders, geometry, loaded]);

  // Parse & analyze syntax/variable consistency for all expressions
  const parsedList = useMemo(
    () =>
      expressions.map((ex) => ({
        ex,
        parsed: parseGraphInput(ex.latex),
        diag: analyzeGraphExpression(ex.latex),
      })),
    [expressions]
  );

  const fixableCount = useMemo(
    () => parsedList.filter((item) => item.diag.fixedExpression !== null).length,
    [parsedList]
  );

  const writtenDiag = useMemo(
    () => analyzeGraphExpression(writtenLatex),
    [writtenLatex]
  );

  // Collect all active parameter names from current expressions
  const activeParamNames = useMemo(() => {
    const set = new Set<string>();
    for (const { parsed } of parsedList) {
      for (const p of parsed.params) set.add(p);
    }
    return Array.from(set).sort();
  }, [parsedList]);

  // Ensure every detected parameter has a slider entry
  useEffect(() => {
    setSliders((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const p of activeParamNames) {
        if (!next[p]) {
          next[p] = { value: 1, min: -10, max: 10, step: 0.1, playing: false };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeParamNames]);

  // Animate any playing sliders smoothly
  const hasPlayingSlider = activeParamNames.some((p) => sliders[p]?.playing);
  useEffect(() => {
    if (!hasPlayingSlider) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      setSliders((prev) => {
        const next = { ...prev };
        for (const key of activeParamNames) {
          const sl = next[key];
          if (!sl?.playing) continue;
          const span = Math.max(0.1, sl.max - sl.min);
          let val = sl.value + dt * (span / 6);
          if (val > sl.max) val = sl.min + (val - sl.max);
          next[key] = { ...sl, value: Math.round(val * 100) / 100 };
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasPlayingSlider, activeParamNames]);

  // Observe graph container resize for crisp HiDPI rendering
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 60 && rect.height > 60) {
        setCanvasSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Build evaluation environment from slider values
  const paramEnv = useMemo(() => {
    const env: Record<string, number> = {};
    for (const [k, s] of Object.entries(sliders)) {
      env[k] = s.value;
    }
    return env;
  }, [sliders]);

  // Compute Points of Interest (roots, y-intercepts, intersections, plotted points)
  const poiDots = useMemo<PoiDot[]>(() => {
    const dots: PoiDot[] = [];
    const halfW = canvasSize.w / (2 * view.pxPerUnit);
    const xMin = view.cx - halfW;
    const xMax = view.cx + halfW;
    const explicitCurves: Array<{ ex: GraphExpression; evalY: (x: number) => number }> = [];

    for (const { ex, parsed } of parsedList) {
      if (!ex.visible) continue;
      if (parsed.type === 'point') {
        const px = evalAst(parsed.xExpr, paramEnv);
        const py = evalAst(parsed.yExpr, paramEnv);
        if (Number.isFinite(px) && Number.isFinite(py)) {
          dots.push({
            x: px,
            y: py,
            kind: 'point',
            color: ex.color,
            label: `(${fmtNum(px)}, ${fmtNum(py)})`,
          });
        }
      } else if (parsed.type === 'explicit_y') {
        const evalY = (x: number) => evalAst(parsed.expr, { ...paramEnv, x });
        explicitCurves.push({ ex, evalY });

        // y-intercept
        if (xMin <= 0 && xMax >= 0) {
          const y0 = evalY(0);
          if (Number.isFinite(y0)) {
            dots.push({ x: 0, y: y0, kind: 'yintercept', color: ex.color });
          }
        }

        // Scan for roots & local extrema
        const steps = 110;
        const dx = (xMax - xMin) / steps;
        let prevX = xMin;
        let prevY = evalY(prevX);
        let prevDy = Number.NaN;
        for (let i = 1; i <= steps; i++) {
          const curX = xMin + i * dx;
          const curY = evalY(curX);
          if (Number.isFinite(prevY) && Number.isFinite(curY)) {
            if (prevY * curY <= 0 && Math.abs(curY - prevY) < (xMax - xMin) * 2) {
              const r = brentOrBisectRoot(evalY, prevX, curX, 18);
              if (r !== null && Number.isFinite(r) && Math.abs(evalY(r)) < 0.05) {
                dots.push({ x: r, y: 0, kind: 'root', color: ex.color });
              }
            }
            const curDy = (curY - prevY) / dx;
            if (Number.isFinite(prevDy) && prevDy * curDy < 0) {
              const exX = (prevX + curX - dx) / 2;
              const exY = evalY(exX);
              if (Number.isFinite(exY)) {
                dots.push({ x: exX, y: exY, kind: 'extremum', color: ex.color });
              }
            }
            prevDy = curDy;
          } else {
            prevDy = Number.NaN;
          }
          prevX = curX;
          prevY = curY;
        }
      }
    }

    // Intersections between pairs of explicit y=f(x) curves
    for (let i = 0; i < explicitCurves.length; i++) {
      for (let j = i + 1; j < explicitCurves.length; j++) {
        const A = explicitCurves[i];
        const B = explicitCurves[j];
        const diff = (x: number) => A.evalY(x) - B.evalY(x);
        const steps = 110;
        const dx = (xMax - xMin) / steps;
        let px = xMin;
        let pd = diff(px);
        for (let s = 1; s <= steps; s++) {
          const cx = xMin + s * dx;
          const cd = diff(cx);
          if (Number.isFinite(pd) && Number.isFinite(cd) && pd * cd <= 0 && Math.abs(cd - pd) < (xMax - xMin) * 2) {
            const ix = brentOrBisectRoot(diff, px, cx, 18);
            if (ix !== null) {
              const iy = A.evalY(ix);
              if (Number.isFinite(iy) && Math.abs(iy - B.evalY(ix)) < 0.05) {
                dots.push({ x: ix, y: iy, kind: 'intersection', color: '#111827' });
              }
            }
          }
          px = cx;
          pd = cd;
        }
      }
    }

    // Deduplicate nearby dots cleanly
    const unique: PoiDot[] = [];
    const tol = Math.max(1e-4, 8 / view.pxPerUnit);
    for (const d of dots) {
      if (!unique.some((u) => Math.hypot(u.x - d.x, u.y - d.y) < tol)) {
        unique.push(d);
      }
    }
    return unique.slice(0, 48);
  }, [parsedList, paramEnv, view.cx, view.pxPerUnit, canvasSize.w]);

  // Main Canvas Render Effect
  const drawGraph = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = getSafeDpr(1.5);
    const W = canvasSize.w;
    const H = canvasSize.h;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Crisp Paper White Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const ppu = view.pxPerUnit;
    const toScreenX = (mx: number) => W / 2 + (mx - view.cx) * ppu;
    const toScreenY = (my: number) => H / 2 - (my - view.cy) * ppu;
    const toMathX = (sx: number) => view.cx + (sx - W / 2) / ppu;
    const toMathY = (sy: number) => view.cy - (sy - H / 2) / ppu;

    const xMin = toMathX(0);
    const xMax = toMathX(W);
    const yMin = toMathY(H);
    const yMax = toMathY(0);

    // 1. Adaptive Major & Minor Grid Lines
    const step = niceStep(85 / ppu);
    const minorStep = step / 4;

    ctx.lineWidth = 1;
    ctx.strokeStyle = '#f1f5f9';
    const mxStart = Math.floor(xMin / minorStep) * minorStep;
    for (let mx = mxStart; mx <= xMax; mx += minorStep) {
      const sx = toScreenX(mx);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, H);
      ctx.stroke();
    }
    const myStart = Math.floor(yMin / minorStep) * minorStep;
    for (let my = myStart; my <= yMax; my += minorStep) {
      const sy = toScreenY(my);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(W, sy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#dbe4ec';
    ctx.lineWidth = 1.15;
    const X0 = Math.floor(xMin / step) * step;
    for (let mx = X0; mx <= xMax; mx += step) {
      const sx = toScreenX(mx);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, H);
      ctx.stroke();
    }
    const Y0 = Math.floor(yMin / step) * step;
    for (let my = Y0; my <= yMax; my += step) {
      const sy = toScreenY(my);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(W, sy);
      ctx.stroke();
    }

    // 2. Axes & Numeric Labels
    const axisX = toScreenX(0);
    const axisY = toScreenY(0);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.8;
    if (axisX >= -2 && axisX <= W + 2) {
      ctx.beginPath();
      ctx.moveTo(axisX, 0);
      ctx.lineTo(axisX, H);
      ctx.stroke();
    }
    if (axisY >= -2 && axisY <= H + 2) {
      ctx.beginPath();
      ctx.moveTo(0, axisY);
      ctx.lineTo(W, axisY);
      ctx.stroke();
    }

    ctx.font = '600 11px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillStyle = '#475569';
    const labelY = Math.min(H - 16, Math.max(14, axisY + 14));
    const labelX = Math.min(W - 36, Math.max(8, axisX - 8));

    ctx.textAlign = 'center';
    for (let mx = X0; mx <= xMax; mx += step) {
      if (Math.abs(mx) < step * 1e-4) continue;
      const sx = toScreenX(mx);
      ctx.fillText(fmtNum(mx), sx, labelY);
    }
    ctx.textAlign = axisX < 36 ? 'left' : 'right';
    for (let my = Y0; my <= yMax; my += step) {
      if (Math.abs(my) < step * 1e-4) continue;
      const sy = toScreenY(my);
      ctx.fillText(fmtNum(my), axisX < 36 ? labelX + 12 : labelX, sy + 4);
    }
    if (axisX >= 8 && axisX <= W - 12 && axisY >= 8 && axisY <= H - 12) {
      ctx.textAlign = 'right';
      ctx.fillText('0', axisX - 6, axisY + 14);
    }

    // 3. Plot Equations & Inequalities
    for (const { ex, parsed } of parsedList) {
      if (!ex.visible || parsed.type === 'invalid') continue;

      if (parsed.type === 'explicit_y') {
        const isIneq = parsed.cmp !== '=';
        const isStrict = parsed.cmp === '<' || parsed.cmp === '>';
        const isBelow = parsed.cmp === '<' || parsed.cmp === '<=';
        const samples = Math.max(240, Math.min(900, W));

        // Shading for inequalities
        if (isIneq) {
          ctx.save();
          ctx.fillStyle = ex.color;
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          const baseEdgeY = isBelow ? H : 0;
          ctx.moveTo(0, baseEdgeY);
          for (let px = 0; px <= W; px += 2) {
            const mx = toMathX(px);
            const my = evalAst(parsed.expr, { ...paramEnv, x: mx });
            const sy = Number.isFinite(my) ? Math.max(-50, Math.min(H + 50, toScreenY(my))) : baseEdgeY;
            ctx.lineTo(px, sy);
          }
          ctx.lineTo(W, baseEdgeY);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Stroke boundary curve with jump-guard for asymptotes
        ctx.save();
        ctx.strokeStyle = ex.color;
        ctx.lineWidth = 2.6;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (isStrict) ctx.setLineDash([7, 6]);

        ctx.beginPath();
        let penDown = false;
        let prevSy = 0;
        for (let i = 0; i <= samples; i++) {
          const px = (i / samples) * W;
          const mx = toMathX(px);
          const my = evalAst(parsed.expr, { ...paramEnv, x: mx });
          if (!Number.isFinite(my)) {
            penDown = false;
            continue;
          }
          const sy = toScreenY(my);
          if (penDown && Math.abs(sy - prevSy) > H * 0.85 && (sy < -40 || prevSy < -40 || sy > H + 40 || prevSy > H + 40)) {
            penDown = false;
          }
          if (!penDown) {
            ctx.moveTo(px, sy);
            penDown = true;
          } else {
            ctx.lineTo(px, sy);
          }
          prevSy = sy;
        }
        ctx.stroke();
        ctx.restore();
      } else if (parsed.type === 'explicit_x') {
        const isIneq = parsed.cmp !== '=';
        const isStrict = parsed.cmp === '<' || parsed.cmp === '>';
        const isLeft = parsed.cmp === '<' || parsed.cmp === '<=';

        if (isIneq) {
          ctx.save();
          ctx.fillStyle = ex.color;
          ctx.globalAlpha = 0.16;
          ctx.beginPath();
          const baseEdgeX = isLeft ? 0 : W;
          ctx.moveTo(baseEdgeX, 0);
          for (let py = 0; py <= H; py += 2) {
            const my = toMathY(py);
            const mx = evalAst(parsed.expr, { ...paramEnv, y: my });
            const sx = Number.isFinite(mx) ? Math.max(-50, Math.min(W + 50, toScreenX(mx))) : baseEdgeX;
            ctx.lineTo(sx, py);
          }
          ctx.lineTo(baseEdgeX, H);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.strokeStyle = ex.color;
        ctx.lineWidth = 2.6;
        if (isStrict) ctx.setLineDash([7, 6]);
        ctx.beginPath();
        let penDown = false;
        for (let py = 0; py <= H; py += 2) {
          const my = toMathY(py);
          const mx = evalAst(parsed.expr, { ...paramEnv, y: my });
          if (!Number.isFinite(mx)) {
            penDown = false;
            continue;
          }
          const sx = toScreenX(mx);
          if (!penDown) {
            ctx.moveTo(sx, py);
            penDown = true;
          } else {
            ctx.lineTo(sx, py);
          }
        }
        ctx.stroke();
        ctx.restore();
      } else if (parsed.type === 'polar') {
        ctx.save();
        ctx.strokeStyle = ex.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        const total = 720;
        let penDown = false;
        for (let i = 0; i <= total; i++) {
          const th = (i / total) * Math.PI * 4;
          const r = evalAst(parsed.expr, { ...paramEnv, theta: th, t: th });
          if (!Number.isFinite(r)) {
            penDown = false;
            continue;
          }
          const sx = toScreenX(r * Math.cos(th));
          const sy = toScreenY(r * Math.sin(th));
          if (!penDown) {
            ctx.moveTo(sx, sy);
            penDown = true;
          } else {
            ctx.lineTo(sx, sy);
          }
        }
        ctx.stroke();
        ctx.restore();
      } else if (parsed.type === 'implicit') {
        // Marching Squares contour + optional inequality shading
        const cell = 7;
        const cols = Math.ceil(W / cell) + 1;
        const rows = Math.ceil(H / cell) + 1;
        const grid = new Float32Array(cols * rows);
        const isIneq = parsed.cmp !== '=';
        const isStrict = parsed.cmp === '<' || parsed.cmp === '>';
        const wantNeg = parsed.cmp === '<' || parsed.cmp === '<=';

        for (let r = 0; r < rows; r++) {
          const sy = r * cell;
          const my = toMathY(sy);
          for (let c = 0; c < cols; c++) {
            const sx = c * cell;
            const mx = toMathX(sx);
            grid[r * cols + c] = evalAst(parsed.diffExpr, { ...paramEnv, x: mx, y: my });
          }
        }

        if (isIneq) {
          ctx.save();
          ctx.fillStyle = ex.color;
          ctx.globalAlpha = 0.15;
          for (let r = 0; r < rows - 1; r++) {
            for (let c = 0; c < cols - 1; c++) {
              const v = grid[r * cols + c];
              if (!Number.isFinite(v)) continue;
              if ((wantNeg && v < 0) || (!wantNeg && v > 0)) {
                ctx.fillRect(c * cell, r * cell, cell, cell);
              }
            }
          }
          ctx.restore();
        }

        ctx.save();
        ctx.strokeStyle = ex.color;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        if (isStrict) ctx.setLineDash([7, 6]);
        ctx.beginPath();

        const interp = (a: number, b: number) => {
          if (Math.abs(b - a) < 1e-12) return 0.5;
          return Math.max(0, Math.min(1, -a / (b - a)));
        };

        for (let r = 0; r < rows - 1; r++) {
          const y0 = r * cell;
          const y1 = y0 + cell;
          for (let c = 0; c < cols - 1; c++) {
            const vTL = grid[r * cols + c];
            const vTR = grid[r * cols + (c + 1)];
            const vBR = grid[(r + 1) * cols + (c + 1)];
            const vBL = grid[(r + 1) * cols + c];
            if (
              !Number.isFinite(vTL) ||
              !Number.isFinite(vTR) ||
              !Number.isFinite(vBR) ||
              !Number.isFinite(vBL)
            ) {
              continue;
            }
            const x0 = c * cell;
            const x1 = x0 + cell;
            const pts: Array<[number, number]> = [];
            if ((vTL >= 0) !== (vTR >= 0)) pts.push([x0 + interp(vTL, vTR) * cell, y0]);
            if ((vTR >= 0) !== (vBR >= 0)) pts.push([x1, y0 + interp(vTR, vBR) * cell]);
            if ((vBL >= 0) !== (vBR >= 0)) pts.push([x0 + interp(vBL, vBR) * cell, y1]);
            if ((vTL >= 0) !== (vBL >= 0)) pts.push([x0, y0 + interp(vTL, vBL) * cell]);

            if (pts.length >= 2) {
              ctx.moveTo(pts[0][0], pts[0][1]);
              ctx.lineTo(pts[1][0], pts[1][1]);
              if (pts.length === 4) {
                ctx.moveTo(pts[2][0], pts[2][1]);
                ctx.lineTo(pts[3][0], pts[3][1]);
              }
            }
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Geometry Objects (Segments, Circles, Triangles with live lengths & midpoints)
    for (const geo of geometry) {
      ctx.save();
      ctx.strokeStyle = geo.color;
      ctx.fillStyle = geo.color;
      ctx.lineWidth = 2.4;

      if (geo.kind === 'circle' && geo.points[0] && geo.radius) {
        const sx = toScreenX(geo.points[0].x);
        const sy = toScreenY(geo.points[0].y);
        const sr = geo.radius * ppu;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.08;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (geo.kind === 'segment' && geo.points.length >= 2) {
        const [p1, p2] = geo.points;
        const sx1 = toScreenX(p1.x);
        const sy1 = toScreenY(p1.y);
        const sx2 = toScreenX(p2.x);
        const sy2 = toScreenY(p2.y);
        ctx.beginPath();
        ctx.moveTo(sx1, sy1);
        ctx.lineTo(sx2, sy2);
        ctx.stroke();
        for (const [vx, vy] of [
          [sx1, sy1],
          [sx2, sy2],
        ]) {
          ctx.beginPath();
          ctx.arc(vx, vy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`d=${fmtNum(dist)}`, (sx1 + sx2) / 2 + 8, (sy1 + sy2) / 2 - 8);
      } else if (geo.kind === 'triangle' && geo.points.length >= 3) {
        const [a, b, c] = geo.points;
        const pts = [
          [toScreenX(a.x), toScreenY(a.y)],
          [toScreenX(b.x), toScreenY(b.y)],
          [toScreenX(c.x), toScreenY(c.y)],
        ];
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 0.1;
        ctx.fill();
        ctx.globalAlpha = 1;

        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(pts[i][0], pts[i][1], 5, 0, Math.PI * 2);
          ctx.fill();
          const next = (i + 1) % 3;
          const len = Math.hypot(
            geo.points[next].x - geo.points[i].x,
            geo.points[next].y - geo.points[i].y
          );
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(
            fmtNum(len),
            (pts[i][0] + pts[next][0]) / 2 + 6,
            (pts[i][1] + pts[next][1]) / 2 - 6
          );
        }
      }
      ctx.restore();
    }

    // 5. Points of Interest (Roots, Intercepts, Extrema, Intersections, Plotted Points)
    for (const d of poiDots) {
      const sx = toScreenX(d.x);
      const sy = toScreenY(d.y);
      if (sx < -12 || sx > W + 12 || sy < -12 || sy > H + 12) continue;

      ctx.save();
      if (d.kind === 'point') {
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        if (d.label) {
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = d.color;
          ctx.fillText(d.label, sx + 9, sy - 8);
        }
      } else {
        ctx.fillStyle = d.kind === 'intersection' ? '#111827' : '#64748b';
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Active Traced Point Crosshair Callout
    if (traceInfo) {
      const sx = toScreenX(traceInfo.x);
      const sy = toScreenY(traceInfo.y);
      if (sx >= 0 && sx <= W && sy >= 0 && sy <= H) {
        ctx.save();
        ctx.fillStyle = traceInfo.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        const tag = traceInfo.label || `(${fmtNum(traceInfo.x)}, ${fmtNum(traceInfo.y)})`;
        ctx.font = '700 12px "Plus Jakarta Sans", monospace';
        const tw = ctx.measureText(tag).width + 16;
        const bx = Math.min(W - tw - 8, Math.max(8, sx + 10));
        const by = Math.max(10, sy - 32);
        const r = 6;
        const bh = 24;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(bx + r, by);
        ctx.lineTo(bx + tw - r, by);
        ctx.quadraticCurveTo(bx + tw, by, bx + tw, by + r);
        ctx.lineTo(bx + tw, by + bh - r);
        ctx.quadraticCurveTo(bx + tw, by + bh, bx + tw - r, by + bh);
        ctx.lineTo(bx + r, by + bh);
        ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
        ctx.lineTo(bx, by + r);
        ctx.quadraticCurveTo(bx, by, bx + r, by);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.fillText(tag, bx + 8, by + 16);
        ctx.restore();
      }
    }

    ctx.restore();
  }, [canvasSize, view, parsedList, paramEnv, geometry, poiDots, traceInfo]);

  useEffect(() => {
    drawGraph();
  }, [drawGraph]);

  // Tap/Click to inspect curve point or POI dot
  const inspectAtScreenPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const mx = view.cx + (sx - canvasSize.w / 2) / view.pxPerUnit;
    const my = view.cy - (sy - canvasSize.h / 2) / view.pxPerUnit;

    // Snap first to POI dots within 18px
    let bestPoi: PoiDot | null = null;
    let bestPoiDist = 18;
    for (const d of poiDots) {
      const dsx = canvasSize.w / 2 + (d.x - view.cx) * view.pxPerUnit;
      const dsy = canvasSize.h / 2 - (d.y - view.cy) * view.pxPerUnit;
      const dist = Math.hypot(dsx - sx, dsy - sy);
      if (dist < bestPoiDist) {
        bestPoiDist = dist;
        bestPoi = d;
      }
    }
    if (bestPoi) {
      setTraceInfo({
        x: bestPoi.x,
        y: bestPoi.y,
        color: bestPoi.color,
        label: `(${fmtNum(bestPoi.x)}, ${fmtNum(bestPoi.y)})`,
      });
      return;
    }

    // Else snap to nearest explicit y=f(x) curve within 24px
    let bestCurve: { x: number; y: number; color: string } | null = null;
    let bestPxDist = 24;
    for (const { ex, parsed } of parsedList) {
      if (!ex.visible || parsed.type !== 'explicit_y') continue;
      const cy = evalAst(parsed.expr, { ...paramEnv, x: mx });
      if (!Number.isFinite(cy)) continue;
      const csy = canvasSize.h / 2 - (cy - view.cy) * view.pxPerUnit;
      const d = Math.abs(csy - sy);
      if (d < bestPxDist) {
        bestPxDist = d;
        bestCurve = { x: mx, y: cy, color: ex.color };
      }
    }

    if (bestCurve) {
      setTraceInfo(bestCurve);
    } else {
      setTraceInfo({ x: mx, y: my, color: '#64748b' });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pinchRef.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    panRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origCx: view.cx,
      origCy: view.cy,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = panRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    const dx = e.clientX - p.startClientX;
    const dy = e.clientY - p.startClientY;
    if (Math.hypot(dx, dy) > 4) p.moved = true;
    setView((prev) => ({
      ...prev,
      cx: p.origCx - dx / prev.pxPerUnit,
      cy: p.origCy + dy / prev.pxPerUnit,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = panRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    panRef.current = null;
    if (!p.moved) {
      inspectAtScreenPos(e.clientX, e.clientY);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    setView((prev) => ({
      ...prev,
      pxPerUnit: Math.max(8, Math.min(240, prev.pxPerUnit * factor)),
    }));
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      panRef.current = null;
      const d = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY
      );
      pinchRef.current = { dist: d, origPpu: view.pxPerUnit };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      e.preventDefault();
      const d = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY
      );
      const next = Math.max(
        8,
        Math.min(240, pinchRef.current.origPpu * (d / Math.max(10, pinchRef.current.dist)))
      );
      setView((prev) => ({ ...prev, pxPerUnit: next }));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement | HTMLDivElement>) => {
    if (e.touches.length < 2) pinchRef.current = null;
  };

  const addExpression = (latex = '') => {
    const id = uid();
    const color = DESMOS_COLORS[expressions.length % DESMOS_COLORS.length];
    setExpressions((prev) => [...prev, { id, latex, color, visible: true }]);
    setActiveId(id);
    window.setTimeout(() => inputRefs.current[id]?.focus(), 30);
  };

  const insertTokenToActive = (tok: string) => {
    const target = expressions.find((e) => e.id === activeId) || expressions[0];
    if (!target) {
      addExpression(tok);
      return;
    }
    const input = inputRefs.current[target.id];
    if (input && typeof input.selectionStart === 'number') {
      const start = input.selectionStart;
      const end = input.selectionEnd ?? start;
      const nextVal = target.latex.slice(0, start) + tok + target.latex.slice(end);
      setExpressions((prev) =>
        prev.map((e) => (e.id === target.id ? { ...e, latex: nextVal } : e))
      );
      window.setTimeout(() => {
        input.focus();
        input.setSelectionRange(start + tok.length, start + tok.length);
      }, 10);
    } else {
      setExpressions((prev) =>
        prev.map((e) => (e.id === target.id ? { ...e, latex: e.latex + tok } : e))
      );
    }
  };

  const backspaceActive = () => {
    const target = expressions.find((e) => e.id === activeId);
    if (!target || !target.latex) return;
    setExpressions((prev) =>
      prev.map((e) => (e.id === target.id ? { ...e, latex: e.latex.slice(0, -1) } : e))
    );
  };

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    const nextEx: GraphExpression[] = preset.items.map((latex, idx) => ({
      id: uid(),
      latex,
      color: DESMOS_COLORS[idx % DESMOS_COLORS.length],
      visible: true,
    }));
    setExpressions(nextEx);
    if (nextEx[0]) setActiveId(nextEx[0].id);
    if (preset.sliders) {
      setSliders((prev) => ({ ...prev, ...preset.sliders }));
    }
    setGeometry(preset.geometry ? preset.geometry : []);
    setView({ cx: 0, cy: 0, pxPerUnit: 42 });
    setTraceInfo(null);
    setShowPresets(false);
    onToast(`Loaded "${preset.name}"`);
  };

  const addGeometryShape = () => {
    const x1 = Number(geoX1) || 0;
    const y1 = Number(geoY1) || 0;
    const x2 = Number(geoX2) || 0;
    const y2 = Number(geoY2) || 0;
    const x3 = Number(geoX3) || 0;
    const y3 = Number(geoY3) || 0;
    const r = Math.max(0.2, Number(geoRadius) || 3);
    const color = DESMOS_COLORS[(geometry.length + 1) % DESMOS_COLORS.length];

    if (geoKind === 'circle') {
      setGeometry((prev) => [
        ...prev,
        {
          id: uid(),
          kind: 'circle',
          label: `Circle (${x1},${y1}), r=${r}`,
          color,
          points: [{ x: x1, y: y1 }],
          radius: r,
        },
      ]);
      onToast('Added circle to graph');
    } else if (geoKind === 'segment') {
      const d = fmtNum(Math.hypot(x2 - x1, y2 - y1));
      setGeometry((prev) => [
        ...prev,
        {
          id: uid(),
          kind: 'segment',
          label: `Segment (${x1},${y1})→(${x2},${y2}) · d=${d}`,
          color,
          points: [
            { x: x1, y: y1 },
            { x: x2, y: y2 },
          ],
        },
      ]);
      onToast('Added line segment');
    } else {
      const a = Math.hypot(x2 - x1, y2 - y1);
      const b = Math.hypot(x3 - x2, y3 - y2);
      const c = Math.hypot(x1 - x3, y1 - y3);
      const area = Math.abs((x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2)) / 2);
      setGeometry((prev) => [
        ...prev,
        {
          id: uid(),
          kind: 'triangle',
          label: `△ sides ${fmtNum(a)}, ${fmtNum(b)}, ${fmtNum(c)} · Area=${fmtNum(area)}`,
          color,
          points: [
            { x: x1, y: y1 },
            { x: x2, y: y2 },
            { x: x3, y: y3 },
          ],
        },
      ]);
      onToast('Added triangle to coordinate plane');
    }
  };

  const handleExportPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    await downloadFileOffline(
      `slate-graph-${Date.now()}.png`,
      canvas.toDataURL('image/png'),
      'image/png'
    );
    onToast('Saved graph as PNG');
  };

  // --- Handwritten Equation Pad helpers ---
  const EQ_PAD_W = 820;
  const EQ_PAD_H = 260;

  const drawEqPad = useCallback((liveStroke?: Stroke | null) => {
    const canvas = eqCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (!eqInkCanvasRef.current) {
      const off = document.createElement('canvas');
      off.width = EQ_PAD_W;
      off.height = EQ_PAD_H;
      eqInkCanvasRef.current = off;
    }
    const inkCanvas = eqInkCanvasRef.current;
    const inkCtx = inkCanvas.getContext('2d');
    if (!inkCtx) return;

    inkCtx.clearRect(0, 0, EQ_PAD_W, EQ_PAD_H);
    const paintStroke = (s: Stroke) => {
      if (s.tool === 'eraser') {
        inkCtx.save();
        inkCtx.globalCompositeOperation = 'destination-out';
        renderStroke(inkCtx, { ...s, color: '#000000' });
        inkCtx.restore();
      } else {
        renderStroke(inkCtx, s);
      }
    };
    for (const s of eqStrokesRef.current) paintStroke(s);
    if (liveStroke) paintStroke(liveStroke);

    drawPaperPattern(ctx, EQ_PAD_W, EQ_PAD_H, 'grid');
    ctx.drawImage(inkCanvas, 0, 0);
  }, []);

  useEffect(() => {
    if (writeEqOpen) {
      drawEqPad(null);
    }
  }, [writeEqOpen, eqStrokes, drawEqPad]);

  const runEqOcr = async (strokesInput = eqStrokesRef.current) => {
    if (!strokesInput.some((s) => s.tool === 'pen')) {
      onToast('Write an equation first (e.g. y = x^2 - 4)');
      return;
    }
    setEqRecognizing(true);
    try {
      const raw = await recognizeStrokesOffline(strokesInput);
      const norm = normalizeHandwrittenEquation(raw);
      if (norm) {
        setWrittenLatex(norm);
      } else {
        onToast('Could not read ink — write slightly larger with spacing');
      }
    } finally {
      setEqRecognizing(false);
    }
  };

  const toEqPadPoint = (clientX: number, clientY: number, pressure: number): StrokePoint => {
    const rect = eqCanvasRef.current!.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * EQ_PAD_W,
      y: ((clientY - rect.top) / rect.height) * EQ_PAD_H,
      p: pressure && pressure > 0 ? Math.min(1, Math.max(0.25, pressure)) : 0.6,
    };
  };

  const cancelEqStroke = (pointerId?: number) => {
    const matchesPointer =
      pointerId === undefined ||
      eqPointerIdRef.current === pointerId ||
      isPointerLockedForDrawing(eqStylusGuardRef.current, pointerId);
    if (!matchesPointer) return;

    releaseLockedPointer(eqStylusGuardRef.current, pointerId);
    eqPointerIdRef.current = null;
    eqActiveStrokeRef.current = null;
    drawEqPad(null);
  };

  const handleEqPointerHover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, eqStylusGuardRef.current);
  };

  const handleEqPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, eqStylusGuardRef.current);

    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelEqStroke(e.pointerId);
      return;
    }

    if (
      hasLockedDrawingPointer(eqStylusGuardRef.current) &&
      !isPointerLockedForDrawing(eqStylusGuardRef.current, e.pointerId)
    ) {
      return;
    }

    const action = resolveCanvasPointerAction(
      e.nativeEvent,
      fingerDraw,
      eqStylusGuardRef.current,
      Date.now(),
      palmThreshold
    );
    if (action !== 'draw') {
      if (action === 'pan') {
        onToast('Stylus-only mode: tap "Finger: On" to write with your finger');
      }
      return;
    }

    if (!lockPointerForDrawing(eqStylusGuardRef.current, e.nativeEvent)) {
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const isBarrelEraser = isStylusEraserEvent(e.nativeEvent);
    const effectiveTool: InkTool = isBarrelEraser ? 'eraser' : eqTool;
    const stroke: Stroke = {
      id: uid(),
      tool: effectiveTool,
      color: effectiveTool === 'eraser' ? '#000000' : '#1d2b3a',
      width: effectiveTool === 'eraser' ? 24 : 3.4,
      points: [toEqPadPoint(e.clientX, e.clientY, e.pressure)],
    };
    eqPointerIdRef.current = e.pointerId;
    eqActiveStrokeRef.current = stroke;
    drawEqPad(stroke);
  };

  const handleEqPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, eqStylusGuardRef.current);

    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelEqStroke(e.pointerId);
      return;
    }

    if (
      eqPointerIdRef.current !== e.pointerId ||
      !isPointerLockedForDrawing(eqStylusGuardRef.current, e.pointerId) ||
      !eqActiveStrokeRef.current
    ) {
      return;
    }
    touchDrawActivity(eqStylusGuardRef.current);
    if (isHardwareStylusEvent(e.nativeEvent)) {
      markHardwareStylusActivity(eqStylusGuardRef.current);
    }
    e.preventDefault();
    for (const ce of safeCoalescedEvents(e.nativeEvent as PointerEvent, palmThreshold)) {
      eqActiveStrokeRef.current.points.push(toEqPadPoint(ce.clientX, ce.clientY, ce.pressure));
    }
    drawEqPad(eqActiveStrokeRef.current);
  };

  const handleEqPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelEqStroke(e.pointerId);
      return;
    }
    if (
      eqPointerIdRef.current !== e.pointerId &&
      !isPointerLockedForDrawing(eqStylusGuardRef.current, e.pointerId)
    ) {
      return;
    }
    if (eqStylusGuardRef.current.activePointerKind === 'pen' || isHardwareStylusEvent(e.nativeEvent)) {
      markHardwareStylusActivity(eqStylusGuardRef.current);
    }
    releaseLockedPointer(eqStylusGuardRef.current, e.pointerId);
    if (!eqActiveStrokeRef.current) return;
    const done = eqActiveStrokeRef.current;
    eqPointerIdRef.current = null;
    eqActiveStrokeRef.current = null;
    if (done.points.length === 1) {
      done.points.push({ ...done.points[0], x: done.points[0].x + 0.5 });
    }
    const next = [...eqStrokesRef.current, done];
    setEqStrokes(next);
  };

  const handleEqPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    cancelEqStroke(e.pointerId);
  };

  const handleEqLostPointerCapture = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelEqStroke(e.pointerId);
      return;
    }
    handleEqPointerUp(e);
  };

  const applyAllFixes = () => {
    let fixedAny = 0;
    setExpressions((prev) =>
      prev.map((item) => {
        const d = analyzeGraphExpression(item.latex);
        if (d.fixedExpression) {
          fixedAny++;
          return { ...item, latex: d.fixedExpression };
        }
        return item;
      })
    );
    if (fixedAny > 0) {
      onToast(`Fixed ${fixedAny} equation${fixedAny > 1 ? 's' : ''}`);
    }
  };

  return (
    <div className="mx-auto flex max-w-[1380px] flex-col gap-3 pb-6">
      {/* Top Toolbar */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--inv)] text-[var(--or)]">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif-display text-xl italic text-[var(--ink)]">
              Geometry &amp; Graphing Studio
            </h2>
            <p className="text-xs text-[var(--mute)]">
              Type equations, inequalities, circles, polar curves &amp; geometry shapes offline.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPresets((v) => !v)}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                showPresets ? 'slate-btn-or' : 'slate-btn'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Examples
            </button>
            {showPresets && (
              <div className="slate-card absolute right-0 top-12 z-30 w-64 space-y-1 p-2 shadow-xl">
                {PRESETS.map((pr) => (
                  <button
                    key={pr.name}
                    type="button"
                    onClick={() => applyPreset(pr)}
                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-[var(--ink)] hover:bg-[var(--card2)]"
                  >
                    <div className="font-semibold">{pr.name}</div>
                    <div className="truncate font-mono text-[10px] text-[var(--mute)]">
                      {pr.items.join('  ·  ')}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowKeypad((v) => !v)}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap ${
              showKeypad ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            Keypad
          </button>

          <button
            type="button"
            onClick={() => setWriteEqOpen(true)}
            className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            <PenTool className="h-4 w-4" />
            Write Eq
          </button>

          <button
            type="button"
            onClick={() => setScratchOpen(true)}
            className="slate-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            <StickyNote className="h-4 w-4 text-[var(--or)]" />
            Scratch Pad
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            aria-label="Export graph as PNG"
            className="slate-btn flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Split Desmos Workspace */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left Sidebar: Equations, Sliders & Geometry Shapes */}
        <aside className="slate-card flex flex-col gap-3 p-3 lg:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLeftTab('equations')}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
                  leftTab === 'equations' ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                Equations ({expressions.length})
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('geometry')}
                className={`flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold ${
                  leftTab === 'geometry' ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                <Shapes className="h-3.5 w-3.5" />
                Shapes ({geometry.length})
              </button>
            </div>

            {leftTab === 'equations' && (
              <div className="flex items-center gap-1.5">
                {fixableCount > 0 && (
                  <button
                    type="button"
                    onClick={applyAllFixes}
                    className="flex min-h-[36px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Fix ({fixableCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => addExpression('')}
                  className="slate-btn-or flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            )}
          </div>

          {leftTab === 'equations' ? (
            <div className="max-h-[430px] space-y-2 overflow-y-auto pr-0.5">
              {parsedList.map(({ ex, diag }, idx) => (
                <div
                  key={ex.id}
                  className={`rounded-2xl border p-2 transition ${
                    diag.hasErrors && ex.latex.trim()
                      ? 'border-rose-400 bg-rose-50/40'
                      : diag.hasWarnings && ex.latex.trim()
                      ? 'border-amber-400 bg-amber-50/40'
                      : activeId === ex.id
                      ? 'border-[var(--or)] bg-[var(--or-soft)]/35'
                      : 'border-[var(--line)] bg-[var(--card2)]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-4 text-center text-[11px] font-semibold text-[var(--mute)] tabular-nums">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpressions((prev) =>
                          prev.map((item) =>
                            item.id === ex.id ? { ...item, visible: !item.visible } : item
                          )
                        )
                      }
                      aria-label={ex.visible ? 'Hide graph' : 'Show graph'}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-xs"
                      style={{
                        backgroundColor: ex.visible ? ex.color : '#cbd5e1',
                      }}
                    >
                      {ex.visible ? (
                        <Eye className="h-3.5 w-3.5 text-white" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-600" />
                      )}
                    </button>

                    <input
                      ref={(el) => {
                        inputRefs.current[ex.id] = el;
                      }}
                      type="text"
                      value={ex.latex}
                      onFocus={() => setActiveId(ex.id)}
                      onChange={(e) =>
                        setExpressions((prev) =>
                          prev.map((item) =>
                            item.id === ex.id ? { ...item, latex: e.target.value } : item
                          )
                        )
                      }
                      placeholder="e.g. y = sin(x) or x^2+y^2=9"
                      className={`min-h-[38px] min-w-0 flex-1 rounded-xl border bg-[var(--card)] px-2.5 font-mono text-sm text-[var(--ink)] focus:outline-none ${
                        diag.hasErrors && ex.latex.trim()
                          ? 'border-rose-400 focus:border-rose-500'
                          : diag.hasWarnings && ex.latex.trim()
                          ? 'border-amber-400 focus:border-amber-500'
                          : 'border-[var(--line)] focus:border-[var(--or)]'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setExpressions((prev) =>
                          prev.map((item) => {
                            if (item.id !== ex.id) return item;
                            const nextIdx =
                              (DESMOS_COLORS.indexOf(item.color) + 1) % DESMOS_COLORS.length;
                            return { ...item, color: DESMOS_COLORS[nextIdx] };
                          })
                        )
                      }
                      aria-label="Cycle curve color"
                      className="h-5 w-5 shrink-0 rounded-full border border-[var(--line)]"
                      style={{ backgroundColor: ex.color }}
                      title="Tap to change color"
                    />

                    {expressions.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove expression"
                        onClick={() =>
                          setExpressions((prev) => prev.filter((item) => item.id !== ex.id))
                        }
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--mute)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Live Variable Error & Syntax Highlighting Feedback */}
                  {diag.issues.length > 0 && ex.latex.trim().length > 0 && (
                    <div className="mt-1.5 space-y-1 pl-9">
                      <div className="overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1 font-mono text-xs whitespace-pre">
                        {diag.spans.map((sp) => (
                          <span
                            key={`${sp.start}-${sp.end}`}
                            className={
                              sp.severity === 'error'
                                ? 'rounded bg-rose-500/20 px-0.5 font-bold text-rose-700 underline decoration-rose-500 decoration-wavy underline-offset-2'
                                : sp.severity === 'warning'
                                ? 'rounded bg-amber-400/25 px-0.5 font-semibold text-amber-800 underline decoration-amber-500 decoration-wavy underline-offset-2'
                                : 'text-[var(--ink)]'
                            }
                          >
                            {sp.text}
                          </span>
                        ))}
                      </div>
                      {diag.issues.slice(0, 2).map((iss) => (
                        <div
                          key={iss.id}
                          className={`flex items-start justify-between gap-2 text-[11px] leading-snug ${
                            iss.severity === 'error' ? 'text-rose-700' : 'text-amber-800'
                          }`}
                        >
                          <span className="flex items-start gap-1">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                            <span>{iss.message}</span>
                          </span>
                          {(iss.suggestion || diag.fixedExpression) && (
                            <button
                              type="button"
                              onClick={() => {
                                const replacement = diag.fixedExpression || iss.suggestion;
                                if (!replacement) return;
                                setExpressions((prev) =>
                                  prev.map((item) =>
                                    item.id === ex.id ? { ...item, latex: replacement } : item
                                  )
                                );
                              }}
                              className="shrink-0 rounded-lg border border-current/25 bg-white/80 px-2 py-0.5 font-mono text-[10px] font-bold hover:bg-white"
                            >
                              Fix: {diag.fixedExpression || iss.suggestion}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Auto Parameter Sliders */}
              {activeParamNames.length > 0 && (
                <div className="space-y-2 border-t border-[var(--line)] pt-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--mute)]">
                    Parameter Sliders
                  </div>
                  {activeParamNames.map((name) => {
                    const sl = sliders[name] || { value: 1, min: -10, max: 10, step: 0.1 };
                    return (
                      <div
                        key={name}
                        className="rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3 py-2"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="font-mono text-[var(--ink)]">
                            {name} = {fmtNum(sl.value)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSliders((prev) => ({
                                ...prev,
                                [name]: { ...sl, playing: !sl.playing },
                              }))
                            }
                            aria-label={sl.playing ? `Pause ${name}` : `Animate ${name}`}
                            className="slate-btn flex h-7 w-7 items-center justify-center rounded-lg"
                          >
                            {sl.playing ? (
                              <Pause className="h-3.5 w-3.5 text-[var(--or)]" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <input
                          type="range"
                          min={sl.min}
                          max={sl.max}
                          step={sl.step}
                          value={sl.value}
                          onChange={(e) =>
                            setSliders((prev) => ({
                              ...prev,
                              [name]: { ...sl, value: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-[var(--or)]"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Coordinate Geometry Shape Builder */
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'triangle', label: 'Triangle' },
                    { id: 'segment', label: 'Segment' },
                    { id: 'circle', label: 'Circle' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGeoKind(g.id)}
                    className={`min-h-[34px] flex-1 rounded-xl px-2 text-xs font-semibold ${
                      geoKind === g.id ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[var(--mute)]">{geoKind === 'circle' ? 'Center X' : 'A (x1)'}</span>
                    <input
                      type="number"
                      value={geoX1}
                      onChange={(e) => setGeoX1(e.target.value)}
                      className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[var(--mute)]">{geoKind === 'circle' ? 'Center Y' : 'A (y1)'}</span>
                    <input
                      type="number"
                      value={geoY1}
                      onChange={(e) => setGeoY1(e.target.value)}
                      className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                    />
                  </label>
                </div>

                {geoKind === 'circle' ? (
                  <label className="block">
                    <span className="text-[var(--mute)]">Radius r</span>
                    <input
                      type="number"
                      min="0.2"
                      step="0.5"
                      value={geoRadius}
                      onChange={(e) => setGeoRadius(e.target.value)}
                      className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                    />
                  </label>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[var(--mute)]">B (x2)</span>
                      <input
                        type="number"
                        value={geoX2}
                        onChange={(e) => setGeoX2(e.target.value)}
                        className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--mute)]">B (y2)</span>
                      <input
                        type="number"
                        value={geoY2}
                        onChange={(e) => setGeoY2(e.target.value)}
                        className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                      />
                    </label>
                  </div>
                )}

                {geoKind === 'triangle' && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[var(--mute)]">C (x3)</span>
                      <input
                        type="number"
                        value={geoX3}
                        onChange={(e) => setGeoX3(e.target.value)}
                        className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--mute)]">C (y3)</span>
                      <input
                        type="number"
                        value={geoY3}
                        onChange={(e) => setGeoY3(e.target.value)}
                        className="slate-input mt-0.5 min-h-[34px] w-full px-2 font-mono"
                      />
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={addGeometryShape}
                  className="slate-btn-inv min-h-[38px] w-full rounded-xl text-xs font-semibold"
                >
                  Plot Shape on Plane
                </button>
              </div>

              {geometry.length > 0 && (
                <div className="max-h-48 space-y-1.5 overflow-y-auto">
                  {geometry.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--card2)] px-2.5 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: g.color }}
                        />
                        <span className="truncate font-mono text-[var(--ink)]">{g.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setGeometry((prev) => prev.filter((item) => item.id !== g.id))
                        }
                        aria-label="Remove shape"
                        className="text-[var(--mute)] hover:text-[var(--danger)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Syntax Help */}
          <div className="mt-auto rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3 py-2 text-[11px] text-[var(--mute)]">
            Try <span className="font-mono text-[var(--ink)]">y=sin(x)</span>,{' '}
            <span className="font-mono text-[var(--ink)]">x^2+y^2=25</span>,{' '}
            <span className="font-mono text-[var(--ink)]">r=3cos(4theta)</span>, or{' '}
            <span className="font-mono text-[var(--ink)]">(2, 3)</span>.
          </div>
        </aside>

        {/* Right Area: Interactive Coordinate Canvas + Math Keypad */}
        <section className="flex flex-col gap-3 lg:col-span-8">
          <div
            ref={containerRef}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="slate-card relative h-[440px] sm:h-[520px] w-full overflow-hidden border border-[var(--line)] bg-white"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={handleWheel}
              className="block h-full w-full cursor-crosshair"
              style={{ touchAction: 'none' }}
            />

            {/* Floating Desmos-style Viewport Controls */}
            <div className="absolute right-3 top-3 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setView((v) => ({ ...v, pxPerUnit: Math.min(240, v.pxPerUnit * 1.3) }))
                }
                aria-label="Zoom in graph"
                className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-sm"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setView((v) => ({ ...v, pxPerUnit: Math.max(8, v.pxPerUnit / 1.3) }))
                }
                aria-label="Zoom out graph"
                className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-sm"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setView({ cx: 0, cy: 0, pxPerUnit: 42 });
                  setTraceInfo(null);
                }}
                aria-label="Reset graph view"
                title="Reset origin"
                className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-sm"
              >
                <Home className="h-4 w-4" />
              </button>
            </div>

            {/* Trace Hint Pill */}
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[var(--mute)] shadow-xs border border-[var(--line)]">
              Drag to pan · Pinch to zoom · Tap curves or gray dots to inspect coordinates
            </div>
          </div>

          {/* Built-In Tablet Math Keypad */}
          {showKeypad && (
            <div className="slate-card flex flex-wrap items-center gap-1.5 p-2.5">
              {KEYPAD_BUTTONS.map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertTokenToActive(btn.insert)}
                  className="slate-btn min-h-[38px] min-w-[40px] rounded-xl px-2.5 font-mono text-xs font-semibold"
                >
                  {btn.label}
                </button>
              ))}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={backspaceActive}
                className="slate-btn-inv min-h-[38px] rounded-xl px-3 font-mono text-xs font-semibold"
              >
                ⌫
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Handwrite Math Equation Modal with Syntax & Variable Error Highlighting */}
      {writeEqOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
          <div className="slate-card w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card2)] px-4 py-3">
              <div className="flex items-center gap-2">
                <PenTool className="h-4 w-4 text-[var(--or)]" />
                <div>
                  <h3 className="font-serif-display text-lg italic text-[var(--ink)]">
                    Write Equation to Graph
                  </h3>
                  <p className="text-[11px] text-[var(--mute)]">
                    Write naturally (e.g. y = x^2 - 4). Variable errors and syntax issues highlight automatically.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWriteEqOpen(false)}
                aria-label="Close handwriting modal"
                className="slate-btn flex h-9 w-9 items-center justify-center rounded-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              {/* Pad Toolbar (Pen, Eraser, Undo, Finger toggle — zero bulk clear) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEqTool('pen')}
                    className={`flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold ${
                      eqTool === 'pen' ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    Pen
                  </button>
                  <button
                    type="button"
                    onClick={() => setEqTool('eraser')}
                    className={`flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold ${
                      eqTool === 'eraser' ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    Eraser
                  </button>
                  <button
                    type="button"
                    onClick={() => setEqStrokes((prev) => prev.slice(0, -1))}
                    disabled={eqStrokes.length === 0}
                    className="slate-btn flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-medium disabled:opacity-40"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={onToggleFingerDraw}
                    className={`flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-medium ${
                      fingerDraw ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    <Hand className="h-3.5 w-3.5" />
                    Finger: {fingerDraw ? 'On' : 'Off'}
                  </button>
                  <PalmSensitivitySlider compact />
                </div>

                <button
                  type="button"
                  onClick={() => void runEqOcr()}
                  disabled={eqRecognizing || eqStrokes.length === 0}
                  className="slate-btn-inv flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold disabled:opacity-45"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--or)]" />
                  {eqRecognizing ? 'Reading…' : 'Read Handwriting'}
                </button>
              </div>

              {/* Writing Pad Canvas */}
              <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                <canvas
                  ref={eqCanvasRef}
                  width={EQ_PAD_W}
                  height={EQ_PAD_H}
                  onPointerEnter={handleEqPointerHover}
                  onPointerDown={handleEqPointerDown}
                  onPointerMove={handleEqPointerMove}
                  onPointerUp={handleEqPointerUp}
                  onPointerCancel={handleEqPointerCancel}
                  onLostPointerCapture={handleEqLostPointerCapture}
                  onContextMenu={(e) => e.preventDefault()}
                  className="stylus-canvas block w-full cursor-crosshair"
                  style={{ touchAction: 'none', aspectRatio: `${EQ_PAD_W} / ${EQ_PAD_H}` }}
                />
              </div>

              {/* Recognized / Editable Equation + Live Highlight Diagnostics */}
              <div className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={writtenLatex}
                    onChange={(e) => setWrittenLatex(e.target.value)}
                    placeholder="Parsed equation appears here (or edit directly)"
                    className="slate-input min-h-[40px] min-w-[200px] flex-1 px-3 font-mono text-sm"
                  />
                  {writtenDiag.fixedExpression && (
                    <button
                      type="button"
                      onClick={() => setWrittenLatex(writtenDiag.fixedExpression!)}
                      className="flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Auto-Fix
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!writtenLatex.trim()}
                    onClick={() => {
                      const finalEq = writtenDiag.fixedExpression && !writtenDiag.isValid
                        ? writtenDiag.fixedExpression
                        : writtenLatex.trim();
                      if (!finalEq) return;
                      addExpression(finalEq);
                      setLeftTab('equations');
                      setWriteEqOpen(false);
                      onToast(`Plotted ${finalEq}`);
                    }}
                    className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Plot Equation
                  </button>
                </div>

                {writtenLatex.trim().length > 0 && (
                  <div className="space-y-1">
                    <div className="overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 font-mono text-xs whitespace-pre">
                      {writtenDiag.spans.map((sp) => (
                        <span
                          key={`${sp.start}-${sp.end}`}
                          className={
                            sp.severity === 'error'
                              ? 'rounded bg-rose-500/20 px-0.5 font-bold text-rose-700 underline decoration-rose-500 decoration-wavy underline-offset-2'
                              : sp.severity === 'warning'
                              ? 'rounded bg-amber-400/25 px-0.5 font-semibold text-amber-800 underline decoration-amber-500 decoration-wavy underline-offset-2'
                              : 'text-[var(--ink)]'
                          }
                        >
                          {sp.text}
                        </span>
                      ))}
                    </div>
                    {writtenDiag.issues.length === 0 ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valid equation syntax and variables — ready to plot.
                      </div>
                    ) : (
                      writtenDiag.issues.slice(0, 3).map((iss) => (
                        <div
                          key={iss.id}
                          className={`flex items-center justify-between gap-2 text-[11px] ${
                            iss.severity === 'error' ? 'text-rose-700' : 'text-amber-800'
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>{iss.message}</span>
                          </span>
                          {(iss.suggestion || writtenDiag.fixedExpression) && (
                            <button
                              type="button"
                              onClick={() =>
                                setWrittenLatex(writtenDiag.fixedExpression || iss.suggestion!)
                              }
                              className="shrink-0 rounded-lg border border-current/25 bg-white px-2 py-0.5 font-mono text-[10px] font-bold"
                            >
                              Fix: {writtenDiag.fixedExpression || iss.suggestion}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Click-to-open Rough Work Scratch Pad */}
      <ScratchPadModal
        open={scratchOpen}
        initialSubject="mat"
        fingerDraw={fingerDraw}
        onToggleFingerDraw={onToggleFingerDraw}
        onClose={() => setScratchOpen(false)}
        onToast={onToast}
      />
    </div>
  );
};
