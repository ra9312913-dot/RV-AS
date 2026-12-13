import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LabModuleProps, SubjectLabMeta } from '../types';

export const MATH_LAB_META: SubjectLabMeta = {
  id: 'math',
  shortLabel: 'Mathematics',
  fullLabel: 'Mathematics & Applied Mathematics',
  stream: 'Class 11–12 · Core & Applied Math',
  practicals: [
    {
      id: 'calculus',
      label: '2D/3D Calculus & Trig',
      classLevel: 'Class 11–12',
      aim: 'Explore function graphs, tangent slopes, definite integral areas, and 3D surfaces z = f(x, y).',
    },
    {
      id: 'conics',
      label: 'Conics & 3D Vectors',
      classLevel: 'Class 11–12',
      aim: 'Analyze parabola, ellipse, and hyperbola eccentricity, foci, directrix, and 3D direction cosines.',
    },
    {
      id: 'lpp',
      label: 'Linear Programming',
      classLevel: 'Class 12 Ch. 12',
      aim: 'Graph linear inequalities, shade the bounded feasible region, and find optimal corner vertices.',
    },
    {
      id: 'stats',
      label: 'Probability & Stats',
      classLevel: 'Class 12 & Applied',
      aim: 'Plot Binomial, Poisson, and Normal distributions with live mean, standard deviation, and tail area.',
    },
  ],
};

// Safe clean-room recursive-descent expression parser (supports x, y, pi, e, sin, cos, tan, abs, sqrt, ln, log, exp)
function evalMathExpr(expr: string, x: number, y = 0): number {
  const s = expr.replace(/\s+/g, '').toLowerCase();
  if (!s) return NaN;
  let pos = 0;

  const peek = () => s[pos] || '';
  const consume = (ch?: string) => {
    if (ch && s[pos] !== ch) throw new Error(`Expected ${ch}`);
    return s[pos++];
  };

  function parseExpr(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === '^') {
      consume('^');
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume('+');
      return parseUnary();
    }
    if (peek() === '-') {
      consume('-');
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume('(');
      const val = parseExpr();
      if (peek() === ')') consume(')');
      return val;
    }

    const numMatch = /^[0-9]*\.?[0-9]+/.exec(s.slice(pos));
    if (numMatch) {
      pos += numMatch[0].length;
      return parseFloat(numMatch[0]);
    }

    const idMatch = /^[a-z]+/.exec(s.slice(pos));
    if (idMatch) {
      const name = idMatch[0];
      pos += name.length;
      if (name === 'x') return x;
      if (name === 'y') return y;
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;

      if (peek() === '(') {
        consume('(');
        const arg = parseExpr();
        if (peek() === ')') consume(')');
        switch (name) {
          case 'sin':
            return Math.sin(arg);
          case 'cos':
            return Math.cos(arg);
          case 'tan':
            return Math.tan(arg);
          case 'abs':
            return Math.abs(arg);
          case 'sqrt':
            return arg < 0 ? NaN : Math.sqrt(arg);
          case 'ln':
          case 'log':
            return arg <= 0 ? NaN : Math.log(arg);
          case 'exp':
            return Math.exp(arg);
          default:
            return NaN;
        }
      }
    }
    throw new Error('Syntax error');
  }

  try {
    const res = parseExpr();
    return pos === s.length ? res : NaN;
  } catch {
    return NaN;
  }
}

function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function nCr(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  return factorial(n) / (factorial(r) * factorial(n - r));
}

