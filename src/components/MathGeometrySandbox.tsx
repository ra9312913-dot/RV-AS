import React, { useMemo, useRef, useState } from 'react';
import { Circle as CircleIcon, Compass, Move, Plus, RotateCcw, Triangle } from 'lucide-react';

export interface GeoPoint {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface GeoSegment {
  a: string;
  b: string;
  color?: string;
}

export interface GeoSnapshot {
  mode: string;
  metricLabel: string;
  metricValue: string;
  detail: string;
  row: string[];
}

interface MathGeometrySandboxProps {
  onSnapshotChange: (snap: GeoSnapshot) => void;
}

type GeoMode = 'triangle' | 'circle' | 'pythagoras' | 'conics';
type ConicKind = 'parabola' | 'ellipse' | 'hyperbola';

const INITIAL_TRI: GeoPoint[] = [
  { id: 'A', label: 'A', x: -3, y: -2 },
  { id: 'B', label: 'B', x: 4, y: -2 },
  { id: 'C', label: 'C', x: 1, y: 3.5 },
];

function dist(p: { x: number; y: number }, q: { x: number; y: number }) {
  return Math.hypot(p.x - q.x, p.y - q.y);
}

function angleDeg(p: { x: number; y: number }, vertex: { x: number; y: number }, q: { x: number; y: number }) {
  const ux = p.x - vertex.x;
  const uy = p.y - vertex.y;
  const vx = q.x - vertex.x;
  const vy = q.y - vertex.y;
  const denom = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (denom < 1e-8) return 0;
  const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / denom));
  return (Math.acos(cos) * 180) / Math.PI;
}

