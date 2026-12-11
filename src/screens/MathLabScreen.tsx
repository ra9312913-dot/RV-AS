import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Sigma } from 'lucide-react';
import type { RouteEntry } from '../types';
import {
  buildSubjectStub,
  exportObservationCsv,
  LAB_I18N,
  saveLabToPracticalRecords,
  type LabLocale,
} from '../utils/newLabsShared';
import {
  LabLocaleSwitcher,
  ObservationTableCard,
  VerifyResultCard,
  VivaAndNoviCard,
} from '../components/NewLabSharedUi';
import {
  compileSafeExpression,
  MATH_PRESETS,
  MATH_VIVA,
  numericDerivative,
  numericIntegral,
  numericSecondDerivative,
} from '../utils/mathLabData';
import { MathGeometrySandbox, type GeoSnapshot } from '../components/MathGeometrySandbox';

type MathTab = 'geometry' | 'limits' | 'derivative' | 'area';
type RiemannMethod = 'left' | 'right' | 'mid' | 'trap';

interface MathLabScreenProps {
  onNavigate?: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
}

export const MathLabScreen: React.FC<MathLabScreenProps> = ({ onNavigate, onToast }) => {
  const [locale, setLocale] = useState<LabLocale>('en');
  const [activeTab, setActiveTab] = useState<MathTab>('derivative');
  const [presetId, setPresetId] = useState<string>('quad');
  const [customExprInput, setCustomExprInput] = useState<string>('');
  const [useCustomExpr, setUseCustomExpr] = useState<boolean>(false);
  const [customError, setCustomError] = useState<string | null>(null);

  // Calculus sliders
  const [pointA, setPointA] = useState<number>(3.0);
  const [hStep, setHStep] = useState<number>(1.2);
  const [rectCount, setRectCount] = useState<number>(6);
  const [limitZoom, setLimitZoom] = useState<number>(1.0); // 1.0 = standard, 0.1 = zoomed 10x

  // Visual toggles
  const [showTangent, setShowTangent] = useState<boolean>(true);
  const [showSecant, setShowSecant] = useState<boolean>(true);
  const [showDerivCurve, setShowDerivCurve] = useState<boolean>(true);
  const [showConcavity, setShowConcavity] = useState<boolean>(false);
  const [riemannMethod, setRiemannMethod] = useState<RiemannMethod>('left');
  const [showAreaCurve, setShowAreaCurve] = useState<boolean>(false);
  const [animatingH, setAnimatingH] = useState<boolean>(false);

  // Observations & verify
  const [rows, setRows] = useState<string[][]>([]);
  const [verifyInput, setVerifyInput] = useState<string>('');
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savingPractical, setSavingPractical] = useState<boolean>(false);
  const [geoSnapshot, setGeoSnapshot] = useState<GeoSnapshot>({
    mode: 'Triangle Construction',
    metricLabel: 'AREA & CENTRES',
    metricValue: '19.25 u²',
    detail: 'Drag vertices A, B, C',
    row: ['G(0.7, -0.2)', '19.4 u', '19.25 u²'],
  });

  const draggingCurveRef = useRef<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const preset = useMemo(
    () => MATH_PRESETS.find((p) => p.id === presetId) || MATH_PRESETS[0],
    [presetId]
  );

  const customCompiled = useMemo(() => {
    if (!useCustomExpr) return null;
    return compileSafeExpression(customExprInput);
  }, [useCustomExpr, customExprInput]);

  const activeFn = useMemo(() => {
    if (useCustomExpr && customCompiled?.ok && customCompiled.fn) {
      return {
        label: `f(x) = ${customExprInput}`,
        domain: [-4, 6] as [number, number],
        fn: customCompiled.fn,
        df: (x: number) => numericDerivative(customCompiled.fn!, x),
        d2f: (x: number) => numericSecondDerivative(customCompiled.fn!, x),
        integral: (lo: number, hi: number) => numericIntegral(customCompiled.fn!, lo, hi, 120),
        hint: `Numeric verification via central difference & Simpson integration for f(x) = ${customExprInput}`,
      };
    }
    return {
      label: preset.label,
      domain: preset.domain,
      fn: preset.fn,
      df: preset.df,
      d2f: preset.d2f,
      integral: (lo: number, hi: number) =>
        lo === 0 ? preset.integralFrom0(hi) : numericIntegral(preset.fn, lo, hi, 120),
      hint: preset.hintFormula,
    };
  }, [useCustomExpr, customCompiled, customExprInput, preset]);

  // Smooth h -> 0 animation
  useEffect(() => {
    if (!animatingH) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (now - last > 65) {
        last = now;
        setHStep((prev) => {
          const next = prev * 0.84;
          if (next <= 0.015) {
            setAnimatingH(false);
            return 0.01;
          }
          return +next.toFixed(3);
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animatingH]);

  const handleSelectPreset = (id: string) => {
    setUseCustomExpr(false);
    setCustomError(null);
    setPresetId(id);
    const next = MATH_PRESETS.find((p) => p.id === id) || MATH_PRESETS[0];
    setPointA(next.limitFocusA ?? next.defaultA);
    setHStep(1.2);
    setAnimatingH(false);
    setVerifyInput('');
    setVerifyFeedback(null);
  };

  const handleApplyCustom = () => {
    const res = compileSafeExpression(customExprInput);
    if (!res.ok) {
      setCustomError(res.error || 'Invalid expression');
      return;
    }
    setCustomError(null);
    setUseCustomExpr(true);
    setVerifyFeedback(null);
    onToast(`Plotting f(x) = ${customExprInput}`);
  };

  const resetAll = () => {
    setAnimatingH(false);
    setHStep(1.2);
    setRectCount(6);
    setLimitZoom(1.0);
    setPointA(preset.limitFocusA ?? preset.defaultA);
    setRows([]);
    setVerifyInput('');
    setVerifyFeedback(null);
  };

  // Evaluate calculus metrics at current (pointA, hStep, rectCount)
  const fa = activeFn.fn(pointA);
  const fPrime = activeFn.df(pointA);
  const fSecond = activeFn.d2f(pointA);
  const fh = activeFn.fn(pointA + hStep);
  const secantSlope =
    Number.isFinite(fa) && Number.isFinite(fh) && Math.abs(hStep) > 1e-6
      ? (fh - fa) / hStep
      : NaN;

  // Limits convergence table around pointA
  const limitRows = useMemo(() => {
    return [0.1, 0.01, 0.001, 0.0001].map((d) => ({
      delta: d,
      left: activeFn.fn(pointA - d),
      right: activeFn.fn(pointA + d),
    }));
  }, [activeFn, pointA]);

  const lhlVal = limitRows[3].left;
  const rhlVal = limitRows[3].right;
  const limitExists =
    Number.isFinite(lhlVal) && Number.isFinite(rhlVal) && Math.abs(lhlVal - rhlVal) < 0.03;
  const limitApprox = limitExists ? (lhlVal + rhlVal) / 2 : NaN;

  // Area / Riemann calculation from 0 to pointA (or preset.defaultLo to pointA)
  const loBound = preset.defaultLo ?? 0;
  const riemannData = useMemo(() => {
    const a = loBound;
    const b = pointA;
    const n = Math.max(1, rectCount);
    const dx = (b - a) / n;
    const shapes: Array<{ x0: number; x1: number; y0: number; y1: number }> = [];
    let approx = 0;
    for (let i = 0; i < n; i++) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      if (riemannMethod === 'trap') {
        const y0 = activeFn.fn(x0);
        const y1 = activeFn.fn(x1);
        if (Number.isFinite(y0) && Number.isFinite(y1)) {
          approx += 0.5 * (y0 + y1) * dx;
          shapes.push({ x0, x1, y0, y1 });
        }
      } else {
        const sx = riemannMethod === 'left' ? x0 : riemannMethod === 'right' ? x1 : (x0 + x1) / 2;
        const y = activeFn.fn(sx);
        if (Number.isFinite(y)) {
          approx += y * dx;
          shapes.push({ x0, x1, y0: y, y1: y });
        }
      }
    }
    const exact = activeFn.integral(a, b);
    const errPct =
      Math.abs(exact) > 1e-6 ? (Math.abs(exact - approx) / Math.abs(exact)) * 100 : 0;
    return { approx, exact, errPct, shapes, a, b };
  }, [loBound, pointA, rectCount, riemannMethod, activeFn]);

  // SVG Coordinate projection
  const W = 600;
  const H = 290;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;

  const xMin = activeTab === 'limits' ? pointA - 3.2 * limitZoom : activeFn.domain[0];
  const xMax = activeTab === 'limits' ? pointA + 3.2 * limitZoom : activeFn.domain[1];

  // Auto compute Y bounds safely
  const { yMin, yMax } = useMemo(() => {
    let minY = -0.5;
    let maxY = 5;
    const samples = 50;
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      const y = activeFn.fn(x);
      if (Number.isFinite(y) && Math.abs(y) < 35) {
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
      if (activeTab === 'derivative' && showDerivCurve) {
        const dy = activeFn.df(x);
        if (Number.isFinite(dy) && Math.abs(dy) < 25) {
          minY = Math.min(minY, dy);
          maxY = Math.max(maxY, dy);
        }
      }
    }
    const span = Math.max(2, maxY - minY);
    return { yMin: minY - span * 0.14, yMax: maxY + span * 0.16 };
  }, [xMin, xMax, activeFn, activeTab, showDerivCurve]);

  const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * (W - padL - padR);
  const mapY = (y: number) => H - padB - ((y - yMin) / (yMax - yMin)) * (H - padT - padB);
  const invX = (sx: number) => xMin + ((sx - padL) / (W - padL - padR)) * (xMax - xMin);

  // Main curve path
  const mainCurvePath = useMemo(() => {
    let d = '';
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = activeFn.fn(x);
      if (!Number.isFinite(y) || y < yMin - 6 || y > yMax + 6) continue;
      const sx = mapX(x).toFixed(1);
      const sy = mapY(y).toFixed(1);
      // Break path on jump
      if (d && i > 0) {
        const prevX = xMin + ((i - 1) / steps) * (xMax - xMin);
        const prevY = activeFn.fn(prevX);
        if (!Number.isFinite(prevY) || Math.abs(y - prevY) > (yMax - yMin) * 0.45) {
          d += ` M${sx},${sy}`;
          continue;
        }
      }
      d += `${d ? ' L' : 'M'}${sx},${sy}`;
    }
    return d;
  }, [xMin, xMax, yMin, yMax, activeFn]);

  const derivCurvePath = useMemo(() => {
    if (activeTab !== 'derivative' || !showDerivCurve) return '';
    let d = '';
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = activeFn.df(x);
      if (!Number.isFinite(y) || y < yMin - 5 || y > yMax + 5) continue;
      d += `${d ? ' L' : 'M'}${mapX(x).toFixed(1)},${mapY(y).toFixed(1)}`;
    }
    return d;
  }, [activeTab, showDerivCurve, xMin, xMax, yMin, yMax, activeFn]);

  const areaCurvePath = useMemo(() => {
    if (activeTab !== 'area' || !showAreaCurve) return '';
    let d = '';
    const steps = 65;
    for (let i = 0; i <= steps; i++) {
      const x = loBound + (i / steps) * (Math.max(loBound + 0.1, pointA) - loBound);
      const y = activeFn.integral(loBound, x);
      if (!Number.isFinite(y) || y < yMin - 6 || y > yMax + 15) continue;
      d += `${d ? ' L' : 'M'}${mapX(x).toFixed(1)},${mapY(Math.min(yMax, y)).toFixed(1)}`;
    }
    return d;
  }, [activeTab, showAreaCurve, loBound, pointA, activeFn, yMin, yMax]);

  const handleSvgPointer = (e: React.PointerEvent<SVGSVGElement>, startDrag: boolean) => {
    if (startDrag) {
      draggingCurveRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!draggingCurveRef.current) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * W;
    const wx = Math.max(activeFn.domain[0] + 0.1, Math.min(activeFn.domain[1] - 0.1, invX(sx)));
    setPointA(+wx.toFixed(2));
  };

  const handleRecord = () => {
    let nextRow: string[] = [];
    if (activeTab === 'geometry') {
      nextRow = [geoSnapshot.mode, ...geoSnapshot.row];
    } else if (activeTab === 'limits') {
      nextRow = [
        pointA.toFixed(2),
        Number.isFinite(lhlVal) ? lhlVal.toFixed(3) : '∞',
        Number.isFinite(rhlVal) ? rhlVal.toFixed(3) : '∞',
        limitExists ? limitApprox.toFixed(3) : 'DNE',
      ];
    } else if (activeTab === 'derivative') {
      nextRow = [
        pointA.toFixed(2),
        hStep.toFixed(3),
        Number.isFinite(secantSlope) ? secantSlope.toFixed(3) : '—',
        Number.isFinite(fPrime) ? fPrime.toFixed(3) : '—',
      ];
    } else {
      nextRow = [
        pointA.toFixed(2),
        `${rectCount} (${riemannMethod})`,
        riemannData.approx.toFixed(3),
        `${riemannData.exact.toFixed(3)} (${riemannData.errPct.toFixed(1)}%)`,
      ];
    }
    setRows((prev) => [...prev, nextRow]);
    onToast('Observation recorded');
  };

  const tableHeaders = useMemo(() => {
    if (activeTab === 'geometry') return ['Setup', 'Metric 1', 'Metric 2', 'Result'];
    if (activeTab === 'limits') return ['a', 'LHL (a⁻)', 'RHL (a⁺)', 'lim f(x)'];
    if (activeTab === 'derivative') return ['a', 'h', 'Secant', "f′(a)"];
    return ['Upper a', 'Slices n', 'Riemann', 'Exact (%err)'];
  }, [activeTab]);

  const handleCheckVerify = () => {
    const num = parseFloat(verifyInput);
    if (!Number.isFinite(num)) {
      setVerifyFeedback({ ok: false, msg: 'Enter a numeric value to verify.' });
      return;
    }
    const target =
      activeTab === 'geometry'
        ? parseFloat(geoSnapshot.metricValue) || 0
        : activeTab === 'limits'
        ? limitApprox
        : activeTab === 'derivative'
        ? fPrime
        : riemannData.exact;

    if (!Number.isFinite(target)) {
      setVerifyFeedback({ ok: false, msg: 'Limit or value is undefined at this point.' });
      return;
    }
    const diff = Math.abs(num - target);
    const errPct = Math.abs(target) > 1e-4 ? (diff / Math.abs(target)) * 100 : diff * 100;
    const ok = errPct <= 3.0 || diff <= 0.05;
    setVerifyFeedback({
      ok,
      msg: ok
        ? `${LAB_I18N[locale].verifyOk} Exact = ${target.toFixed(3)} (${errPct.toFixed(1)}% error).`
        : `Entered ${num.toFixed(3)}, expected ${target.toFixed(3)} (${errPct.toFixed(1)}% error).`,
    });
  };

  const handleSavePractical = async () => {
    setSavingPractical(true);
    try {
      const titleMap: Record<MathTab, string> = {
        geometry: `Geometry Sandbox: ${geoSnapshot.mode}`,
        limits: `Limits & Continuity: ${activeFn.label}`,
        derivative: `Derivative & Secant Slope: ${activeFn.label}`,
        area: `Definite Integral & Riemann Sums: ${activeFn.label}`,
      };
      await saveLabToPracticalRecords({
        subjectId: 'mat',
        title: titleMap[activeTab],
        aim: 'To explore and verify geometric / calculus relationships interactively.',
        apparatus: 'Slate Math Lab (Coordinate Canvas, AST Parser, Calculus Engine)',
        theory: activeFn.hint,
        procedure: '1. Select function/construction.\n2. Vary parameter a, h, or n.\n3. Record trials and verify against exact analytical result.',
        headers: tableHeaders,
        rows,
        calculations: activeTab === 'area' ? `Exact ∫ = ${riemannData.exact.toFixed(4)}, Error = ${riemannData.errPct.toFixed(2)}%` : `Point a = ${pointA}, f'(a) = ${fPrime.toFixed(4)}`,
        result: rows.length ? `${rows.length} readings logged.` : geoSnapshot.detail,
        precautions: 'Ensure x remains inside the domain of logarithms and rational functions.',
      });
      onToast(LAB_I18N[locale].savedPracticalMsg);
    } finally {
      setSavingPractical(false);
    }
  };

  const handleAskNovi = () => {
    if (!onNavigate) return;
    onNavigate({
      name: 'ai',
      title: 'Novi AI',
      subject: buildSubjectStub('mat'),
      initialPrompt: `Explain step by step for Class 11-12 Maths: ${
        activeTab === 'geometry'
          ? `${geoSnapshot.mode} — ${geoSnapshot.detail}`
          : `${activeTab} of ${activeFn.label} at a = ${pointA.toFixed(2)} (${activeFn.hint})`
      }. Include one viva question.`,
    });
  };

  const tabMeta: Record<MathTab, { title: string; subtitle: string; eq: string }> = {
    geometry: {
      title: 'Geometry Sandbox: Interactive Constructions, Centres & Conics',
      subtitle: 'Drag vertices directly on the grid to inspect Triangle Centres, Euler Line, Circle Theorems, Pythagoras & Conics.',
      eq: 'G = (A+B+C)/3  ·  H = 3G − 2O',
    },
    limits: {
      title: 'Limits & Discontinuities: Left-Hand vs Right-Hand Convergence',
      subtitle: 'Zoom around x = a to inspect removable holes, jump steps, and numerical values at a ± 10⁻ᵏ.',
      eq: 'lim(x→a⁻) f(x) = lim(x→a⁺) f(x) = L',
    },
    derivative: {
      title: 'Calculus Visualiser: Derivative & Tangent Slope',
      subtitle: 'Drag the point on the curve or animate h → 0 to watch the secant line converge onto the tangent.',
      eq: "f'(a) = lim(h→0) [f(a+h) − f(a)] / h",
    },
    area: {
      title: 'Area Under a Curve: Riemann Sums & Fundamental Theorem',
      subtitle: 'Compare Left, Right, Midpoint & Trapezoid sums against the exact definite integral as n increases.',
      eq: '∫₀ᵃ f(x) dx = lim(n→∞) Σ f(xᵢ) Δx',
    },
  };

  const headerInfo = tabMeta[activeTab];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      {/* Breadcrumb & Lab Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--mute)]">
          <span className="font-mono font-bold text-[var(--or)]">Lab 01</span>
          <span className="mx-1.5">·</span>
          <span>Class 11–12</span>
          <span className="mx-1.5">·</span>
          <span>Calculus &amp; Geometry</span>
        </div>
        <LabLocaleSwitcher locale={locale} onChange={setLocale} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--ink)]">{headerInfo.title}</h1>
          <p className="mt-0.5 text-sm text-[var(--mute)]">{headerInfo.subtitle}</p>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--ink)]">
          {headerInfo.eq}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'geometry', label: 'Geometry Sandbox' },
            { id: 'limits', label: 'Limits' },
            { id: 'derivative', label: 'Derivative' },
            { id: 'area', label: 'Area (Integral)' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setVerifyFeedback(null);
              if (tab.id === 'limits' && !['hole', 'sinc', 'jump'].includes(presetId)) {
                handleSelectPreset('hole');
              } else if ((tab.id === 'derivative' || tab.id === 'area') && ['hole', 'sinc', 'jump'].includes(presetId)) {
                handleSelectPreset('quad');
              }
            }}
            className={`min-h-[40px] rounded-full px-4 text-xs font-semibold transition whitespace-nowrap ${
              activeTab === tab.id ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Two-Column Interactive Workbench */}
      <div className="grid gap-4 lg:grid-cols-[1.18fr_1fr]">
        {/* Left Stage */}
        <div className="chem-stage flex flex-col justify-between gap-4 p-5">
          {activeTab === 'geometry' ? (
            <>
              <MathGeometrySandbox onSnapshotChange={setGeoSnapshot} />
              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  {geoSnapshot.metricLabel}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                  {geoSnapshot.metricValue}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-300">{geoSnapshot.detail}</div>
              </div>
            </>
          ) : (
            <>
              {/* Top Dropdown + Custom f(x) + Reset */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={useCustomExpr ? 'custom' : presetId}
                    onChange={(e) => {
                      if (e.target.value === 'custom') {
                        setUseCustomExpr(true);
                      } else {
                        handleSelectPreset(e.target.value);
                      }
                    }}
                    className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
                  >
                    {MATH_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                    <option value="custom">Custom: type f(x)…</option>
                  </select>
                  <button
                    type="button"
                    onClick={resetAll}
                    className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {LAB_I18N[locale].reset}
                  </button>
                </div>

                {useCustomExpr && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex flex-1 items-center gap-1.5">
                      <Sigma className="h-4 w-4 shrink-0 text-[var(--or)]" />
                      <input
                        type="text"
                        value={customExprInput}
                        onChange={(e) => setCustomExprInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleApplyCustom();
                        }}
                        placeholder="e.g. x^3 - 2*x + 1 or cos(x) + 2"
                        className="slate-input min-h-[38px] flex-1 px-3 font-mono text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCustom}
                      className="slate-btn-or min-h-[38px] rounded-xl px-3 text-xs font-semibold"
                    >
                      Plot f(x)
                    </button>
                  </div>
                )}
                {customError && (
                  <div className="text-xs font-semibold text-[var(--danger)]">{customError}</div>
                )}
              </div>

              {/* Interactive Calculus Graph SVG */}
              <svg
                ref={svgRef}
                viewBox={`0 0 ${W} ${H}`}
                onPointerDown={(e) => handleSvgPointer(e, true)}
                onPointerMove={(e) => handleSvgPointer(e, false)}
                onPointerUp={() => { draggingCurveRef.current = false; }}
                onPointerCancel={() => { draggingCurveRef.current = false; }}
                className="w-full touch-none select-none rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]"
              >
                {/* Axes */}
                {yMin <= 0 && yMax >= 0 && (
                  <line x1={padL} y1={mapY(0)} x2={W - padR} y2={mapY(0)} stroke="#94a3b8" strokeWidth={1.2} />
                )}
                {xMin <= 0 && xMax >= 0 && (
                  <line x1={mapX(0)} y1={padT} x2={mapX(0)} y2={H - padB} stroke="#94a3b8" strokeWidth={1.2} />
                )}

                {/* Concavity band hint */}
                {activeTab === 'derivative' && showConcavity && Number.isFinite(fSecond) && (
                  <rect
                    x={Math.max(padL, mapX(pointA) - 24)}
                    y={padT}
                    width={48}
                    height={H - padT - padB}
                    fill={fSecond >= 0 ? 'rgba(22,163,74,0.10)' : 'rgba(220,38,38,0.10)'}
                  />
                )}

                {/* Area / Riemann Rectangles or Trapezoids */}
                {activeTab === 'area' &&
                  riemannData.shapes.map((sh, idx) => {
                    const x0s = mapX(sh.x0);
                    const x1s = mapX(sh.x1);
                    const yBase = mapY(0);
                    if (riemannMethod === 'trap') {
                      const y0s = mapY(sh.y0);
                      const y1s = mapY(sh.y1);
                      return (
                        <polygon
                          key={idx}
                          points={`${x0s},${yBase} ${x0s},${y0s} ${x1s},${y1s} ${x1s},${yBase}`}
                          fill="rgba(255,107,26,0.22)"
                          stroke="#ff6b1a"
                          strokeWidth={1}
                        />
                      );
                    }
                    const yTop = mapY(sh.y0);
                    const topY = Math.min(yTop, yBase);
                    const rectH = Math.abs(yBase - yTop);
                    return (
                      <rect
                        key={idx}
                        x={Math.min(x0s, x1s)}
                        y={topY}
                        width={Math.max(1, Math.abs(x1s - x0s))}
                        height={rectH}
                        fill="rgba(255,107,26,0.22)"
                        stroke="#ff6b1a"
                        strokeWidth={1}
                      />
                    );
                  })}

                {/* Accumulated area F(x) curve */}
                {areaCurvePath && (
                  <path d={areaCurvePath} fill="none" stroke="#16a34a" strokeDasharray="5 3" strokeWidth={2} />
                )}

                {/* Stacked derivative f'(x) curve */}
                {derivCurvePath && (
                  <path d={derivCurvePath} fill="none" stroke="#0284c7" strokeDasharray="4 3" strokeWidth={1.8} />
                )}

                {/* Main f(x) curve */}
                <path d={mainCurvePath} fill="none" stroke="var(--ink)" strokeWidth={2.5} />

                {/* Limits LHL / RHL arrows & hole marker */}
                {activeTab === 'limits' && (
                  <g>
                    <line
                      x1={mapX(pointA)}
                      y1={padT}
                      x2={mapX(pointA)}
                      y2={H - padB}
                      stroke="#ff6b1a"
                      strokeDasharray="4 3"
                      strokeWidth={1.3}
                    />
                    {Number.isFinite(lhlVal) && (
                      <circle cx={mapX(pointA - 0.14 * limitZoom)} cy={mapY(activeFn.fn(pointA - 0.14 * limitZoom))} r={5.5} fill="#0284c7" />
                    )}
                    {Number.isFinite(rhlVal) && (
                      <circle cx={mapX(pointA + 0.14 * limitZoom)} cy={mapY(activeFn.fn(pointA + 0.14 * limitZoom))} r={5.5} fill="#ff6b1a" />
                    )}
                    {Number.isFinite(limitApprox) && !Number.isFinite(fa) && (
                      <circle cx={mapX(pointA)} cy={mapY(limitApprox)} r={6.5} fill="var(--card)" stroke="#16a34a" strokeWidth={2.5} />
                    )}
                  </g>
                )}

                {/* Derivative Tangent & Secant lines */}
                {activeTab === 'derivative' && Number.isFinite(fa) && (
                  <g>
                    {showSecant && Number.isFinite(fh) && Number.isFinite(secantSlope) && (
                      <>
                        <line
                          x1={mapX(pointA - 1.5)}
                          y1={mapY(fa - 1.5 * secantSlope)}
                          x2={mapX(pointA + hStep + 1.5)}
                          y2={mapY(fa + (hStep + 1.5) * secantSlope)}
                          stroke="#eab308"
                          strokeWidth={1.8}
                          strokeDasharray="5 3"
                        />
                        <circle cx={mapX(pointA + hStep)} cy={mapY(fh)} r={5} fill="#eab308" />
                      </>
                    )}
                    {showTangent && Number.isFinite(fPrime) && (
                      <line
                        x1={mapX(pointA - 2.2)}
                        y1={mapY(fa - 2.2 * fPrime)}
                        x2={mapX(pointA + 2.2)}
                        y2={mapY(fa + 2.2 * fPrime)}
                        stroke="#0284c7"
                        strokeWidth={2.2}
                      />
                    )}
                    <circle cx={mapX(pointA)} cy={mapY(fa)} r={7} fill="#ff6b1a" stroke="#fff" strokeWidth={2} />
                  </g>
                )}

                {/* X axis numeric labels */}
                <text x={mapX(xMin)} y={H - 10} fontSize="10" fill="var(--mute)">
                  {xMin.toFixed(1)}
                </text>
                <text x={mapX(pointA)} y={H - 10} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#ff6b1a">
                  a={pointA.toFixed(2)}
                </text>
                <text x={mapX(xMax)} y={H - 10} textAnchor="end" fontSize="10" fill="var(--mute)">
                  {xMax.toFixed(1)}
                </text>
              </svg>

              {/* Sliders */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between font-mono text-xs">
                    <span>Point a</span>
                    <span className="font-bold text-[var(--or)]">{pointA.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={activeFn.domain[0] + 0.2}
                    max={activeFn.domain[1] - 0.2}
                    step={0.05}
                    value={pointA}
                    onChange={(e) => setPointA(+e.target.value)}
                    className="w-full accent-[var(--or)]"
                  />
                </div>

                {activeTab === 'derivative' && (
                  <div>
                    <div className="flex justify-between font-mono text-xs">
                      <span>Secant step h</span>
                      <span className="font-bold text-[var(--or)]">{hStep.toFixed(3)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.01}
                      max={2.2}
                      step={0.01}
                      value={hStep}
                      onChange={(e) => {
                        setAnimatingH(false);
                        setHStep(+e.target.value);
                      }}
                      className="w-full accent-[var(--or)]"
                    />
                  </div>
                )}

                {activeTab === 'area' && (
                  <div>
                    <div className="flex justify-between font-mono text-xs">
                      <span>Slices n</span>
                      <span className="font-bold text-[var(--or)]">{rectCount}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={60}
                      step={1}
                      value={rectCount}
                      onChange={(e) => setRectCount(+e.target.value)}
                      className="w-full accent-[var(--or)]"
                    />
                  </div>
                )}

                {activeTab === 'limits' && (
                  <div>
                    <div className="flex justify-between font-mono text-xs">
                      <span>ε-Window Zoom</span>
                      <span className="font-bold text-[var(--or)]">{(1 / limitZoom).toFixed(1)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.08}
                      max={1.2}
                      step={0.04}
                      value={limitZoom}
                      onChange={(e) => setLimitZoom(+e.target.value)}
                      className="w-full accent-[var(--or)]"
                    />
                  </div>
                )}
              </div>

              {/* Limits Numerical Table */}
              {activeTab === 'limits' && (
                <div className="rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-[var(--ink)]">Convergence Table around a = {pointA.toFixed(2)}</span>
                    <span className="font-mono text-[var(--or)]">
                      {preset.discontinuityLabel || (limitExists ? `Limit ≈ ${limitApprox.toFixed(3)}` : 'LHL ≠ RHL')}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 font-mono text-[11px] tabular-nums text-[var(--mute)]">
                    <div className="font-bold">Δx</div>
                    <div className="font-bold text-sky-600">f(a − Δx)</div>
                    <div className="font-bold text-[var(--or)]">f(a + Δx)</div>
                    <div className="font-bold">|R − L|</div>
                    {limitRows.map((r) => (
                      <React.Fragment key={r.delta}>
                        <div>{r.delta}</div>
                        <div>{Number.isFinite(r.left) ? r.left.toFixed(4) : '∞'}</div>
                        <div>{Number.isFinite(r.right) ? r.right.toFixed(4) : '∞'}</div>
                        <div>
                          {Number.isFinite(r.left) && Number.isFinite(r.right)
                            ? Math.abs(r.right - r.left).toFixed(4)
                            : '—'}
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Dark LCD Readout */}
              <div className="chem-lcd p-3 text-center">
                {activeTab === 'derivative' && (
                  <>
                    <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                      TANGENT SLOPE f′(a)
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                      {Number.isFinite(fPrime) ? fPrime.toFixed(3) : 'Undefined'}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
                      Secant (h={hStep.toFixed(2)}) = {Number.isFinite(secantSlope) ? secantSlope.toFixed(3) : '—'} · f″(a) ={' '}
                      {Number.isFinite(fSecond) ? fSecond.toFixed(2) : '—'} (
                      {fSecond >= 0 ? 'Concave Up' : 'Concave Down'})
                    </div>
                  </>
                )}
                {activeTab === 'area' && (
                  <>
                    <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                      RIEMANN APPROXIMATION ({riemannMethod.toUpperCase()} · n={rectCount})
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                      {riemannData.approx.toFixed(3)}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
                      Exact ∫ = {riemannData.exact.toFixed(3)} · Error {riemannData.errPct.toFixed(2)}%
                    </div>
                  </>
                )}
                {activeTab === 'limits' && (
                  <>
                    <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                      TWO-SIDED LIMIT AT a = {pointA.toFixed(2)}
                    </div>
                    <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                      {limitExists ? limitApprox.toFixed(3) : 'Does Not Exist'}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
                      LHL = {Number.isFinite(lhlVal) ? lhlVal.toFixed(3) : '∞'} · RHL ={' '}
                      {Number.isFinite(rhlVal) ? rhlVal.toFixed(3) : '∞'}
                    </div>
                  </>
                )}
              </div>

              {/* Bottom Action Bar */}
              <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
                {activeTab === 'derivative' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (!animatingH && hStep <= 0.05) setHStep(1.8);
                        setAnimatingH((v) => !v);
                      }}
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
                        animatingH ? 'slate-btn-or' : 'slate-btn-inv'
                      }`}
                    >
                      {animatingH ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {animatingH ? 'Pause h → 0' : 'Animate h → 0'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowTangent((v) => !v)}
                      className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                        showTangent ? 'slate-btn-or' : 'chem-stage-btn'
                      }`}
                    >
                      Tangent
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSecant((v) => !v)}
                      className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                        showSecant ? 'slate-btn-or' : 'chem-stage-btn'
                      }`}
                    >
                      Secant
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDerivCurve((v) => !v)}
                      className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                        showDerivCurve ? 'slate-btn-inv' : 'chem-stage-btn'
                      }`}
                    >
                      Plot f′(x)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowConcavity((v) => !v)}
                      className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                        showConcavity ? 'slate-btn-inv' : 'chem-stage-btn'
                      }`}
                    >
                      Concavity f″
                    </button>
                  </>
                )}

                {activeTab === 'area' && (
                  <>
                    {(
                      [
                        { id: 'left', label: 'Left Sum' },
                        { id: 'right', label: 'Right Sum' },
                        { id: 'mid', label: 'Midpoint' },
                        { id: 'trap', label: 'Trapezoid' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setRiemannMethod(m.id)}
                        className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                          riemannMethod === m.id ? 'slate-btn-inv' : 'chem-stage-btn'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowAreaCurve((v) => !v)}
                      className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                        showAreaCurve ? 'slate-btn-or' : 'chem-stage-btn'
                      }`}
                    >
                      F(x) Area Curve
                    </button>
                  </>
                )}

                {activeTab === 'limits' && (
                  <>
                    {[1.0, 0.35, 0.1].map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setLimitZoom(z)}
                        className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                          Math.abs(limitZoom - z) < 0.04 ? 'slate-btn-inv' : 'chem-stage-btn'
                        }`}
                      >
                        Zoom {(1 / z).toFixed(1)}×
                      </button>
                    ))}
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Panel: Observation Table + Verify + Viva */}
        <div className="flex flex-col gap-4">
          <ObservationTableCard
            locale={locale}
            note="Record observations across values of a, h, or n and export to Practical Records."
            headers={tableHeaders}
            rows={rows}
            onRecord={handleRecord}
            onUndo={() => setRows((prev) => prev.slice(0, -1))}
            onClear={() => setRows([])}
            onExportCsv={() => exportObservationCsv(`math-lab-${activeTab}.csv`, tableHeaders, rows)}
            onSavePractical={handleSavePractical}
            savingPractical={savingPractical}
          />

          <VerifyResultCard
            locale={locale}
            title={
              activeTab === 'geometry'
                ? `Verify ${geoSnapshot.metricLabel}`
                : activeTab === 'limits'
                ? `Verify lim(x→${pointA.toFixed(1)}) f(x)`
                : activeTab === 'derivative'
                ? `Verify Slope f′(${pointA.toFixed(1)})`
                : `Verify Exact Integral ∫ f(x) dx`
            }
            placeholder={
              activeTab === 'geometry'
                ? 'Enter numeric area / c / e'
                : activeTab === 'limits'
                ? 'Enter limit value'
                : activeTab === 'derivative'
                ? "Enter exact f'(a)"
                : 'Enter exact integral area'
            }
            formulaHint={
              activeTab === 'geometry'
                ? 'Triangle Area = ½|x₁(y₂−y₃)+x₂(y₃−y₁)+x₃(y₁−y₂)| · Inscribed θ = ½ Central 2θ'
                : activeFn.hint
            }
            value={verifyInput}
            onChange={setVerifyInput}
            onCheck={handleCheckVerify}
            feedback={verifyFeedback}
          />

          <VivaAndNoviCard
            locale={locale}
            vivaItems={MATH_VIVA[activeTab]}
            onAskNovi={handleAskNovi}
          />
        </div>
      </div>
    </div>
  );
};