function erfApprox(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

const FUNCTION_PRESETS = [
  { id: 'cubic', label: '0.2*x^3 - 1.5*x', expr: '0.2*x^3 - 1.5*x', surface: 'sin(x)*cos(y)' },
  { id: 'trig', label: '2*sin(x) + cos(2*x)', expr: '2*sin(x) + cos(2*x)', surface: 'cos(sqrt(x^2+y^2))' },
  { id: 'quad', label: '0.4*x^2 - 2', expr: '0.4*x^2 - 2', surface: '0.18*(x^2 - y^2)' },
  { id: 'gauss', label: '3*exp(-0.25*x^2)', expr: '3*exp(-0.25*x^2)', surface: '2.4*exp(-0.15*(x^2+y^2))' },
];

export const MathLabModule: React.FC<LabModuleProps> = ({
  activePracticalId,
  resetCounter,
  onUpdateInspector,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Calculus & 3D state
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [exprInput, setExprInput] = useState('0.2*x^3 - 1.5*x');
  const [surfaceExpr, setSurfaceExpr] = useState('sin(x)*cos(y)');
  const [x0, setX0] = useState(1.4);
  const [intA, setIntA] = useState(-1.5);
  const [intB, setIntB] = useState(2.5);
  const [yawDeg, setYawDeg] = useState(38);
  const [pitchDeg, setPitchDeg] = useState(26);

  // Conics & 3D vector state
  const [conicType, setConicType] = useState<'ellipse' | 'hyperbola' | 'parabola' | 'vector3d'>('ellipse');
  const [paramA, setParamA] = useState(4.5);
  const [paramB, setParamB] = useState(3.0);
  const [thetaDeg, setThetaDeg] = useState(42);
  const [vecX, setVecX] = useState(3);
  const [vecY, setVecY] = useState(4);
  const [vecZ, setVecZ] = useState(2.5);

  // LPP state
  const [objMode, setObjMode] = useState<'max' | 'min'>('max');
  const [c1, setC1] = useState(60);
  const [c2, setC2] = useState(45);
  const [r1A, setR1A] = useState(2);
  const [r1B, setR1B] = useState(1);
  const [r1C, setR1C] = useState(10);
  const [r2A, setR2A] = useState(1);
  const [r2B, setR2B] = useState(2);
  const [r2C, setR2C] = useState(8);

  // Statistics state
  const [distType, setDistType] = useState<'binomial' | 'poisson' | 'normal'>('binomial');
  const [binN, setBinN] = useState(10);
  const [binP, setBinP] = useState(0.45);
  const [poisLambda, setPoisLambda] = useState(3.6);
  const [normMu, setNormMu] = useState(50);
  const [normSigma, setNormSigma] = useState(10);
  const [cutoffVal, setCutoffVal] = useState(55);

  // Reset on parent button
  useEffect(() => {
    setViewMode('2d');
    setExprInput('0.2*x^3 - 1.5*x');
    setSurfaceExpr('sin(x)*cos(y)');
    setX0(1.4);
    setIntA(-1.5);
    setIntB(2.5);
    setYawDeg(38);
    setPitchDeg(26);
    setConicType('ellipse');
    setParamA(4.5);
    setParamB(3.0);
    setThetaDeg(42);
    setVecX(3);
    setVecY(4);
    setVecZ(2.5);
    setObjMode('max');
    setC1(60);
    setC2(45);
    setR1A(2);
    setR1B(1);
    setR1C(10);
    setR2A(1);
    setR2B(2);
    setR2C(8);
    setDistType('binomial');
    setBinN(10);
    setBinP(0.45);
    setPoisLambda(3.6);
    setNormMu(50);
    setNormSigma(10);
    setCutoffVal(55);
  }, [resetCounter]);

  // Derived calculations for Calculus
  const calcStats = useMemo(() => {
    const y0 = evalMathExpr(exprInput, x0);
    const h = 0.001;
    const fPlus = evalMathExpr(exprInput, x0 + h);
    const fMinus = evalMathExpr(exprInput, x0 - h);
    const f2Plus = evalMathExpr(exprInput, x0 + 2 * h);
    const dyDx = (fPlus - fMinus) / (2 * h);
    const d2yDx2 = (fPlus - 2 * y0 + fMinus) / (h * h);
    const _unused = f2Plus;
    void _unused;

    // Simpson's rule definite integral
    const lo = Math.min(intA, intB);
    const hi = Math.max(intA, intB);
    const steps = 60;
    const dx = (hi - lo) / steps;
    let sum = 0;
    for (let i = 0; i <= steps; i++) {
      const xi = lo + i * dx;
      const yi = evalMathExpr(exprInput, xi);
      if (!Number.isFinite(yi)) continue;
      const w = i === 0 || i === steps ? 1 : i % 2 === 1 ? 4 : 2;
      sum += w * yi;
    }
    const integral = ((intB >= intA ? 1 : -1) * (dx / 3)) * sum;
    return { y0, dyDx, d2yDx2, integral };
  }, [exprInput, x0, intA, intB]);

  // Derived calculations for LPP Feasible Polygon
  const lppSolution = useMemo(() => {
    // Half-planes: x >= 0, y >= 0, r1A*x + r1B*y <= r1C, r2A*x + r2B*y <= r2C
    const lines = [
      { a: -1, b: 0, c: 0 }, // x >= 0 => -x <= 0
      { a: 0, b: -1, c: 0 }, // y >= 0 => -y <= 0
      { a: r1A, b: r1B, c: r1C },
      { a: r2A, b: r2B, c: r2C },
    ];
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const l1 = lines[i];
        const l2 = lines[j];
        const det = l1.a * l2.b - l2.a * l1.b;
        if (Math.abs(det) < 1e-9) continue;
        const x = (l1.c * l2.b - l2.c * l1.b) / det;
        const y = (l1.a * l2.c - l2.a * l1.c) / det;
        if (x < -1e-6 || y < -1e-6) continue;
        const ok1 = r1A * x + r1B * y <= r1C + 1e-6;
        const ok2 = r2A * x + r2B * y <= r2C + 1e-6;
        if (ok1 && ok2) {
          const clampedX = Math.abs(x) < 1e-6 ? 0 : x;
          const clampedY = Math.abs(y) < 1e-6 ? 0 : y;
          if (!pts.some((p) => Math.hypot(p.x - clampedX, p.y - clampedY) < 1e-4)) {
            pts.push({ x: clampedX, y: clampedY });
          }
        }
      }
    }
    if (pts.length > 0) {
      const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
      const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;
      pts.sort((p1, p2) => Math.atan2(p1.y - cy, p1.x - cx) - Math.atan2(p2.y - cy, p2.x - cx));
    }
    const evaluated = pts.map((p) => ({
      ...p,
      z: c1 * p.x + c2 * p.y,
    }));
    const best =
      evaluated.length === 0
        ? null
        : evaluated.reduce((acc, cur) =>
            objMode === 'max' ? (cur.z > acc.z ? cur : acc) : cur.z < acc.z ? cur : acc
          );
    return { vertices: evaluated, best };
  }, [c1, c2, objMode, r1A, r1B, r1C, r2A, r2B, r2C]);

  // Derived Statistics metrics
  const statsSummary = useMemo(() => {
    if (distType === 'binomial') {
      const mean = binN * binP;
      const variance = binN * binP * (1 - binP);
      const sd = Math.sqrt(variance);
      const kMax = Math.min(binN, Math.max(0, Math.round(cutoffVal)));
      const bars = Array.from({ length: binN + 1 }, (_, k) => ({
        k,
        p: nCr(binN, k) * Math.pow(binP, k) * Math.pow(1 - binP, binN - k),
      }));
      const cdf = bars.filter((b) => b.k <= kMax).reduce((acc, b) => acc + b.p, 0);
      return { mean, variance, sd, cdf, bars, label: `P(X ≤ ${kMax})` };
    }
    if (distType === 'poisson') {
      const mean = poisLambda;
      const variance = poisLambda;
      const sd = Math.sqrt(poisLambda);
      const kMax = Math.min(18, Math.max(0, Math.round(cutoffVal)));
      const bars = Array.from({ length: 19 }, (_, k) => ({
        k,
        p: (Math.exp(-poisLambda) * Math.pow(poisLambda, k)) / factorial(k),
      }));
      const cdf = bars.filter((b) => b.k <= kMax).reduce((acc, b) => acc + b.p, 0);
      return { mean, variance, sd, cdf, bars, label: `P(X ≤ ${kMax})` };
    }
    const z = (cutoffVal - normMu) / Math.max(0.1, normSigma);
    const cdf = erfApprox(z);
    return {
      mean: normMu,
      variance: normSigma * normSigma,
      sd: normSigma,
      cdf,
      bars: [],
      label: `P(X ≤ ${cutoffVal.toFixed(1)}) [z=${z.toFixed(2)}]`,
    };
  }, [distType, binN, binP, poisLambda, normMu, normSigma, cutoffVal]);

  // Update right-hand Inspector whenever active data changes
  useEffect(() => {
    if (activePracticalId === 'calculus') {
      onUpdateInspector({
        observations: {
          title: viewMode === '2d' ? 'Derivative & Definite Integral Log' : '3D Surface Sample Grid',
          columns: viewMode === '2d' ? ['Metric', 'Value'] : ['Point (x, y)', 'z = f(x, y)'],
          rows:
            viewMode === '2d'
              ? [
                  ['f(x)', exprInput],
                  ['Point x₀', x0.toFixed(2)],
                  ['f(x₀)', Number.isFinite(calcStats.y0) ? calcStats.y0.toFixed(4) : 'Undefined'],
                  ['Tangent Slope f′(x₀)', Number.isFinite(calcStats.dyDx) ? calcStats.dyDx.toFixed(4) : 'Undefined'],
                  ['Curvature f″(x₀)', Number.isFinite(calcStats.d2yDx2) ? calcStats.d2yDx2.toFixed(4) : 'Undefined'],
                  [`∫[${intA.toFixed(1)}, ${intB.toFixed(1)}] f(x) dx`, calcStats.integral.toFixed(4)],
                ]
              : [
                  ['(0, 0)', evalMathExpr(surfaceExpr, 0, 0).toFixed(3)],
                  ['(1.5, 0)', evalMathExpr(surfaceExpr, 1.5, 0).toFixed(3)],
                  ['(0, 1.5)', evalMathExpr(surfaceExpr, 0, 1.5).toFixed(3)],
                  ['(1.5, 1.5)', evalMathExpr(surfaceExpr, 1.5, 1.5).toFixed(3)],
                  ['(-1.5, -1.5)', evalMathExpr(surfaceExpr, -1.5, -1.5).toFixed(3)],
                ],
        },
        summaryNote:
          viewMode === '2d'
            ? `At x₀ = ${x0.toFixed(2)}, tangent line equation: y = ${calcStats.dyDx.toFixed(2)}(x − ${x0.toFixed(2)}) + ${calcStats.y0.toFixed(2)}.`
            : `3D surface z = ${surfaceExpr} projected cleanly onto 2D wireframe lattice.`,
        formulas: [
          {
            title: 'First Derivative (Tangent Slope)',
            formula: 'f′(x₀) = lim(h→0) [f(x₀ + h) − f(x₀)] / h',
            explanation: 'Instantaneous rate of change and slope of the tangent line at (x₀, f(x₀)).',
          },
          {
            title: 'Definite Integral (Fundamental Theorem)',
            formula: '∫ₐᵇ f(x) dx = F(b) − F(a)',
            explanation: 'Net signed area bounded between y = f(x) and the x-axis over [a, b].',
          },
        ],
      });
    } else if (activePracticalId === 'conics') {
      const e =
        conicType === 'ellipse'
          ? Math.sqrt(Math.max(0, 1 - (Math.min(paramA, paramB) ** 2) / (Math.max(paramA, paramB) ** 2)))
          : conicType === 'hyperbola'
          ? Math.sqrt(1 + (paramB ** 2) / (paramA ** 2))
          : 1;
      const mag = Math.hypot(vecX, vecY, vecZ);
      onUpdateInspector({
        observations: {
          title: conicType === 'vector3d' ? '3D Vector & Direction Cosines' : 'Conic Section Parameters',
          columns: ['Property', 'Computed Value'],
          rows:
            conicType === 'vector3d'
              ? [
                  ['Vector r', `${vecX.toFixed(1)}î + ${vecY.toFixed(1)}ĵ + ${vecZ.toFixed(1)}k̂`],
                  ['Magnitude |r|', mag.toFixed(3)],
                  ['l = cos α', (vecX / (mag || 1)).toFixed(3)],
                  ['m = cos β', (vecY / (mag || 1)).toFixed(3)],
                  ['n = cos γ', (vecZ / (mag || 1)).toFixed(3)],
                  ['l² + m² + n²', ((vecX ** 2 + vecY ** 2 + vecZ ** 2) / (mag ** 2 || 1)).toFixed(3)],
                ]
              : [
                  ['Conic Type', conicType.toUpperCase()],
                  ['Semi-axis a', paramA.toFixed(2)],
                  ['Semi-axis b', paramB.toFixed(2)],
                  ['Eccentricity (e)', e.toFixed(4)],
                  [
                    'Focal Distance (c)',
                    conicType === 'parabola'
                      ? (paramA / 2).toFixed(2)
                      : conicType === 'ellipse'
                      ? Math.sqrt(Math.abs(paramA ** 2 - paramB ** 2)).toFixed(2)
                      : Math.sqrt(paramA ** 2 + paramB ** 2).toFixed(2),
                  ],
                ],
        },
        formulas: [
          {
            title: 'Standard Ellipse & Hyperbola',
            formula: 'x²/a² ± y²/b² = 1',
            explanation: 'Ellipse (+) has e < 1; Hyperbola (−) has e > 1; Parabola y² = 4ax has e = 1.',
          },
          {
            title: 'Direction Cosines Identity',
            formula: 'l² + m² + n² = 1',
            explanation: 'Unit vector components along X, Y, Z axes in 3D Cartesian space.',
          },
        ],
      });
    } else if (activePracticalId === 'lpp') {
      onUpdateInspector({
        observations: {
          title: 'Corner Point Evaluation Table',
          columns: ['Vertex (x, y)', `Z = ${c1}x + ${c2}y`, 'Status'],
          rows: lppSolution.vertices.map((v) => {
            const isOpt =
              lppSolution.best && Math.hypot(v.x - lppSolution.best.x, v.y - lppSolution.best.y) < 1e-4;
            return [
              `(${v.x.toFixed(2)}, ${v.y.toFixed(2)})`,
              v.z.toFixed(2),
              isOpt ? `Optimal (${objMode.toUpperCase()})` : 'Feasible',
            ];
          }),
        },
        summaryNote: lppSolution.best
          ? `Optimal value Z* = ${lppSolution.best.z.toFixed(2)} occurs at corner point (${lppSolution.best.x.toFixed(2)}, ${lppSolution.best.y.toFixed(2)}).`
          : 'No non-negative feasible region exists.',
        formulas: [
          {
            title: 'Corner Point Theorem (CBSE Class 12)',
            formula: 'Optimize Z = ax + by subject to A·x ≤ b, x ≥ 0',
            explanation: 'If a feasible region is bounded, both maximum and minimum values occur at corner vertices.',
          },
        ],
      });
    } else {
      onUpdateInspector({
        observations: {
          title: 'Distribution Moments & Cumulative Probability',
          columns: ['Statistic', 'Value'],
          rows: [
            ['Distribution', distType.toUpperCase()],
            ['Mean (μ)', statsSummary.mean.toFixed(3)],
            ['Variance (σ²)', statsSummary.variance.toFixed(3)],
            ['Std. Dev. (σ)', statsSummary.sd.toFixed(3)],
            [statsSummary.label, `${(statsSummary.cdf * 100).toFixed(2)}% (${statsSummary.cdf.toFixed(4)})`],
          ],
        },
        formulas: [
          {
            title: 'Binomial PMF',
            formula: 'P(X = r) = ⁿCᵣ · pʳ · (1 − p)ⁿ⁻ʳ',
            explanation: 'Mean μ = np and Variance σ² = np(1 − p).',
          },
          {
            title: 'Normal Standard Variate',
            formula: 'Z = (X − μ) / σ ~ N(0, 1)',
            explanation: 'Converts any normal distribution into the standard bell curve with mean 0 and SD 1.',
          },
        ],
      });
    }
  }, [
    activePracticalId,
    viewMode,
    exprInput,
    surfaceExpr,
    x0,
    intA,
    intB,
    calcStats,
    conicType,
    paramA,
    paramB,
    vecX,
    vecY,
    vecZ,
    c1,
    c2,
    objMode,
    lppSolution,
    distType,
    statsSummary,
    onUpdateInspector,
  ]);

  // Draw on Canvas cleanly on every state change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 720;
    const h = canvas.clientHeight || 420;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clean light background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    if (activePracticalId === 'calculus') {
      if (viewMode === '2d') {
        const xMin = -6;
        const xMax = 6;
        const yMin = -4;
        const yMax = 4;
        const toPx = (x: number) => ((x - xMin) / (xMax - xMin)) * w;
        const toPy = (y: number) => h - ((y - yMin) / (yMax - yMin)) * h;

        // Grid
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        for (let gx = Math.ceil(xMin); gx <= xMax; gx++) {
          ctx.beginPath();
          ctx.moveTo(toPx(gx), 0);
          ctx.lineTo(toPx(gx), h);
          ctx.stroke();
        }
        for (let gy = Math.ceil(yMin); gy <= yMax; gy++) {
          ctx.beginPath();
          ctx.moveTo(0, toPy(gy));
          ctx.lineTo(w, toPy(gy));
          ctx.stroke();
        }

        // Axes
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, toPy(0));
        ctx.lineTo(w, toPy(0));
        ctx.moveTo(toPx(0), 0);
        ctx.lineTo(toPx(0), h);
        ctx.stroke();

        // Definite integral area shading
        const lo = Math.min(intA, intB);
        const hi = Math.max(intA, intB);
        ctx.fillStyle = 'rgba(2, 132, 199, 0.16)';
        ctx.beginPath();
        ctx.moveTo(toPx(lo), toPy(0));
        for (let s = 0; s <= 80; s++) {
          const xi = lo + (s / 80) * (hi - lo);
          const yi = evalMathExpr(exprInput, xi);
          if (Number.isFinite(yi)) {
            ctx.lineTo(toPx(xi), toPy(Math.max(yMin - 2, Math.min(yMax + 2, yi))));
          }
        }
        ctx.lineTo(toPx(hi), toPy(0));
        ctx.closePath();
        ctx.fill();

        // Main Curve
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        let started = false;
        for (let px = 0; px <= w; px += 2) {
          const xi = xMin + (px / w) * (xMax - xMin);
          const yi = evalMathExpr(exprInput, xi);
          if (Number.isFinite(yi) && Math.abs(yi) < 15) {
            const py = toPy(yi);
            if (!started) {
              ctx.moveTo(px, py);
              started = true;
            } else {
              ctx.lineTo(px, py);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();

        // Tangent line at x0
        if (Number.isFinite(calcStats.y0) && Number.isFinite(calcStats.dyDx)) {
          ctx.strokeStyle = '#EA580C';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          const xL = x0 - 2.2;
          const xR = x0 + 2.2;
          ctx.moveTo(toPx(xL), toPy(calcStats.y0 + calcStats.dyDx * (xL - x0)));
          ctx.lineTo(toPx(xR), toPy(calcStats.y0 + calcStats.dyDx * (xR - x0)));
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#EA580C';
          ctx.beginPath();
          ctx.arc(toPx(x0), toPy(calcStats.y0), 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // 3D Surface wireframe z = f(x, y)
        const yaw = (yawDeg * Math.PI) / 180;
        const pitch = (pitchDeg * Math.PI) / 180;
        const proj3 = (vx: number, vy: number, vz: number) => {
          const rx = vx * Math.cos(yaw) - vy * Math.sin(yaw);
          const ry = vx * Math.sin(yaw) + vy * Math.cos(yaw);
          const rz = vz;
          const pyRot = ry * Math.sin(pitch) + rz * Math.cos(pitch);
          const px = w / 2 + rx * 42;
          const py = h / 2 - pyRot * 42;
          return { x: px, y: py };
        };

        // 3D axes
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.2;
        const o = proj3(0, 0, 0);
        const axX = proj3(3.8, 0, 0);
        const axY = proj3(0, 3.8, 0);
        const axZ = proj3(0, 0, 3.2);
        [axX, axY, axZ].forEach((pt, idx) => {
          ctx.beginPath();
          ctx.moveTo(o.x, o.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.font = '12px sans-serif';
          ctx.fillText(['X', 'Y', 'Z'][idx], pt.x + 4, pt.y);
        });

        const gridN = 18;
        const range = 3.2;
        const pts: Array<Array<{ x: number; y: number; z: number }>> = [];
        for (let i = 0; i <= gridN; i++) {
          const row: Array<{ x: number; y: number; z: number }> = [];
          const gx = -range + (2 * range * i) / gridN;
          for (let j = 0; j <= gridN; j++) {
            const gy = -range + (2 * range * j) / gridN;
            const gz = evalMathExpr(surfaceExpr, gx, gy);
            const p = proj3(gx, gy, Number.isFinite(gz) ? Math.max(-3, Math.min(3, gz)) : 0);
            row.push({ ...p, z: gz });
          }
          pts.push(row);
        }

        ctx.lineWidth = 1;
        for (let i = 0; i <= gridN; i++) {
          ctx.strokeStyle = i % 3 === 0 ? '#0284C7' : 'rgba(2, 132, 199, 0.35)';
          ctx.beginPath();
          for (let j = 0; j <= gridN; j++) {
            const p = pts[i][j];
            if (j === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }
        for (let j = 0; j <= gridN; j++) {
          ctx.strokeStyle = j % 3 === 0 ? '#0369A1' : 'rgba(2, 132, 199, 0.35)';
          ctx.beginPath();
          for (let i = 0; i <= gridN; i++) {
            const p = pts[i][j];
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
        }
      }
    } else if (activePracticalId === 'conics') {
      if (conicType === 'vector3d') {
        const yaw = (yawDeg * Math.PI) / 180;
        const pitch = (pitchDeg * Math.PI) / 180;
        const proj = (vx: number, vy: number, vz: number) => {
          const rx = vx * Math.cos(yaw) - vy * Math.sin(yaw);
          const ry = vx * Math.sin(yaw) + vy * Math.cos(yaw);
          const pyRot = ry * Math.sin(pitch) + vz * Math.cos(pitch);
          return { x: w / 2 + rx * 36, y: h / 2 + 40 - pyRot * 36 };
        };
        const o = proj(0, 0, 0);
        const axX = proj(5, 0, 0);
        const axY = proj(0, 5, 0);
        const axZ = proj(0, 0, 5);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        [axX, axY, axZ].forEach((pt, idx) => {
          ctx.beginPath();
          ctx.moveTo(o.x, o.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
          ctx.fillStyle = '#475569';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(['X', 'Y', 'Z'][idx], pt.x + 6, pt.y);
        });

        // Vector cuboid box
        const pTip = proj(vecX, vecY, vecZ);
        const pXY = proj(vecX, vecY, 0);
        const pX = proj(vecX, 0, 0);
        const pY = proj(0, vecY, 0);
        ctx.strokeStyle = '#CBD5E1';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pX.x, pX.y);
        ctx.lineTo(pXY.x, pXY.y);
        ctx.lineTo(pY.x, pY.y);
        ctx.moveTo(pXY.x, pXY.y);
        ctx.lineTo(pTip.x, pTip.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Main vector arrow
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.lineTo(pTip.x, pTip.y);
        ctx.stroke();
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.arc(pTip.x, pTip.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.font = '12px monospace';
        ctx.fillText(`P(${vecX.toFixed(1)}, ${vecY.toFixed(1)}, ${vecZ.toFixed(1)})`, pTip.x + 10, pTip.y - 6);
      } else {
        const scale = 34;
        const cx = w / 2;
        const cy = h / 2;
        const toPx = (x: number) => cx + x * scale;
        const toPy = (y: number) => cy - y * scale;

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        for (let gx = -9; gx <= 9; gx++) {
          ctx.beginPath();
          ctx.moveTo(toPx(gx), 0);
          ctx.lineTo(toPx(gx), h);
          ctx.stroke();
        }
        for (let gy = -6; gy <= 6; gy++) {
          ctx.beginPath();
          ctx.moveTo(0, toPy(gy));
          ctx.lineTo(w, toPy(gy));
          ctx.stroke();
        }
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, cy);
        ctx.lineTo(w, cy);
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();

        const rad = (thetaDeg * Math.PI) / 180;
        let pxPt = 0;
        let pyPt = 0;

        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2.5;
        if (conicType === 'ellipse') {
          ctx.beginPath();
          for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.04) {
            const x = paramA * Math.cos(t);
            const y = paramB * Math.sin(t);
            if (t === 0) ctx.moveTo(toPx(x), toPy(y));
            else ctx.lineTo(toPx(x), toPy(y));
          }
          ctx.stroke();
          pxPt = paramA * Math.cos(rad);
          pyPt = paramB * Math.sin(rad);
          const c = Math.sqrt(Math.abs(paramA ** 2 - paramB ** 2));
          ctx.fillStyle = '#059669';
          [c, -c].forEach((fx) => {
            ctx.beginPath();
            ctx.arc(toPx(paramA >= paramB ? fx : 0), toPy(paramA >= paramB ? 0 : fx), 5, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (conicType === 'hyperbola') {
          for (const branch of [1, -1]) {
            ctx.beginPath();
            for (let t = -1.7; t <= 1.7; t += 0.05) {
              const x = branch * paramA * Math.cosh(t);
              const y = paramB * Math.sinh(t);
              if (t === -1.7) ctx.moveTo(toPx(x), toPy(y));
              else ctx.lineTo(toPx(x), toPy(y));
            }
            ctx.stroke();
          }
          const tVal = ((thetaDeg - 180) / 180) * 1.3;
          pxPt = paramA * Math.cosh(tVal);
          pyPt = paramB * Math.sinh(tVal);
        } else {
          ctx.beginPath();
          for (let y = -5; y <= 5; y += 0.08) {
            const x = (y * y) / (4 * Math.max(0.4, paramA / 2));
            if (y === -5) ctx.moveTo(toPx(x - 2), toPy(y));
            else ctx.lineTo(toPx(x - 2), toPy(y));
          }
          ctx.stroke();
          const tVal = ((thetaDeg - 180) / 180) * 3.5;
          pxPt = (tVal * tVal) / (4 * Math.max(0.4, paramA / 2)) - 2;
          pyPt = tVal;
        }

        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.arc(toPx(pxPt), toPy(pyPt), 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (activePracticalId === 'lpp') {
      const padL = 48;
      const padB = 36;
      const maxAxis = 12;
      const plotW = w - padL - 24;
      const plotH = h - padB - 24;
      const toPx = (x: number) => padL + (x / maxAxis) * plotW;
      const toPy = (y: number) => h - padB - (y / maxAxis) * plotH;

      // Grid
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (let g = 0; g <= maxAxis; g++) {
        ctx.beginPath();
        ctx.moveTo(toPx(g), toPy(0));
        ctx.lineTo(toPx(g), toPy(maxAxis));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(toPx(0), toPy(g));
        ctx.lineTo(toPx(maxAxis), toPy(g));
        ctx.stroke();
      }

      // Axes
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(toPx(0), toPy(maxAxis));
      ctx.lineTo(toPx(0), toPy(0));
      ctx.lineTo(toPx(maxAxis), toPy(0));
      ctx.stroke();

      // Feasible Polygon
      if (lppSolution.vertices.length >= 3) {
        ctx.fillStyle = 'rgba(2, 132, 199, 0.22)';
        ctx.beginPath();
        lppSolution.vertices.forEach((v, idx) => {
          if (idx === 0) ctx.moveTo(toPx(v.x), toPy(v.y));
          else ctx.lineTo(toPx(v.x), toPy(v.y));
        });
        ctx.closePath();
        ctx.fill();
      }

      // Constraint lines
      const drawLine = (a: number, b: number, c: number, color: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (b !== 0) {
          ctx.moveTo(toPx(0), toPy(c / b));
          ctx.lineTo(toPx(maxAxis), toPy((c - a * maxAxis) / b));
        } else if (a !== 0) {
          ctx.moveTo(toPx(c / a), toPy(0));
          ctx.lineTo(toPx(c / a), toPy(maxAxis));
        }
        ctx.stroke();
      };
      drawLine(r1A, r1B, r1C, '#0284C7');
      drawLine(r2A, r2B, r2C, '#059669');

      // Vertices
      lppSolution.vertices.forEach((v) => {
        const isBest =
          lppSolution.best && Math.hypot(v.x - lppSolution.best.x, v.y - lppSolution.best.y) < 1e-4;
        ctx.fillStyle = isBest ? '#EA580C' : '#0F172A';
        ctx.beginPath();
        ctx.arc(toPx(v.x), toPy(v.y), isBest ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = isBest ? 'bold 11px monospace' : '11px monospace';
        ctx.fillText(`(${v.x.toFixed(1)}, ${v.y.toFixed(1)})`, toPx(v.x) + 6, toPy(v.y) - 6);
      });
    } else {
      // Probability & Statistics
      const padL = 48;
      const padB = 38;
      const padT = 24;
      const plotW = w - padL - 24;
      const plotH = h - padB - padT;

      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, h - padB);
      ctx.lineTo(w - 20, h - padB);
      ctx.stroke();

      if (distType === 'binomial' || distType === 'poisson') {
        const bars = statsSummary.bars;
        const maxP = Math.max(0.05, ...bars.map((b) => b.p));
        const barW = Math.max(8, plotW / bars.length - 4);
        const kMax = Math.round(cutoffVal);
        bars.forEach((b, idx) => {
          const bh = (b.p / maxP) * (plotH - 12);
          const bx = padL + 8 + idx * (plotW / bars.length);
          const by = h - padB - bh;
          ctx.fillStyle = b.k <= kMax ? '#0284C7' : '#CBD5E1';
          ctx.fillRect(bx, by, barW, bh);
          ctx.fillStyle = '#475569';
          ctx.font = '10px monospace';
          ctx.fillText(String(b.k), bx + barW / 4, h - padB + 14);
        });
      } else {
        const xMin = normMu - 4 * normSigma;
        const xMax = normMu + 4 * normSigma;
        const pdf = (x: number) =>
          (1 / (normSigma * Math.sqrt(2 * Math.PI))) *
          Math.exp(-0.5 * Math.pow((x - normMu) / normSigma, 2));
        const maxY = pdf(normMu);
        const toPx = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
        const toPy = (y: number) => h - padB - (y / maxY) * (plotH - 16);

        // Shaded area up to cutoffVal
        ctx.fillStyle = 'rgba(2, 132, 199, 0.25)';
        ctx.beginPath();
        ctx.moveTo(toPx(xMin), h - padB);
        const hi = Math.min(xMax, Math.max(xMin, cutoffVal));
        for (let s = 0; s <= 90; s++) {
          const xi = xMin + (s / 90) * (hi - xMin);
          ctx.lineTo(toPx(xi), toPy(pdf(xi)));
        }
        ctx.lineTo(toPx(hi), h - padB);
        ctx.closePath();
        ctx.fill();

        // Curve
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let s = 0; s <= 120; s++) {
          const xi = xMin + (s / 120) * (xMax - xMin);
          if (s === 0) ctx.moveTo(toPx(xi), toPy(pdf(xi)));
          else ctx.lineTo(toPx(xi), toPy(pdf(xi)));
        }
        ctx.stroke();

        // Cutoff marker
        ctx.strokeStyle = '#EA580C';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(toPx(hi), padT);
        ctx.lineTo(toPx(hi), h - padB);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }, [
    activePracticalId,
    viewMode,
    exprInput,
    surfaceExpr,
    x0,
    intA,
    intB,
    yawDeg,
    pitchDeg,
    calcStats,
    conicType,
    paramA,
    paramB,
    thetaDeg,
    vecX,
    vecY,
    vecZ,
    r1A,
    r1B,
    r1C,
    r2A,
    r2B,
    r2C,
    lppSolution,
    distType,
    normMu,
    normSigma,
    cutoffVal,
    statsSummary,
  ]);

  return (
    <div className="flex flex-col gap-4">
      {/* Parameter Controls */}
      {activePracticalId === 'calculus' && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0] p-1">
              <button
                type="button"
                onClick={() => setViewMode('2d')}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  viewMode === '2d' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                }`}
              >
                2D Derivative & Integral
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  viewMode === '3d' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                }`}
              >
                3D Surface z = f(x, y)
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FUNCTION_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setExprInput(p.expr);
                    setSurfaceExpr(p.surface);
                  }}
                  className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-[11px] text-[#334155] hover:border-[#0284C7]"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {viewMode === '2d' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155] sm:col-span-2">
                <span>Function f(x)</span>
                <input
                  type="text"
                  value={exprInput}
                  onChange={(e) => setExprInput(e.target.value)}
                  className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Tangent x₀: {x0.toFixed(2)}</span>
                <input
                  type="range"
                  min={-4}
                  max={4}
                  step={0.1}
                  value={x0}
                  onChange={(e) => setX0(parseFloat(e.target.value))}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Integral Upper b: {intB.toFixed(1)}</span>
                <input
                  type="range"
                  min={-4}
                  max={5}
                  step={0.1}
                  value={intB}
                  onChange={(e) => setIntB(parseFloat(e.target.value))}
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Surface z = f(x, y)</span>
                <input
                  type="text"
                  value={surfaceExpr}
                  onChange={(e) => setSurfaceExpr(e.target.value)}
                  className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Yaw Angle: {yawDeg}°</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={yawDeg}
                  onChange={(e) => setYawDeg(parseInt(e.target.value, 10))}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Tilt Pitch: {pitchDeg}°</span>
                <input
                  type="range"
                  min={5}
                  max={85}
                  value={pitchDeg}
                  onChange={(e) => setPitchDeg(parseInt(e.target.value, 10))}
                />
              </label>
            </div>
          )}
        </div>
      )}

      {activePracticalId === 'conics' && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['ellipse', 'Ellipse'],
                ['hyperbola', 'Hyperbola'],
                ['parabola', 'Parabola'],
                ['vector3d', '3D Vector & Direction Cosines'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => setConicType(id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  conicType === id
                    ? 'border-[#0284C7] bg-[#0284C7] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#334155]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {conicType === 'vector3d' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>x-component: {vecX.toFixed(1)}</span>
                <input type="range" min={-5} max={5} step={0.5} value={vecX} onChange={(e) => setVecX(parseFloat(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>y-component: {vecY.toFixed(1)}</span>
                <input type="range" min={-5} max={5} step={0.5} value={vecY} onChange={(e) => setVecY(parseFloat(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>z-component: {vecZ.toFixed(1)}</span>
                <input type="range" min={-5} max={5} step={0.5} value={vecZ} onChange={(e) => setVecZ(parseFloat(e.target.value))} />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Semi-axis a: {paramA.toFixed(1)}</span>
                <input type="range" min={1} max={6} step={0.2} value={paramA} onChange={(e) => setParamA(parseFloat(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Semi-axis b: {paramB.toFixed(1)}</span>
                <input type="range" min={1} max={5} step={0.2} value={paramB} onChange={(e) => setParamB(parseFloat(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                <span>Parameter θ: {thetaDeg}°</span>
                <input type="range" min={0} max={360} value={thetaDeg} onChange={(e) => setThetaDeg(parseInt(e.target.value, 10))} />
              </label>
            </div>
          )}
        </div>
      )}

      {activePracticalId === 'lpp' && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#334155]">
            <select
              value={objMode}
              onChange={(e) => setObjMode(e.target.value as 'max' | 'min')}
              className="rounded border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-semibold text-[#0F172A]"
            >
              <option value="max">Maximize Z</option>
              <option value="min">Minimize Z</option>
            </select>
            <span>=</span>
            <input type="number" value={c1} onChange={(e) => setC1(Number(e.target.value) || 0)} className="w-16 rounded border border-[#CBD5E1] bg-white px-2 py-1 font-mono" />
            <span>x +</span>
            <input type="number" value={c2} onChange={(e) => setC2(Number(e.target.value) || 0)} className="w-16 rounded border border-[#CBD5E1] bg-white px-2 py-1 font-mono" />
            <span>y</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center gap-1.5 text-xs text-[#334155]">
              <span className="font-semibold text-[#0284C7]">C1:</span>
              <input type="number" value={r1A} onChange={(e) => setR1A(Number(e.target.value) || 0)} className="w-12 rounded border border-[#CBD5E1] bg-white px-1.5 py-1 font-mono" />
              <span>x +</span>
              <input type="number" value={r1B} onChange={(e) => setR1B(Number(e.target.value) || 0)} className="w-12 rounded border border-[#CBD5E1] bg-white px-1.5 py-1 font-mono" />
              <span>y ≤</span>
              <input type="number" value={r1C} onChange={(e) => setR1C(Number(e.target.value) || 0)} className="w-14 rounded border border-[#CBD5E1] bg-white px-1.5 py-1 font-mono" />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#334155]">
              <span className="font-semibold text-[#059669]">C2:</span>
              <input type="number" value={r2A} onChange={(e) => setR2A(Number(e.target.value) || 0)} className="w-12 rounded border border-[#CBD5E1] bg-white px-1.5 py-1 font-mono" />
              <span>x +</span>
              <input type="number" value={r2B} onChange={(e) => setR2B(Number(e.target.value) || 0)} className="w-12 rounded border border-[#CBD5E1] bg-white px-1.5 py-1 font-mono" />
              <span>y ≤</span>
              <input type="number" value={r2C} onChange={(e) => setR2C(Number(e.target.value) || 0)} className="w-14 rounded border border-[#CBD5E1] bg-white px-1.5 py-1 font-mono" />
            </div>
          </div>
        </div>
      )}

      {activePracticalId === 'stats' && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['binomial', 'Binomial B(n, p)'],
                ['poisson', 'Poisson Po(λ)'],
                ['normal', 'Normal N(μ, σ²)'],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setDistType(id);
                  setCutoffVal(id === 'normal' ? normMu + 5 : 4);
                }}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                  distType === id
                    ? 'border-[#0284C7] bg-[#0284C7] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#334155]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {distType === 'binomial' && (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Trials n: {binN}</span>
                  <input type="range" min={3} max={18} value={binN} onChange={(e) => setBinN(parseInt(e.target.value, 10))} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Success Prob p: {binP.toFixed(2)}</span>
                  <input type="range" min={0.1} max={0.9} step={0.05} value={binP} onChange={(e) => setBinP(parseFloat(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Cutoff k: {Math.round(cutoffVal)}</span>
                  <input type="range" min={0} max={binN} value={cutoffVal} onChange={(e) => setCutoffVal(parseFloat(e.target.value))} />
                </label>
              </>
            )}
            {distType === 'poisson' && (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Rate λ: {poisLambda.toFixed(1)}</span>
                  <input type="range" min={0.5} max={10} step={0.2} value={poisLambda} onChange={(e) => setPoisLambda(parseFloat(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Cutoff k: {Math.round(cutoffVal)}</span>
                  <input type="range" min={0} max={18} value={cutoffVal} onChange={(e) => setCutoffVal(parseFloat(e.target.value))} />
                </label>
              </>
            )}
            {distType === 'normal' && (
              <>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Mean μ: {normMu}</span>
                  <input type="range" min={20} max={80} value={normMu} onChange={(e) => setNormMu(parseFloat(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Std. Dev. σ: {normSigma}</span>
                  <input type="range" min={3} max={20} value={normSigma} onChange={(e) => setNormSigma(parseFloat(e.target.value))} />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[#334155]">
                  <span>Cutoff x: {cutoffVal.toFixed(1)}</span>
                  <input type="range" min={normMu - 3 * normSigma} max={normMu + 3 * normSigma} step={0.5} value={cutoffVal} onChange={(e) => setCutoffVal(parseFloat(e.target.value))} />
                </label>
              </>
            )}
          </div>
        </div>
      )}

      {/* Lightweight 2D Canvas Stage */}
      <div className="overflow-hidden rounded-lg border border-[#CBD5E1] bg-white">
        <canvas ref={canvasRef} className="block h-[380px] w-full" />
      </div>
    </div>
  );
};
