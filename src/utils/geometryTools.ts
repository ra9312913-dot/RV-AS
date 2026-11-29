import { uid } from '../db/studyDb';
import type { Stroke, StrokePoint } from '../types';

export type GeometryTool =
  | 'line'
  | 'arrow'
  | 'circle'
  | 'rect'
  | 'triangle'
  | 'right_triangle'
  | 'prism3d'
  | 'axes_stamp';

export const GRID_UNIT_PX = 32; // 1 unit = 32 logical px (matches grid & XY axes)
export const SNAP_STEP_PX = 16; // half-grid precision snap

export function snapPoint(pt: StrokePoint, enabled: boolean, step = SNAP_STEP_PX): StrokePoint {
  if (!enabled) return pt;
  return {
    x: Math.round(pt.x / step) * step,
    y: Math.round(pt.y / step) * step,
    p: pt.p,
  };
}

export function snapLineAngle(
  start: StrokePoint,
  end: StrokePoint,
  enabled: boolean
): StrokePoint {
  if (!enabled) return end;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return end;
  const angle = Math.atan2(dy, dx);
  const stepRad = (15 * Math.PI) / 180;
  const snappedAngle = Math.round(angle / stepRad) * stepRad;
  // Snap length to nearest half-grid unit (16px)
  const snappedLen = Math.max(SNAP_STEP_PX, Math.round(len / SNAP_STEP_PX) * SNAP_STEP_PX);
  return {
    x: start.x + Math.cos(snappedAngle) * snappedLen,
    y: start.y + Math.sin(snappedAngle) * snappedLen,
    p: end.p,
  };
}

export function describeGeometryPreview(
  tool: GeometryTool,
  start: StrokePoint,
  end: StrokePoint
): string {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distPx = Math.hypot(dx, dy);
  const distU = (distPx / GRID_UNIT_PX).toFixed(1);
  // Display standard math counter-clockwise angle from +x axis (0..360)
  const rawDeg = Math.round((-Math.atan2(dy, dx) * 180) / Math.PI);
  const angleDeg = ((rawDeg % 360) + 360) % 360;

  if (tool === 'line' || tool === 'arrow') {
    return `L: ${distU} u · ${angleDeg}°`;
  }
  if (tool === 'circle') {
    const r = distPx / GRID_UNIT_PX;
    return `r = ${r.toFixed(1)} u · d = ${(r * 2).toFixed(1)} u`;
  }
  const wU = (Math.abs(dx) / GRID_UNIT_PX).toFixed(1);
  const hU = (Math.abs(dy) / GRID_UNIT_PX).toFixed(1);
  if (tool === 'right_triangle') {
    const hyp = (Math.hypot(dx, dy) / GRID_UNIT_PX).toFixed(1);
    return `b = ${wU} · h = ${hU} · c = ${hyp} u`;
  }
  return `${wU} × ${hU} u`;
}

function makePt(x: number, y: number): StrokePoint {
  return { x, y, p: 0.58 };
}

function buildPolygonPoints(vertices: Array<[number, number]>): StrokePoint[] {
  return vertices.map(([x, y]) => makePt(x, y));
}

