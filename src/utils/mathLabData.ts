import { evalAst, parseGraphInput, type AstNode } from './mathGraphParser';
import type { LabVivaItem } from './newLabsShared';

export interface MathPresetDef {
  id: string;
  label: string;
  expr: string;
  domain: [number, number];
  defaultA: number;
  defaultLo: number;
  limitFocusA?: number;
  discontinuityLabel?: string;
  fn: (x: number) => number;
  df: (x: number) => number;
  d2f: (x: number) => number;
  integralFrom0: (x: number) => number;
  hintFormula: string;
}

export const MATH_PRESETS: MathPresetDef[] = [
  {
    id: 'quad',
    label: 'f(x) = 0.25x² + 1',
    expr: '0.25*x^2 + 1',
    domain: [-2, 6.5],
    defaultA: 3.0,
    defaultLo: 0.0,
    fn: (x) => 0.25 * x * x + 1,
    df: (x) => 0.5 * x,
    d2f: () => 0.5,
    integralFrom0: (x) => (x * x * x) / 12 + x,
    hintFormula: "f'(x) = 0.5x  ·  ∫₀ᵃ (0.25x² + 1) dx = a³/12 + a",
  },
  {
    id: 'sine',
    label: 'f(x) = sin(x) + 1.2',
    expr: 'sin(x) + 1.2',
    domain: [-1, 6.5],
    defaultA: 2.0,
    defaultLo: 0.0,
    fn: (x) => Math.sin(x) + 1.2,
    df: (x) => Math.cos(x),
    d2f: (x) => -Math.sin(x),
    integralFrom0: (x) => 1 - Math.cos(x) + 1.2 * x,
    hintFormula: "f'(x) = cos(x)  ·  ∫₀ᵃ (sin x + 1.2) dx = 1 − cos(a) + 1.2a",
  },
  {
    id: 'exp',
    label: 'f(x) = 0.4·e^(0.5x)',
    expr: '0.4*exp(0.5*x)',
    domain: [-1, 5.5],
    defaultA: 2.4,
    defaultLo: 0.0,
    fn: (x) => 0.4 * Math.exp(0.5 * x),
    df: (x) => 0.2 * Math.exp(0.5 * x),
    d2f: (x) => 0.1 * Math.exp(0.5 * x),
    integralFrom0: (x) => 0.8 * (Math.exp(0.5 * x) - 1),
    hintFormula: "f'(x) = 0.2·e^(0.5x)  ·  ∫₀ᵃ 0.4e^(0.5x) dx = 0.8·(e^(0.5a) − 1)",
  },
  {
    id: 'cubic',
    label: 'f(x) = 0.15x³ − 0.9x + 2.5',
    expr: '0.15*x^3 - 0.9*x + 2.5',
    domain: [-2.5, 4.5],
    defaultA: 2.0,
    defaultLo: 0.0,
    fn: (x) => 0.15 * x * x * x - 0.9 * x + 2.5,
    df: (x) => 0.45 * x * x - 0.9,
    d2f: (x) => 0.9 * x,
    integralFrom0: (x) => (0.15 / 4) * x ** 4 - 0.45 * x * x + 2.5 * x,
    hintFormula: "f'(x) = 0.45x² − 0.9  ·  ∫₀ᵃ f(x) dx = 0.0375a⁴ − 0.45a² + 2.5a",
  },
  {
    id: 'ln',
    label: 'f(x) = ln(x + 1) + 0.5',
    expr: 'ln(x + 1) + 0.5',
    domain: [-0.5, 6.5],
    defaultA: 3.0,
    defaultLo: 0.0,
    fn: (x) => (x <= -1 ? NaN : Math.log(x + 1) + 0.5),
    df: (x) => (x <= -1 ? NaN : 1 / (x + 1)),
    d2f: (x) => (x <= -1 ? NaN : -1 / ((x + 1) * (x + 1))),
    integralFrom0: (x) =>
      x <= -1 ? NaN : (x + 1) * Math.log(x + 1) - x + 0.5 * x,
    hintFormula: "f'(x) = 1/(x+1)  ·  ∫₀ᵃ (ln(x+1)+0.5) dx = (a+1)ln(a+1) − 0.5a",
  },
  {
    id: 'hole',
    label: 'Limit: (x² − 4) / (x − 2)',
    expr: '(x^2 - 4) / (x - 2)',
    domain: [-1, 5],
    defaultA: 2.0,
    defaultLo: 0.0,
    limitFocusA: 2.0,
    discontinuityLabel: 'Removable discontinuity at x = 2 (limit = 4)',
    fn: (x) => (Math.abs(x - 2) < 1e-9 ? NaN : (x * x - 4) / (x - 2)),
    df: () => 1,
    d2f: () => 0,
    integralFrom0: (x) => 0.5 * x * x + 2 * x,
    hintFormula: '(x² − 4)/(x − 2) = x + 2 for x ≠ 2  ·  lim(x→2) = 4',
  },
  {
    id: 'sinc',
    label: 'Limit: 3·sin(x) / x',
    expr: '3*sin(x)/x',
    domain: [-5, 5],
    defaultA: 0.0,
    defaultLo: -2.0,
    limitFocusA: 0.0,
    discontinuityLabel: 'Removable hole at x = 0 (lim(x→0) 3·sin(x)/x = 3)',
    fn: (x) => (Math.abs(x) < 1e-9 ? NaN : (3 * Math.sin(x)) / x),
    df: (x) => (Math.abs(x) < 1e-5 ? 0 : (3 * (x * Math.cos(x) - Math.sin(x))) / (x * x)),
    d2f: (x) => (Math.abs(x) < 1e-4 ? -1 : 0),
    integralFrom0: (x) => numericIntegral((t) => (Math.abs(t) < 1e-7 ? 3 : (3 * Math.sin(t)) / t), 0, x, 80),
    hintFormula: 'Standard Limit: lim(x→0) sin(x)/x = 1 ⇒ 3·lim = 3',
  },
  {
    id: 'jump',
    label: 'Limit: Jump Step (x < 2 ? 1.5 : 3.5)',
    expr: 'step(x - 2)',
    domain: [-1, 5],
    defaultA: 2.0,
    defaultLo: 0.0,
    limitFocusA: 2.0,
    discontinuityLabel: 'Jump discontinuity at x = 2 (LHL = 1.5, RHL = 3.5)',
    fn: (x) => (x < 2 ? 1.5 + 0.15 * x : 3.5 + 0.2 * (x - 2)),
    df: (x) => (x < 2 ? 0.15 : 0.2),
    d2f: () => 0,
    integralFrom0: (x) => numericIntegral((t) => (t < 2 ? 1.5 + 0.15 * t : 3.5 + 0.2 * (t - 2)), 0, x, 80),
    hintFormula: 'LHL ≠ RHL at x = 2 ⇒ Two-sided limit does not exist',
  },
];