function computeCircumcentre(A: GeoPoint, B: GeoPoint, C: GeoPoint) {
  const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
  if (Math.abs(d) < 1e-6) return null;
  const a2 = A.x * A.x + A.y * A.y;
  const b2 = B.x * B.x + B.y * B.y;
  const c2 = C.x * C.x + C.y * C.y;
  const ux = (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d;
  const uy = (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d;
  return { x: ux, y: uy, r: dist({ x: ux, y: uy }, A) };
}

function computeIncentre(A: GeoPoint, B: GeoPoint, C: GeoPoint) {
  const a = dist(B, C);
  const b = dist(A, C);
  const c = dist(A, B);
  const p = a + b + c;
  if (p < 1e-6) return null;
  const ix = (a * A.x + b * B.x + c * C.x) / p;
  const iy = (a * A.y + b * B.y + c * C.y) / p;
  const s = p / 2;
  const area = Math.abs((A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y)) / 2);
  return { x: ix, y: iy, r: area / s };
}

export const MathGeometrySandbox: React.FC<MathGeometrySandboxProps> = ({ onSnapshotChange }) => {
  const [geoMode, setGeoMode] = useState<GeoMode>('triangle');
  const [points, setPoints] = useState<GeoPoint[]>(INITIAL_TRI);
  const [extraPoints, setExtraPoints] = useState<GeoPoint[]>([]);
  const [snapGrid, setSnapGrid] = useState<boolean>(true);
  const [showCentres, setShowCentres] = useState<boolean>(true);
  const [showEuler, setShowEuler] = useState<boolean>(true);
  const [addPointTool, setAddPointTool] = useState<boolean>(false);

  // Circle theorem state (center + radius point + angle point on circumference)
  const [circleRadius, setCircleRadius] = useState<number>(4.0);
  const [chordAngleDeg, setChordAngleDeg] = useState<number>(110);
  const [inscribedAnglePosDeg, setInscribedAnglePosDeg] = useState<number>(75);

  // Pythagoras slider
  const [pythA, setPythA] = useState<number>(3.0);
  const [pythB, setPythB] = useState<number>(4.0);

  // Conics state
  const [conicKind, setConicKind] = useState<ConicKind>('ellipse');
  const [conicParamA, setConicParamA] = useState<number>(4.2);
  const [conicParamB, setConicParamB] = useState<number>(2.8);

  const draggingIdRef = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const W = 600;
  const H = 310;
  const scale = 30; // 30px per world unit => x:[-10, 10], y:[-5.1, 5.1]
  const toSvgX = (x: number) => W / 2 + x * scale;
  const toSvgY = (y: number) => H / 2 - y * scale;
  const toWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * W;
    const sy = ((clientY - rect.top) / rect.height) * H;
    let x = (sx - W / 2) / scale;
    let y = (H / 2 - sy) / scale;
    if (snapGrid) {
      x = Math.round(x * 2) / 2;
      y = Math.round(y * 2) / 2;
    }
    return {
      x: Math.max(-9.2, Math.min(9.2, +x.toFixed(2))),
      y: Math.max(-4.6, Math.min(4.6, +y.toFixed(2))),
    };
  };

  const triMetrics = useMemo(() => {
    const [A, B, C] = points;
    const a = dist(B, C);
    const b = dist(A, C);
    const c = dist(A, B);
    const angA = angleDeg(B, A, C);
    const angB = angleDeg(A, B, C);
    const angC = angleDeg(A, C, B);
    const area = Math.abs((A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y)) / 2);
    const perimeter = a + b + c;
    const G = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    const O = computeCircumcentre(A, B, C);
    const I = computeIncentre(A, B, C);
    // Euler relation: H = 3G - 2O
    const Hpt = O ? { x: 3 * G.x - 2 * O.x, y: 3 * G.y - 2 * O.y } : null;
    return { a, b, c, angA, angB, angC, area, perimeter, G, O, I, Hpt };
  }, [points]);

  // Publish live metrics to parent card LCD / Observation Table
  React.useEffect(() => {
    if (geoMode === 'triangle') {
      onSnapshotChange({
        mode: 'Triangle Construction',
        metricLabel: 'AREA & CENTRES',
        metricValue: `${triMetrics.area.toFixed(2)} u²`,
        detail: `∠A=${triMetrics.angA.toFixed(1)}° · ∠B=${triMetrics.angB.toFixed(1)}° · ∠C=${triMetrics.angC.toFixed(1)}° (Sum 180°)`,
        row: [
          `G(${triMetrics.G.x.toFixed(1)}, ${triMetrics.G.y.toFixed(1)})`,
          `${triMetrics.perimeter.toFixed(2)} u`,
          `${triMetrics.area.toFixed(2)} u²`,
        ],
      });
    } else if (geoMode === 'circle') {
      const central = chordAngleDeg;
      const inscribed = chordAngleDeg / 2;
      const area = Math.PI * circleRadius * circleRadius;
      onSnapshotChange({
        mode: 'Circle Angle Theorem',
        metricLabel: 'INSCRIBED vs CENTRAL',
        metricValue: `${inscribed.toFixed(1)}° = ½×${central.toFixed(0)}°`,
        detail: `Area = ${area.toFixed(2)} u² · Circumference = ${(2 * Math.PI * circleRadius).toFixed(2)} u`,
        row: [`r=${circleRadius.toFixed(1)}`, `${central.toFixed(0)}°`, `${inscribed.toFixed(1)}°`],
      });
    } else if (geoMode === 'pythagoras') {
      const c = Math.hypot(pythA, pythB);
      onSnapshotChange({
        mode: 'Pythagoras Proof',
        metricLabel: 'HYPOTENUSE c = √(a² + b²)',
        metricValue: `${c.toFixed(3)} u`,
        detail: `a² (${(pythA * pythA).toFixed(2)}) + b² (${(pythB * pythB).toFixed(2)}) = c² (${(c * c).toFixed(2)})`,
        row: [`a=${pythA.toFixed(1)}, b=${pythB.toFixed(1)}`, `c=${c.toFixed(2)}`, `${(c * c).toFixed(2)}`],
      });
    } else {
      const a = conicParamA;
      const b = conicParamB;
      const ecc =
        conicKind === 'parabola'
          ? 1
          : conicKind === 'ellipse'
          ? Math.sqrt(Math.max(0, 1 - (Math.min(a, b) ** 2) / (Math.max(a, b) ** 2)))
          : Math.sqrt(1 + (b * b) / (a * a));
      onSnapshotChange({
        mode: `Conic: ${conicKind}`,
        metricLabel: 'ECCENTRICITY e',
        metricValue: ecc.toFixed(3),
        detail:
          conicKind === 'parabola'
            ? `Focus F(${(a / 2).toFixed(2)}, 0) · Directrix x = -${(a / 2).toFixed(2)}`
            : conicKind === 'ellipse'
            ? `a=${a.toFixed(1)}, b=${b.toFixed(1)} · Foci (±${Math.sqrt(Math.abs(a * a - b * b)).toFixed(2)}, 0)`
            : `a=${a.toFixed(1)}, b=${b.toFixed(1)} · Asymptotes y = ±${(b / a).toFixed(2)}x`,
        row: [conicKind, `a=${a.toFixed(1)}, b=${b.toFixed(1)}`, `e=${ecc.toFixed(3)}`],
      });
    }
  }, [geoMode, triMetrics, circleRadius, chordAngleDeg, pythA, pythB, conicKind, conicParamA, conicParamB, onSnapshotChange]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const w = toWorld(e.clientX, e.clientY);
    if (geoMode === 'triangle') {
      // Check vertex hit within 0.65 world units
      const all = [...points, ...extraPoints];
      const hit = all.find((p) => dist(p, w) < 0.72);
      if (hit) {
        draggingIdRef.current = hit.id;
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
      if (addPointTool && extraPoints.length < 6) {
        const label = String.fromCharCode(68 + extraPoints.length); // D, E, F...
        setExtraPoints((prev) => [...prev, { id: label, label, x: w.x, y: w.y }]);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingIdRef.current) return;
    const w = toWorld(e.clientX, e.clientY);
    const id = draggingIdRef.current;
    if (['A', 'B', 'C'].includes(id)) {
      setPoints((prev) => prev.map((p) => (p.id === id ? { ...p, x: w.x, y: w.y } : p)));
    } else {
      setExtraPoints((prev) => prev.map((p) => (p.id === id ? { ...p, x: w.x, y: w.y } : p)));
    }
  };

  const handlePointerUp = () => {
    draggingIdRef.current = null;
  };

  const resetSandbox = () => {
    setPoints(INITIAL_TRI);
    setExtraPoints([]);
    setCircleRadius(4.0);
    setChordAngleDeg(110);
    setPythA(3.0);
    setPythB(4.0);
    setConicParamA(4.2);
    setConicParamB(2.8);
  };

  // Circle theorem coordinates
  const rad1 = ((-90 - chordAngleDeg / 2) * Math.PI) / 180;
  const rad2 = ((-90 + chordAngleDeg / 2) * Math.PI) / 180;
  const radP = ((inscribedAnglePosDeg - 180) * Math.PI) / 180;
  const pCircle1 = { x: circleRadius * Math.cos(rad1), y: circleRadius * Math.sin(rad1) };
  const pCircle2 = { x: circleRadius * Math.cos(rad2), y: circleRadius * Math.sin(rad2) };
  const pCircleP = { x: circleRadius * Math.cos(radP), y: circleRadius * Math.sin(radP) };

  // Conic path generator
  const conicPaths = useMemo(() => {
    if (geoMode !== 'conics') return [];
    const a = conicParamA;
    const b = conicParamB;
    if (conicKind === 'parabola') {
      const pts: string[] = [];
      for (let t = -4.3; t <= 4.35; t += 0.15) {
        const x = (t * t) / (2 * a) - 3;
        const y = t;
        pts.push(`${pts.length === 0 ? 'M' : 'L'}${toSvgX(x).toFixed(1)},${toSvgY(y).toFixed(1)}`);
      }
      return [pts.join(' ')];
    }
    if (conicKind === 'ellipse') {
      const pts: string[] = [];
      for (let i = 0; i <= 72; i++) {
        const th = (i / 72) * Math.PI * 2;
        pts.push(`${i === 0 ? 'M' : 'L'}${toSvgX(a * Math.cos(th)).toFixed(1)},${toSvgY(b * Math.sin(th)).toFixed(1)}`);
      }
      return [pts.join(' ') + ' Z'];
    }
    // Hyperbola branches
    const rightPts: string[] = [];
    const leftPts: string[] = [];
    for (let t = -1.45; t <= 1.46; t += 0.08) {
      const xr = a * Math.cosh(t);
      const yr = b * Math.sinh(t);
      rightPts.push(`${rightPts.length === 0 ? 'M' : 'L'}${toSvgX(xr).toFixed(1)},${toSvgY(yr).toFixed(1)}`);
      leftPts.push(`${leftPts.length === 0 ? 'M' : 'L'}${toSvgX(-xr).toFixed(1)},${toSvgY(yr).toFixed(1)}`);
    }
    return [rightPts.join(' '), leftPts.join(' ')];
  }, [geoMode, conicKind, conicParamA, conicParamB]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'triangle', label: 'Triangle Centres', icon: Triangle },
              { id: 'circle', label: 'Circle Theorem', icon: CircleIcon },
              { id: 'pythagoras', label: 'Pythagoras', icon: Compass },
              { id: 'conics', label: 'Conic Sections', icon: Move },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setGeoMode(item.id)}
                className={`flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition whitespace-nowrap ${
                  geoMode === item.id ? 'slate-btn-inv' : 'chem-stage-btn'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[var(--or)]" />
                {item.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={resetSandbox}
          className="chem-stage-btn flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-full touch-none select-none rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]"
      >
        {/* Coordinate grid */}
        {Array.from({ length: 21 }, (_, i) => i - 10).map((gx) => (
          <line
            key={`gx-${gx}`}
            x1={toSvgX(gx)}
            y1={0}
            x2={toSvgX(gx)}
            y2={H}
            stroke={gx === 0 ? 'rgba(100,116,139,0.55)' : 'rgba(100,116,139,0.14)'}
            strokeWidth={gx === 0 ? 1.5 : 0.8}
          />
        ))}
        {Array.from({ length: 11 }, (_, i) => i - 5).map((gy) => (
          <line
            key={`gy-${gy}`}
            x1={0}
            y1={toSvgY(gy)}
            x2={W}
            y2={toSvgY(gy)}
            stroke={gy === 0 ? 'rgba(100,116,139,0.55)' : 'rgba(100,116,139,0.14)'}
            strokeWidth={gy === 0 ? 1.5 : 0.8}
          />
        ))}

        {/* Mode 1: Interactive Triangle & Centres */}
        {geoMode === 'triangle' && (
          <g>
            {/* Circumcircle */}
            {showCentres && triMetrics.O && triMetrics.O.r < 12 && (
              <circle
                cx={toSvgX(triMetrics.O.x)}
                cy={toSvgY(triMetrics.O.y)}
                r={triMetrics.O.r * scale}
                fill="none"
                stroke="#0284c7"
                strokeDasharray="4 3"
                strokeOpacity={0.45}
                strokeWidth={1.3}
              />
            )}
            {/* Incircle */}
            {showCentres && triMetrics.I && triMetrics.I.r > 0.1 && (
              <circle
                cx={toSvgX(triMetrics.I.x)}
                cy={toSvgY(triMetrics.I.y)}
                r={triMetrics.I.r * scale}
                fill="none"
                stroke="#16a34a"
                strokeDasharray="3 3"
                strokeOpacity={0.5}
                strokeWidth={1.3}
              />
            )}

            {/* Triangle fill & sides */}
            <polygon
              points={points.map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`).join(' ')}
              fill="rgba(255,107,26,0.12)"
              stroke="#ff6b1a"
              strokeWidth={2.5}
            />

            {/* Euler Line connecting O, G, H */}
            {showCentres && showEuler && triMetrics.O && triMetrics.Hpt && (
              <line
                x1={toSvgX(triMetrics.O.x)}
                y1={toSvgY(triMetrics.O.y)}
                x2={toSvgX(triMetrics.Hpt.x)}
                y2={toSvgY(triMetrics.Hpt.y)}
                stroke="#7c3aed"
                strokeWidth={1.8}
                strokeDasharray="5 3"
              />
            )}

            {/* Side lengths */}
            {[
              [points[0], points[1], triMetrics.c],
              [points[1], points[2], triMetrics.a],
              [points[2], points[0], triMetrics.b],
            ].map(([p1, p2, len], idx) => {
              const pt1 = p1 as GeoPoint;
              const pt2 = p2 as GeoPoint;
              return (
                <text
                  key={idx}
                  x={(toSvgX(pt1.x) + toSvgX(pt2.x)) / 2}
                  y={(toSvgY(pt1.y) + toSvgY(pt2.y)) / 2 - 6}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="var(--chem-stage-ink)"
                >
                  {(len as number).toFixed(1)}
                </text>
              );
            })}

            {/* Centres Markers */}
            {showCentres && (
              <g>
                <circle cx={toSvgX(triMetrics.G.x)} cy={toSvgY(triMetrics.G.y)} r={4.5} fill="#ff6b1a" />
                <text x={toSvgX(triMetrics.G.x) + 7} y={toSvgY(triMetrics.G.y) - 4} fontSize="10" fontWeight="700" fill="#ff6b1a">G</text>
                {triMetrics.O && (
                  <>
                    <circle cx={toSvgX(triMetrics.O.x)} cy={toSvgY(triMetrics.O.y)} r={4.5} fill="#0284c7" />
                    <text x={toSvgX(triMetrics.O.x) + 7} y={toSvgY(triMetrics.O.y) - 4} fontSize="10" fontWeight="700" fill="#0284c7">O</text>
                  </>
                )}
                {triMetrics.Hpt && (
                  <>
                    <circle cx={toSvgX(triMetrics.Hpt.x)} cy={toSvgY(triMetrics.Hpt.y)} r={4.5} fill="#7c3aed" />
                    <text x={toSvgX(triMetrics.Hpt.x) + 7} y={toSvgY(triMetrics.Hpt.y) - 4} fontSize="10" fontWeight="700" fill="#7c3aed">H</text>
                  </>
                )}
                {triMetrics.I && (
                  <>
                    <circle cx={toSvgX(triMetrics.I.x)} cy={toSvgY(triMetrics.I.y)} r={4} fill="#16a34a" />
                    <text x={toSvgX(triMetrics.I.x) + 7} y={toSvgY(triMetrics.I.y) + 10} fontSize="10" fontWeight="700" fill="#16a34a">I</text>
                  </>
                )}
              </g>
            )}

            {/* Draggable Vertices A, B, C + optional D, E */}
            {[...points, ...extraPoints].map((p) => (
              <g key={p.id} style={{ cursor: 'grab' }}>
                <circle cx={toSvgX(p.x)} cy={toSvgY(p.y)} r={12} fill="rgba(255,107,26,0.16)" />
                <circle cx={toSvgX(p.x)} cy={toSvgY(p.y)} r={6.5} fill="#0d0d0d" stroke="#ff6b1a" strokeWidth={2} />
                <text
                  x={toSvgX(p.x) + 10}
                  y={toSvgY(p.y) - 8}
                  fontSize="11"
                  fontWeight="700"
                  fill="var(--chem-stage-ink)"
                >
                  {p.label}({p.x},{p.y})
                </text>
              </g>
            ))}
          </g>
        )}

        {/* Mode 2: Circle Angle Theorem */}
        {geoMode === 'circle' && (
          <g>
            <circle
              cx={toSvgX(0)}
              cy={toSvgY(0)}
              r={circleRadius * scale}
              fill="rgba(2,132,199,0.06)"
              stroke="#0284c7"
              strokeWidth={2}
            />
            <polygon
              points={`${toSvgX(0)},${toSvgY(0)} ${toSvgX(pCircle1.x)},${toSvgY(pCircle1.y)} ${toSvgX(pCircle2.x)},${toSvgY(pCircle2.y)}`}
              fill="rgba(255,107,26,0.16)"
              stroke="#ff6b1a"
              strokeWidth={2}
            />
            <polygon
              points={`${toSvgX(pCircleP.x)},${toSvgY(pCircleP.y)} ${toSvgX(pCircle1.x)},${toSvgY(pCircle1.y)} ${toSvgX(pCircle2.x)},${toSvgY(pCircle2.y)}`}
              fill="rgba(22,163,74,0.12)"
              stroke="#16a34a"
              strokeWidth={2}
            />
            <circle cx={toSvgX(0)} cy={toSvgY(0)} r={5} fill="#ff6b1a" />
            <circle cx={toSvgX(pCircle1.x)} cy={toSvgY(pCircle1.y)} r={5.5} fill="#0d0d0d" />
            <circle cx={toSvgX(pCircle2.x)} cy={toSvgY(pCircle2.y)} r={5.5} fill="#0d0d0d" />
            <circle cx={toSvgX(pCircleP.x)} cy={toSvgY(pCircleP.y)} r={6} fill="#16a34a" />
            <text x={toSvgX(0) + 8} y={toSvgY(0) + 14} fontSize="11" fontWeight="700" fill="#ff6b1a">
              2θ = {chordAngleDeg}°
            </text>
            <text x={toSvgX(pCircleP.x) + 8} y={toSvgY(pCircleP.y) - 6} fontSize="11" fontWeight="700" fill="#16a34a">
              θ = {(chordAngleDeg / 2).toFixed(1)}°
            </text>
          </g>
        )}

        {/* Mode 3: Visual Pythagoras Proof */}
        {geoMode === 'pythagoras' && (() => {
          const x0 = -2.0;
          const y0 = -1.8;
          const pxA = pythA * 24;
          const pxB = pythB * 24;
          const sx0 = toSvgX(x0);
          const sy0 = toSvgY(y0);
          const sx1 = sx0 + pxB;
          const sy1 = sy0;
          const sx2 = sx0;
          const sy2 = sy0 - pxA;
          return (
            <g>
              {/* Square on vertical side a */}
              <rect x={sx0 - pxA} y={sy2} width={pxA} height={pxA} fill="rgba(255,107,26,0.22)" stroke="#ff6b1a" strokeWidth={1.8} />
              <text x={sx0 - pxA / 2} y={sy2 + pxA / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#ff6b1a">
                a² = {(pythA * pythA).toFixed(1)}
              </text>
              {/* Square on horizontal side b */}
              <rect x={sx0} y={sy0} width={pxB} height={pxB} fill="rgba(2,132,199,0.2)" stroke="#0284c7" strokeWidth={1.8} />
              <text x={sx0 + pxB / 2} y={sy0 + Math.min(48, pxB / 2)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0284c7">
                b² = {(pythB * pythB).toFixed(1)}
              </text>
              {/* Right Triangle */}
              <polygon
                points={`${sx0},${sy0} ${sx1},${sy1} ${sx2},${sy2}`}
                fill="rgba(16,185,129,0.2)"
                stroke="#0f766e"
                strokeWidth={2.5}
              />
              <text x={(sx1 + sx2) / 2 + 16} y={(sy1 + sy2) / 2 - 8} fontSize="12" fontWeight="700" fill="#0f766e">
                c = {Math.hypot(pythA, pythB).toFixed(2)} (c² = {(pythA * pythA + pythB * pythB).toFixed(1)})
              </text>
            </g>
          );
        })()}

        {/* Mode 4: Conic Sections */}
        {geoMode === 'conics' && (
          <g>
            {conicPaths.map((d, idx) => (
              <path key={idx} d={d} fill="none" stroke="#ff6b1a" strokeWidth={2.6} />
            ))}
            {conicKind === 'parabola' && (
              <>
                <line
                  x1={toSvgX(-3 - conicParamA / 2)}
                  y1={10}
                  x2={toSvgX(-3 - conicParamA / 2)}
                  y2={H - 10}
                  stroke="#0284c7"
                  strokeDasharray="5 3"
                  strokeWidth={1.6}
                />
                <circle cx={toSvgX(-3 + conicParamA / 2)} cy={toSvgY(0)} r={5.5} fill="#0284c7" />
                <text x={toSvgX(-3 + conicParamA / 2) + 8} y={toSvgY(0) - 8} fontSize="11" fontWeight="700" fill="#0284c7">
                  Focus F
                </text>
              </>
            )}
            {conicKind === 'ellipse' && (() => {
              const f = Math.sqrt(Math.abs(conicParamA ** 2 - conicParamB ** 2));
              return (
                <>
                  <circle cx={toSvgX(f)} cy={toSvgY(0)} r={5} fill="#0284c7" />
                  <circle cx={toSvgX(-f)} cy={toSvgY(0)} r={5} fill="#0284c7" />
                  <text x={toSvgX(f) + 6} y={toSvgY(0) - 6} fontSize="10" fontWeight="700" fill="#0284c7">F₁</text>
                  <text x={toSvgX(-f) - 16} y={toSvgY(0) - 6} fontSize="10" fontWeight="700" fill="#0284c7">F₂</text>
                </>
              );
            })()}
          </g>
        )}
      </svg>

      {/* Mode-specific Controls */}
      {geoMode === 'triangle' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSnapGrid((v) => !v)}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${snapGrid ? 'slate-btn-or' : 'chem-stage-btn'}`}
          >
            Snap Grid: {snapGrid ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => setShowCentres((v) => !v)}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${showCentres ? 'slate-btn-inv' : 'chem-stage-btn'}`}
          >
            Centres (G, O, H, I)
          </button>
          <button
            type="button"
            onClick={() => setShowEuler((v) => !v)}
            className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${showEuler ? 'slate-btn-inv' : 'chem-stage-btn'}`}
          >
            Euler Line
          </button>
          <button
            type="button"
            onClick={() => setAddPointTool((v) => !v)}
            className={`flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold ${addPointTool ? 'slate-btn-or' : 'chem-stage-btn'}`}
          >
            <Plus className="h-3.5 w-3.5" />
            {addPointTool ? 'Tap Grid to Drop Point' : 'Add Point'}
          </button>
        </div>
      )}

      {geoMode === 'circle' && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span>Radius r</span>
              <span className="font-bold text-[var(--or)]">{circleRadius.toFixed(1)}</span>
            </div>
            <input type="range" min={1.5} max={4.4} step={0.1} value={circleRadius} onChange={(e) => setCircleRadius(+e.target.value)} className="w-full accent-[var(--or)]" />
          </div>
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span>Central Angle 2θ</span>
              <span className="font-bold text-[var(--or)]">{chordAngleDeg}°</span>
            </div>
            <input type="range" min={30} max={165} step={5} value={chordAngleDeg} onChange={(e) => setChordAngleDeg(+e.target.value)} className="w-full accent-[var(--or)]" />
          </div>
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span>Vertex P Arc</span>
              <span className="font-bold text-[var(--or)]">{inscribedAnglePosDeg}°</span>
            </div>
            <input type="range" min={15} max={165} step={5} value={inscribedAnglePosDeg} onChange={(e) => setInscribedAnglePosDeg(+e.target.value)} className="w-full accent-[var(--or)]" />
          </div>
        </div>
      )}

      {geoMode === 'pythagoras' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span>Side a</span>
              <span className="font-bold text-[var(--or)]">{pythA.toFixed(1)}</span>
            </div>
            <input type="range" min={1.5} max={4.2} step={0.1} value={pythA} onChange={(e) => setPythA(+e.target.value)} className="w-full accent-[var(--or)]" />
          </div>
          <div>
            <div className="flex justify-between font-mono text-xs">
              <span>Side b</span>
              <span className="font-bold text-[var(--or)]">{pythB.toFixed(1)}</span>
            </div>
            <input type="range" min={1.5} max={5.5} step={0.1} value={pythB} onChange={(e) => setPythB(+e.target.value)} className="w-full accent-[var(--or)]" />
          </div>
        </div>
      )}

      {geoMode === 'conics' && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(['parabola', 'ellipse', 'hyperbola'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setConicKind(k)}
                className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold capitalize ${conicKind === k ? 'slate-btn-or' : 'chem-stage-btn'}`}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex justify-between font-mono text-xs">
                <span>Parameter a</span>
                <span className="font-bold text-[var(--or)]">{conicParamA.toFixed(1)}</span>
              </div>
              <input type="range" min={1.2} max={7.5} step={0.1} value={conicParamA} onChange={(e) => setConicParamA(+e.target.value)} className="w-full accent-[var(--or)]" />
            </div>
            {conicKind !== 'parabola' && (
              <div>
                <div className="flex justify-between font-mono text-xs">
                  <span>Parameter b</span>
                  <span className="font-bold text-[var(--or)]">{conicParamB.toFixed(1)}</span>
                </div>
                <input type="range" min={1.0} max={4.2} step={0.1} value={conicParamB} onChange={(e) => setConicParamB(+e.target.value)} className="w-full accent-[var(--or)]" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