export function buildGeometryStrokes(
  tool: GeometryTool,
  start: StrokePoint,
  end: StrokePoint,
  color: string,
  width: number,
  dashed = false
): Stroke[] {
  const baseWidth = Math.max(2.2, width);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.hypot(dx, dy) < 6) return [];

  if (tool === 'line') {
    return [
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: [makePt(start.x, start.y), makePt(end.x, end.y)],
        geometric: true,
        dashed,
      },
    ];
  }

  if (tool === 'arrow') {
    const angle = Math.atan2(dy, dx);
    const headLen = Math.min(26, Math.max(14, Math.hypot(dx, dy) * 0.16));
    const leftX = end.x - headLen * Math.cos(angle - Math.PI / 6);
    const leftY = end.y - headLen * Math.sin(angle - Math.PI / 6);
    const rightX = end.x - headLen * Math.cos(angle + Math.PI / 6);
    const rightY = end.y - headLen * Math.sin(angle + Math.PI / 6);

    return [
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: [makePt(start.x, start.y), makePt(end.x, end.y)],
        geometric: true,
        dashed,
      },
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: buildPolygonPoints([
          [leftX, leftY],
          [end.x, end.y],
          [rightX, rightY],
        ]),
        geometric: true,
      },
    ];
  }

  if (tool === 'circle') {
    const r = Math.hypot(dx, dy);
    const steps = 64;
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * Math.PI * 2;
      pts.push(makePt(start.x + Math.cos(theta) * r, start.y + Math.sin(theta) * r));
    }
    const cross = 6;
    return [
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: pts,
        geometric: true,
        dashed,
      },
      // Center crosshair mark
      {
        id: uid(),
        tool: 'pen',
        color,
        width: Math.max(1.8, baseWidth * 0.8),
        points: [makePt(start.x - cross, start.y), makePt(start.x + cross, start.y)],
        geometric: true,
      },
      {
        id: uid(),
        tool: 'pen',
        color,
        width: Math.max(1.8, baseWidth * 0.8),
        points: [makePt(start.x, start.y - cross), makePt(start.x, start.y + cross)],
        geometric: true,
      },
    ];
  }

  const minX = Math.min(start.x, end.x);
  const maxX = Math.max(start.x, end.x);
  const minY = Math.min(start.y, end.y);
  const maxY = Math.max(start.y, end.y);

  if (tool === 'rect') {
    return [
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: buildPolygonPoints([
          [minX, minY],
          [maxX, minY],
          [maxX, maxY],
          [minX, maxY],
          [minX, minY],
        ]),
        geometric: true,
        dashed,
      },
    ];
  }

  if (tool === 'triangle') {
    const topX = (minX + maxX) / 2;
    return [
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: buildPolygonPoints([
          [topX, minY],
          [maxX, maxY],
          [minX, maxY],
          [topX, minY],
        ]),
        geometric: true,
        dashed,
      },
    ];
  }

  if (tool === 'right_triangle') {
    // Right angle at bottom-left (minX, maxY) or according to drag quadrant
    const cornerX = start.x <= end.x ? minX : maxX;
    const otherX = start.x <= end.x ? maxX : minX;
    const sq = Math.min(20, Math.abs(maxX - minX) * 0.25, Math.abs(maxY - minY) * 0.25);
    const dirX = cornerX === minX ? 1 : -1;

    return [
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: buildPolygonPoints([
          [cornerX, minY],
          [otherX, maxY],
          [cornerX, maxY],
          [cornerX, minY],
        ]),
        geometric: true,
        dashed,
      },
      // Right-angle square marker
      {
        id: uid(),
        tool: 'pen',
        color,
        width: Math.max(1.6, baseWidth * 0.75),
        points: buildPolygonPoints([
          [cornerX, maxY - sq],
          [cornerX + dirX * sq, maxY - sq],
          [cornerX + dirX * sq, maxY],
        ]),
        geometric: true,
      },
    ];
  }

  if (tool === 'prism3d') {
    const w = maxX - minX;
    const h = maxY - minY;
    const depthX = Math.max(18, Math.min(80, w * 0.28));
    const depthY = Math.max(16, Math.min(72, h * 0.28));
    const fx1 = minX;
    const fx2 = maxX - depthX;
    const fy1 = minY + depthY;
    const fy2 = maxY;
    const bx1 = fx1 + depthX;
    const bx2 = maxX;
    const by1 = minY;
    const by2 = maxY - depthY;

    return [
      // Front face (solid)
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: buildPolygonPoints([
          [fx1, fy1],
          [fx2, fy1],
          [fx2, fy2],
          [fx1, fy2],
          [fx1, fy1],
        ]),
        geometric: true,
      },
      // Visible top & right edges
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: buildPolygonPoints([
          [fx1, fy1],
          [bx1, by1],
          [bx2, by1],
          [bx2, by2],
          [fx2, fy2],
        ]),
        geometric: true,
      },
      {
        id: uid(),
        tool: 'pen',
        color,
        width: baseWidth,
        points: [makePt(fx2, fy1), makePt(bx2, by1)],
        geometric: true,
      },
      // Hidden back edges (dashed construction lines)
      {
        id: uid(),
        tool: 'pen',
        color,
        width: Math.max(1.6, baseWidth * 0.8),
        points: [makePt(bx1, by1), makePt(bx1, by2)],
        geometric: true,
        dashed: true,
      },
      {
        id: uid(),
        tool: 'pen',
        color,
        width: Math.max(1.6, baseWidth * 0.8),
        points: [makePt(bx1, by2), makePt(bx2, by2)],
        geometric: true,
        dashed: true,
      },
      {
        id: uid(),
        tool: 'pen',
        color,
        width: Math.max(1.6, baseWidth * 0.8),
        points: [makePt(fx1, fy2), makePt(bx1, by2)],
        geometric: true,
        dashed: true,
      },
    ];
  }

  // 'axes_stamp' — compact Cartesian XY plane stamped in bounding box
  const cx = Math.round((minX + maxX) / 2);
  const cy = Math.round((minY + maxY) / 2);
  const strokes: Stroke[] = [
    // X-axis
    ...buildGeometryStrokes('arrow', makePt(minX, cy), makePt(maxX, cy), color, baseWidth),
    // Y-axis (pointing up)
    ...buildGeometryStrokes('arrow', makePt(cx, maxY), makePt(cx, minY), color, baseWidth),
  ];
  const tickStep = GRID_UNIT_PX;
  for (let x = cx + tickStep; x < maxX - 18; x += tickStep) {
    strokes.push({
      id: uid(),
      tool: 'pen',
      color,
      width: Math.max(1.5, baseWidth * 0.7),
      points: [makePt(x, cy - 5), makePt(x, cy + 5)],
      geometric: true,
    });
  }
  for (let x = cx - tickStep; x > minX + 18; x -= tickStep) {
    strokes.push({
      id: uid(),
      tool: 'pen',
      color,
      width: Math.max(1.5, baseWidth * 0.7),
      points: [makePt(x, cy - 5), makePt(x, cy + 5)],
      geometric: true,
    });
  }
  for (let y = cy + tickStep; y < maxY - 18; y += tickStep) {
    strokes.push({
      id: uid(),
      tool: 'pen',
      color,
      width: Math.max(1.5, baseWidth * 0.7),
      points: [makePt(cx - 5, y), makePt(cx + 5, y)],
      geometric: true,
    });
  }
  for (let y = cy - tickStep; y > minY + 18; y -= tickStep) {
    strokes.push({
      id: uid(),
      tool: 'pen',
      color,
      width: Math.max(1.5, baseWidth * 0.7),
      points: [makePt(cx - 5, y), makePt(cx + 5, y)],
      geometric: true,
    });
  }
  return strokes;
}