export function compileSafeExpression(rawExpr: string): {
  ok: boolean;
  fn?: (x: number) => number;
  error?: string;
} {
  const trimmed = rawExpr.trim();
  if (!trimmed) return { ok: false, error: 'Enter a function of x, e.g. x^2 + 2*x' };
  const parsed = parseGraphInput(trimmed.includes('=') ? trimmed : `y = ${trimmed}`);
  if (parsed.type === 'invalid') {
    return { ok: false, error: parsed.error };
  }
  if (parsed.type !== 'explicit_y') {
    return { ok: false, error: 'Please write an explicit expression like x^2 + 1 or sin(x)' };
  }
  const ast: AstNode = parsed.expr;
  return {
    ok: true,
    fn: (x: number) => evalAst(ast, { x }),
  };
}

export function numericDerivative(fn: (x: number) => number, x: number, h = 1e-4): number {
  const f1 = fn(x + h);
  const f0 = fn(x - h);
  if (!Number.isFinite(f1) || !Number.isFinite(f0)) return NaN;
  return (f1 - f0) / (2 * h);
}

export function numericSecondDerivative(fn: (x: number) => number, x: number, h = 1e-3): number {
  const fp = fn(x + h);
  const f0 = fn(x);
  const fm = fn(x - h);
  if (!Number.isFinite(fp) || !Number.isFinite(f0) || !Number.isFinite(fm)) return NaN;
  return (fp - 2 * f0 + fm) / (h * h);
}