// ---------- Safe Offline Scientific Math Parser (No eval / Function) ----------

type Token =
  | { type: 'num'; val: number }
  | { type: 'id'; val: string }
  | { type: 'op'; val: string }
  | { type: 'paren'; val: '(' | ')' };

function tokenizeMath(input: string): Token[] {
  const s = input
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√([0-9.]+)/g, 'sqrt($1)')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');

  const tokens: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) throw new Error('Invalid number');
      tokens.push({ type: 'num', val });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9]/.test(s[i])) {
        id += s[i++];
      }
      tokens.push({ type: 'id', val: id.toLowerCase() });
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i++;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', val: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected symbol "${ch}"`);
  }
  return tokens;
}

export function evaluateMathExpression(expr: string, useDegrees = true): number {
  const trimmed = expr.trim();
  if (!trimmed) throw new Error('Enter an expression');
  const tokens = tokenizeMath(trimmed);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (v: number) => (useDegrees ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (useDegrees ? (v * 180) / Math.PI : v);

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (
      peek()?.type === 'op' &&
      (peek()!.val === '*' || peek()!.val === '/' || peek()!.val === '%')
    ) {
      const op = consume().val;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.val === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && (peek()!.val === '-' || peek()!.val === '+')) {
      const op = consume().val;
      const v = parseUnary();
      return op === '-' ? -v : v;
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Incomplete expression');

    if (tok.type === 'num') {
      consume();
      // Support implicit multiplication like 2pi or 2(3+4)
      const next = peek();
      if (next && ((next.type === 'paren' && next.val === '(') || next.type === 'id')) {
        return tok.val * parsePrimary();
      }
      return tok.val;
    }

    if (tok.type === 'paren' && tok.val === '(') {
      consume();
      const v = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.val !== ')') {
        throw new Error('Missing closing )');
      }
      return v;
    }

    if (tok.type === 'id') {
      consume();
      if (tok.val === 'pi') return Math.PI;
      if (tok.val === 'e') return Math.E;

      const open = peek();
      if (!open || open.type !== 'paren' || open.val !== '(') {
        throw new Error(`Unknown identifier "${tok.val}"`);
      }
      consume();
      const arg = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.val !== ')') {
        throw new Error(`Missing ) after ${tok.val}(...)`);
      }

      switch (tok.val) {
        case 'sqrt':
          if (arg < 0) throw new Error('√ of negative number');
          return Math.sqrt(arg);
        case 'cbrt':
          return Math.cbrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'sin':
          return Math.sin(toRad(arg));
        case 'cos':
          return Math.cos(toRad(arg));
        case 'tan':
          return Math.tan(toRad(arg));
        case 'asin':
          return fromRad(Math.asin(arg));
        case 'acos':
          return fromRad(Math.acos(arg));
        case 'atan':
          return fromRad(Math.atan(arg));
        case 'log':
          if (arg <= 0) throw new Error('log domain > 0');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('ln domain > 0');
          return Math.log(arg);
        default:
          throw new Error(`Unknown function "${tok.val}"`);
      }
    }

    throw new Error('Syntax error');
  }

  const res = parseExpression();
  if (pos < tokens.length) throw new Error('Unexpected trailing input');
  if (!Number.isFinite(res)) throw new Error('Undefined result');
  return Math.round(res * 1e10) / 1e10;
}

export interface GeometryFormulaItem {
  category: 'Triangles' | 'Circles' | '2D Areas' | '3D Solids' | 'Trig' | 'Coordinate';
  title: string;
  formula: string;
  note: string;
}

export const GEOMETRY_FORMULAS: GeometryFormulaItem[] = [
  {
    category: 'Triangles',
    title: 'Pythagorean Theorem',
    formula: 'a² + b² = c²',
    note: 'Right triangle with hypotenuse c',
  },
  {
    category: 'Triangles',
    title: 'Angle Sum of Triangle',
    formula: '∠A + ∠B + ∠C = 180°',
    note: 'Sum of interior angles',
  },
  {
    category: 'Triangles',
    title: "Heron's Formula",
    formula: 'A = √(s(s - a)(s - b)(s - c)),  s = (a + b + c)/2',
    note: 'Triangle area from 3 sides',
  },
  {
    category: 'Triangles',
    title: 'Law of Cosines',
    formula: 'c² = a² + b² - 2ab cos(C)',
    note: 'Any triangle side-angle relation',
  },
  {
    category: 'Triangles',
    title: 'Law of Sines',
    formula: 'a / sin(A) = b / sin(B) = c / sin(C)',
    note: 'Opposite side-to-sine ratios',
  },
  {
    category: 'Circles',
    title: 'Circumference & Area',
    formula: 'C = 2πr = πd,   A = πr²',
    note: 'Radius r, diameter d = 2r',
  },
  {
    category: 'Circles',
    title: 'Arc Length & Sector Area',
    formula: 'L = (θ/360°)·2πr,   A = (θ/360°)·πr²',
    note: 'Central angle θ in degrees',
  },
  {
    category: 'Circles',
    title: 'Equation of a Circle',
    formula: '(x - h)² + (y - k)² = r²',
    note: 'Center (h, k), radius r',
  },
  {
    category: '2D Areas',
    title: 'Trapezium / Trapezoid',
    formula: 'A = ½(a + b)h',
    note: 'Parallel bases a, b and height h',
  },
  {
    category: '2D Areas',
    title: 'Regular Polygon Interior Angle',
    formula: 'θ = ((n - 2) × 180°) / n',
    note: 'n-sided regular polygon',
  },
  {
    category: '3D Solids',
    title: 'Cylinder',
    formula: 'V = πr²h,   TSA = 2πr(r + h)',
    note: 'Radius r, height h',
  },
  {
    category: '3D Solids',
    title: 'Cone',
    formula: 'V = ⅓πr²h,   l = √(r² + h²),   TSA = πr(r + l)',
    note: 'Slant height l',
  },
  {
    category: '3D Solids',
    title: 'Sphere',
    formula: 'V = (4/3)πr³,   SA = 4πr²',
    note: 'Radius r',
  },
  {
    category: '3D Solids',
    title: 'Cuboid / Rectangular Prism',
    formula: 'V = l·w·h,   SA = 2(lw + lh + wh)',
    note: 'Length l, width w, height h',
  },
  {
    category: 'Trig',
    title: 'Right-Triangle Ratios',
    formula: 'sin θ = Opp/Hyp,  cos θ = Adj/Hyp,  tan θ = Opp/Adj',
    note: 'SOH CAH TOA',
  },
  {
    category: 'Trig',
    title: 'Pythagorean Identity',
    formula: 'sin²θ + cos²θ = 1',
    note: 'Fundamental trig identity',
  },
  {
    category: 'Coordinate',
    title: 'Distance & Midpoint',
    formula: 'd = √((x₂ - x₁)² + (y₂ - y₁)²),   M = ((x₁+x₂)/2, (y₁+y₂)/2)',
    note: 'Between points (x₁, y₁) and (x₂, y₂)',
  },
  {
    category: 'Coordinate',
    title: 'Slope & Line Equation',
    formula: 'm = (y₂ - y₁)/(x₂ - x₁),   y = mx + c',
    note: 'Gradient m, y-intercept c',
  },
];

export const MATH_SYMBOL_GROUPS = [
  { label: '• ', display: '• List' },
  { label: '☐ ', display: '☐ Task' },
  { label: '∠', display: '∠' },
  { label: '△', display: '△' },
  { label: '°', display: '°' },
  { label: '⊥', display: '⊥' },
  { label: '∥', display: '∥' },
  { label: '≅', display: '≅' },
  { label: 'π', display: 'π' },
  { label: 'θ', display: 'θ' },
  { label: '√', display: '√' },
  { label: '²', display: '²' },
  { label: '³', display: '³' },
  { label: '±', display: '±' },
  { label: '×', display: '×' },
  { label: '÷', display: '÷' },
  { label: '≈', display: '≈' },
  { label: '≠', display: '≠' },
  { label: '≤', display: '≤' },
  { label: '≥', display: '≥' },
  { label: '∴', display: '∴' },
  { label: '→', display: '→' },
  { label: '∑', display: '∑' },
  { label: '∫', display: '∫' },
];