export function numericIntegral(
  fn: (x: number) => number,
  lo: number,
  hi: number,
  subdivisions = 120
): number {
  if (Math.abs(hi - lo) < 1e-12) return 0;
  const n = subdivisions % 2 === 0 ? subdivisions : subdivisions + 1;
  const h = (hi - lo) / n;
  let sum = 0;
  for (let i = 0; i <= n; i++) {
    const x = lo + i * h;
    const y = fn(x);
    if (!Number.isFinite(y)) continue;
    const w = i === 0 || i === n ? 1 : i % 2 === 1 ? 4 : 2;
    sum += w * y;
  }
  return (h / 3) * sum;
}

export const MATH_VIVA: Record<'geometry' | 'limits' | 'derivative' | 'area', LabVivaItem[]> = {
  geometry: [
    {
      q: 'What is the Euler Line in any non-equilateral triangle?',
      a: 'The Centroid (G), Orthocentre (H), and Circumcentre (O) always lie on a single straight line, with G dividing HO in the ratio 1 : 2.',
    },
    {
      q: 'How do you compute the exact area of any polygon from its vertex coordinates?',
      a: 'Using the Shoelace formula: Area = 1/2 · |Σ (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ)|.',
    },
    {
      q: 'When does a triangle have its circumcentre on the hypotenuse?',
      a: 'Whenever the triangle is right-angled; the midpoint of the hypotenuse is equidistant from all three vertices (Thales’ theorem).',
    },
  ],
  limits: [
    {
      q: 'When does lim(x → a) f(x) exist even if f(a) is undefined?',
      a: 'When both Left-Hand Limit (x → a⁻) and Right-Hand Limit (x → a⁺) exist, are finite, and equal each other.',
    },
    {
      q: 'What type of discontinuity is f(x) = (x² − 4)/(x − 2) at x = 2?',
      a: 'A removable discontinuity (hole): the limit exists and equals 4, even though 0/0 leaves f(2) undefined.',
    },
    {
      q: 'Why is lim(x → 0) sin(x)/x = 1 only valid in radians?',
      a: 'In radians, arc length equals radius × angle, giving the squeeze inequality cos x < sin x / x < 1.',
    },
  ],
  derivative: [
    {
      q: 'Geometrically, what happens as h → 0 in [f(a+h) − f(a)] / h?',
      a: 'The second point slides toward (a, f(a)), so the secant line rotates smoothly into the tangent line at x = a.',
    },
    {
      q: 'How does f″(a) identify concavity and local extrema?',
      a: 'At a critical point where f′(a) = 0, f″(a) > 0 guarantees concave-up local minimum, and f″(a) < 0 guarantees a local maximum.',
    },
    {
      q: 'If f is differentiable at x = a, must it be continuous at x = a?',
      a: 'Yes! Differentiability implies continuity, though continuity alone (like |x| at 0) does not guarantee differentiability.',
    },
  ],
  area: [
    {
      q: 'Why does Midpoint Riemann sum usually beat Left and Right sums for the same n?',
      a: 'Left and Right sums have O(1/n) error on monotonic curves, whereas Midpoint and Trapezoid balance over/under-estimates to achieve O(1/n²) error.',
    },
    {
      q: 'What does the Fundamental Theorem of Calculus connect?',
      a: 'If A(x) = ∫ₐˣ f(t) dt is the accumulated area function, then its derivative A′(x) equals the curve height f(x).',
    },
    {
      q: 'How does Trapezoid Rule compare to Simpson’s Rule?',
      a: 'Trapezoid approximates each slice with a straight chord; Simpson’s rule uses parabolic arcs across pairs of slices for near-exact cubic accuracy.',
    },
  ],
};
