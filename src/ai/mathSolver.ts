// Safe, 100% offline symbolic + numeric math solver (no eval, no network).
// Handles arithmetic, scientific functions, linear/quadratic/cubic/higher equations,
// simultaneous systems, factoring/expanding polynomials, derivatives & definite integrals,
// geometry & coordinate geometry, statistics, number theory, unit conversions, and word problems.

export interface MathResult {
  handled: boolean;
  title: string;
  answer: string;
  formula?: string;
  steps: string[];
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return 'Undefined';
  if (Math.abs(n) < 1e-10) return '0';
  const rounded = Math.round(n * 1e8) / 1e8;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcmInt(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.round(a) * Math.round(b)) / gcdInt(a, b);
}

function toFractionHint(n: number): string {
  if (!Number.isFinite(n) || Number.isInteger(Math.round(n * 1e9) / 1e9)) return '';
  for (let den = 2; den <= 100; den++) {
    const num = Math.round(n * den);
    if (Math.abs(n - num / den) < 1e-9) {
      const g = gcdInt(num, den);
      return ` (${num / g}/${den / g})`;
    }
  }
  return '';
}

function formatSol(n: number): string {
  return `${formatNum(n)}${toFractionHint(n)}`;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error('Invalid factorial');
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

// ---------- General Scientific Expression Evaluator (supports variable substitution + implicit multiplication) ----------

function preprocessExpr(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/×|·/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([a-z0-9.]+)/g, 'sqrt($1)')
    .replace(/\bpi\b|π/g, `(${Math.PI})`)
    .replace(/\s+/g, '');

  // Insert implicit multiplication carefully without splitting known functions
  // 1) number followed by '(' or letter: 2x -> 2*x, 2(3) -> 2*(3), 2sin(30) -> 2*sin(30)
  s = s.replace(/(\d)([a-z(])/g, '$1*$2');
  // 2) ')' followed by '(' or digit or letter: )( -> )*( , )x -> )*x , )2 -> )*2
  s = s.replace(/\)([0-9a-z(])/g, ')*$1');
  // 3) factorial followed by digit/letter/'('
  s = s.replace(/!([0-9a-z(])/g, '!*$1');
  return s;
}

function evalWithVars(rawExpr: string, vars: Record<string, number> = {}): number | null {
  const expr = preprocessExpr(rawExpr);
  if (!expr) return null;

  let pos = 0;
  const FN_NAMES = [
    'sqrt', 'cbrt', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh',
    'sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'log10', 'log2', 'log',
    'ln', 'abs', 'floor', 'ceil', 'round', 'exp',
  ];

  const peek = () => expr[pos] || '';
  const consume = () => expr[pos++] || '';

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') val *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        val /= right;
      } else {
        val %= right;
      }
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek() === '!') {
      consume();
      val = factorial(val);
    }
    return val;
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Missing )');
      return val;
    }

    const rest = expr.slice(pos);
    for (const fn of FN_NAMES) {
      if (rest.startsWith(fn + '(')) {
        pos += fn.length + 1;
        const arg = parseExpression();
        if (consume() !== ')') throw new Error('Expected )');
        switch (fn) {
          case 'sqrt':
            if (arg < 0) throw new Error('sqrt(<0)');
            return Math.sqrt(arg);
          case 'cbrt':
            return Math.cbrt(arg);
          case 'sin':
            return Math.sin((arg * Math.PI) / 180);
          case 'cos':
            return Math.cos((arg * Math.PI) / 180);
          case 'tan':
            return Math.tan((arg * Math.PI) / 180);
          case 'csc':
            return 1 / Math.sin((arg * Math.PI) / 180);
          case 'sec':
            return 1 / Math.cos((arg * Math.PI) / 180);
          case 'cot':
            return 1 / Math.tan((arg * Math.PI) / 180);
          case 'asin':
            return (Math.asin(arg) * 180) / Math.PI;
          case 'acos':
            return (Math.acos(arg) * 180) / Math.PI;
          case 'atan':
            return (Math.atan(arg) * 180) / Math.PI;
          case 'sinh':
            return Math.sinh(arg);
          case 'cosh':
            return Math.cosh(arg);
          case 'tanh':
            return Math.tanh(arg);
          case 'log':
          case 'log10':
            if (arg <= 0) throw new Error('log(<=0)');
            return Math.log10(arg);
          case 'log2':
            if (arg <= 0) throw new Error('log2(<=0)');
            return Math.log2(arg);
          case 'ln':
            if (arg <= 0) throw new Error('ln(<=0)');
            return Math.log(arg);
          case 'abs':
            return Math.abs(arg);
          case 'floor':
            return Math.floor(arg);
          case 'ceil':
            return Math.ceil(arg);
          case 'round':
            return Math.round(arg);
          case 'exp':
            return Math.exp(arg);
        }
      }
    }

    const numMatch = rest.match(/^(\d+(\.\d+)?|\.\d+)/);
    if (numMatch) {
      pos += numMatch[1].length;
      return parseFloat(numMatch[1]);
    }

    const idMatch = rest.match(/^[a-z]/);
    if (idMatch) {
      const ch = idMatch[0];
      pos += 1;
      if (ch === 'e' && !(ch in vars)) return Math.E;
      if (ch in vars) return vars[ch];
      throw new Error(`Unknown symbol ${ch}`);
    }

    throw new Error('Unexpected token');
  }

  try {
    const val = parseExpression();
    if (pos !== expr.length || Number.isNaN(val)) return null;
    return val;
  } catch {
    return null;
  }
}

// ---------- Symbolic Polynomial Engine (supports arbitrary expressions, parentheses, powers) ----------

type Poly = number[]; // poly[k] = coefficient of x^k

function trimPoly(p: Poly): Poly {
  const out = [...p];
  while (out.length > 0 && Math.abs(out[out.length - 1]) < 1e-10) out.pop();
  return out;
}

function addPoly(a: Poly, b: Poly, sign = 1): Poly {
  const len = Math.max(a.length, b.length);
  const res = new Array<number>(len).fill(0);
  for (let i = 0; i < len; i++) res[i] = (a[i] || 0) + sign * (b[i] || 0);
  return trimPoly(res);
}

function mulPoly(a: Poly, b: Poly): Poly {
  if (a.length === 0 || b.length === 0) return [];
  const res = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      res[i + j] += a[i] * b[j];
    }
  }
  return trimPoly(res);
}

function powPoly(base: Poly, exp: number): Poly {
  let res: Poly = [1];
  for (let i = 0; i < exp; i++) res = mulPoly(res, base);
  return res;
}

function formatPoly(p: Poly, v = 'x'): string {
  const c = trimPoly(p);
  if (c.length === 0) return '0';
  const parts: string[] = [];
  for (let deg = c.length - 1; deg >= 0; deg--) {
    const coef = c[deg];
    if (Math.abs(coef) < 1e-10) continue;
    const abs = Math.abs(coef);
    const signStr = coef < 0 ? (parts.length === 0 ? '-' : ' - ') : parts.length === 0 ? '' : ' + ';
    const numStr = deg > 0 && Math.abs(abs - 1) < 1e-10 ? '' : formatNum(abs);
    const varStr = deg === 0 ? '' : deg === 1 ? v : deg === 2 ? `${v}²` : deg === 3 ? `${v}³` : `${v}^${deg}`;
    parts.push(`${signStr}${numStr}${varStr}`);
  }
  return parts.join('') || '0';
}

function parseSymbolicPoly(raw: string, varChar: string): Poly | null {
  let s = preprocessExpr(raw);
  if (!s) return null;
  // Reject non-polynomial functions of varChar
  if (/(sin|cos|tan|log|ln|sqrt|abs|exp)\(/.test(s)) {
    // Allow function if it only wraps constants (no varChar inside)
    const strippedFns = s.replace(/(?:sqrt|cbrt|sin|cos|tan|log|ln|abs)\([^()]*\)/g, (m) => {
      if (m.includes(varChar)) return 'INVALID_FN';
      const val = evalWithVars(m);
      return val === null ? 'INVALID_FN' : String(val);
    });
    if (strippedFns.includes('INVALID_FN')) return null;
    s = strippedFns;
  }

  let pos = 0;
  const peek = () => s[pos] || '';
  const consume = () => s[pos++] || '';

  function parseExpr(): Poly {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = addPoly(val, right, op === '+' ? 1 : -1);
    }
    return val;
  }

  function parseTerm(): Poly {
    let val = parsePow();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePow();
      if (op === '*') {
        val = mulPoly(val, right);
      } else {
        const cleanR = trimPoly(right);
        if (cleanR.length !== 1 || Math.abs(cleanR[0]) < 1e-12) {
          throw new Error('Non-constant divisor');
        }
        const div = cleanR[0];
        val = trimPoly(val.map((c) => c / div));
      }
    }
    return val;
  }

  function parsePow(): Poly {
    let base = parseUnary();
    if (peek() === '^') {
      consume();
      const expPoly = trimPoly(parseUnary());
      if (expPoly.length > 1) throw new Error('Variable exponent');
      const exp = expPoly[0] ?? 0;
      if (!Number.isInteger(exp) || exp < 0 || exp > 8) throw new Error('Bad exponent');
      base = powPoly(base, exp);
    }
    return base;
  }

  function parseUnary(): Poly {
    if (peek() === '-') {
      consume();
      return parseUnary().map((c) => -c);
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): Poly {
    if (peek() === '(') {
      consume();
      const val = parseExpr();
      if (consume() !== ')') throw new Error('Missing )');
      return val;
    }
    const rest = s.slice(pos);
    const num = rest.match(/^(\d+(\.\d+)?|\.\d+)/);
    if (num) {
      pos += num[1].length;
      return [parseFloat(num[1])];
    }
    if (rest.startsWith(varChar)) {
      pos += 1;
      return [0, 1];
    }
    if (rest.startsWith('e')) {
      pos += 1;
      return [Math.E];
    }
    throw new Error('Unsupported token');
  }

  try {
    const res = parseExpr();
    if (pos !== s.length) return null;
    return trimPoly(res);
  } catch {
    return null;
  }
}

function evalPoly(p: Poly, x: number): number {
  let acc = 0;
  for (let i = p.length - 1; i >= 0; i--) {
    acc = acc * x + p[i];
  }
  return acc;
}

function findRealRoots(poly: Poly): number[] {
  const p = trimPoly(poly);
  const deg = p.length - 1;
  if (deg <= 0) return [];
  if (deg === 1) return [-p[0] / p[1]];
  if (deg === 2) {
    const [c, b, a] = p;
    const d = b * b - 4 * a * c;
    if (d > 1e-10) return [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)].sort((u, v) => u - v);
    if (Math.abs(d) <= 1e-10) return [-b / (2 * a)];
    return [];
  }

  // Numerical scan + Newton/Bisection refinement for degree >= 3
  const roots: number[] = [];
  const addRoot = (r: number) => {
    const clean = Math.abs(r) < 1e-9 ? 0 : r;
    if (!roots.some((existing) => Math.abs(existing - clean) < 1e-4)) {
      roots.push(clean);
    }
  };

  // Check integer & rational candidates first
  const a0 = Math.round(p[0]);
  const an = Math.round(p[deg]);
  if (Math.abs(p[0] - a0) < 1e-8 && Math.abs(p[deg] - an) < 1e-8 && an !== 0) {
    const divs = (n: number) => {
      const m = Math.abs(n);
      const out = new Set<number>([1]);
      for (let d = 1; d * d <= m && d <= 200; d++) {
        if (m % d === 0) {
          out.add(d);
          out.add(m / d);
        }
      }
      return Array.from(out);
    };
    const pDivs = a0 === 0 ? [0] : divs(a0);
    const qDivs = divs(an);
    if (a0 === 0) addRoot(0);
    for (const pv of pDivs) {
      for (const qv of qDivs) {
        for (const sgn of [1, -1]) {
          const cand = (sgn * pv) / qv;
          if (Math.abs(evalPoly(p, cand)) < 1e-8) addRoot(cand);
        }
      }
    }
  }

  // Bracket scan across [-200, 200]
  const samples = 1600;
  let prevX = -200;
  let prevY = evalPoly(p, prevX);
  for (let i = 1; i <= samples; i++) {
    const curX = -200 + (400 * i) / samples;
    const curY = evalPoly(p, curX);
    if (Math.abs(curY) < 1e-9) {
      addRoot(curX);
    } else if (prevY * curY < 0) {
      let lo = prevX;
      let hi = curX;
      let fLo = prevY;
      for (let it = 0; it < 60; it++) {
        const mid = (lo + hi) / 2;
        const fMid = evalPoly(p, mid);
        if (Math.abs(fMid) < 1e-12) {
          lo = hi = mid;
          break;
        }
        if (fLo * fMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          fLo = fMid;
        }
      }
      addRoot((lo + hi) / 2);
    }
    prevX = curX;
    prevY = curY;
  }

  return roots.sort((a, b) => a - b);
}

// Detect variable letter cleanly (x, y, z, t, n, etc., excluding math function words)
function detectSingleVariable(expr: string): string | null {
  const withoutFns = expr
    .toLowerCase()
    .replace(/\b(solve|find|for|equation|what|is|the|value|of|roots?|sqrt|cbrt|sin|cos|tan|csc|sec|cot|asin|acos|atan|log10|log2|log|ln|abs|floor|ceil|round|exp|pi)\b/g, ' ');
  const letters = new Set<string>();
  for (const ch of withoutFns) {
    if (ch >= 'a' && ch <= 'z' && ch !== 'e') letters.add(ch);
  }
  if (letters.size === 1) return Array.from(letters)[0];
  if (letters.has('x') && letters.size === 1) return 'x';
  return null;
}

// ---------- Equation Solver (Linear, Quadratic, Polynomial, General f(x)=g(x)) ----------

function trySolveEquation(query: string): MathResult | null {
  let clean = query
    .replace(/\b(solve|find|the|value|of|roots?|equation|for\s+[a-z])\b/gi, '')
    .replace(/[:?]/g, '')
    .trim();

  if (!clean.includes('=')) return null;
  const sides = clean.split('=');
  if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) return null;

  const v = detectSingleVariable(clean);
  if (!v) return null;

  // 1) Try symbolic polynomial balance: LHS - RHS = 0
  const leftP = parseSymbolicPoly(sides[0], v);
  const rightP = parseSymbolicPoly(sides[1], v);

  if (leftP !== null && rightP !== null) {
    const net = trimPoly(addPoly(leftP, rightP, -1));
    const deg = net.length - 1;

    if (deg <= 0) {
      const constant = net[0] || 0;
      return {
        handled: true,
        title: 'Algebraic Equation Solver',
        answer: Math.abs(constant) < 1e-10 ? `All real numbers (Identity)` : `No solution`,
        steps: [
          `Simplify both sides: ${formatPoly(leftP, v)} = ${formatPoly(rightP, v)}`,
          `Subtract right side: ${formatNum(constant)} = 0`,
        ],
      };
    }

    if (deg === 1) {
      const [c, a] = net;
      const sol = -c / a;
      return {
        handled: true,
        title: 'Linear Equation Solver',
        answer: `${v} = ${formatSol(sol)}`,
        steps: [
          `Simplify: ${formatPoly(leftP, v)} = ${formatPoly(rightP, v)}`,
          `Move terms to isolate ${v}: ${formatNum(a)}${v} = ${formatNum(-c)}`,
          `Divide by ${formatNum(a)}: ${v} = ${formatNum(-c)} / ${formatNum(a)} = ${formatSol(sol)}`,
        ],
      };
    }

    if (deg === 2) {
      const [c, b, a] = net;
      const disc = b * b - 4 * a * c;
      const steps = [
        `Standard quadratic form: ${formatPoly(net, v)} = 0`,
        `Coefficients: a = ${formatNum(a)}, b = ${formatNum(b)}, c = ${formatNum(c)}`,
        `Discriminant Δ = b² − 4ac = (${formatNum(b)})² − 4(${formatNum(a)})(${formatNum(c)}) = ${formatNum(disc)}`,
      ];
      if (disc > 1e-10) {
        const r1 = (-b + Math.sqrt(disc)) / (2 * a);
        const r2 = (-b - Math.sqrt(disc)) / (2 * a);
        steps.push(`Formula: ${v} = (-b ± √Δ) / (2a)`);
        steps.push(`${v}₁ = ${formatSol(r1)},  ${v}₂ = ${formatSol(r2)}`);
        return {
          handled: true,
          title: 'Quadratic Equation Solver',
          answer: `${v}₁ = ${formatSol(r1)} and ${v}₂ = ${formatSol(r2)}`,
          formula: `${v} = (-b ± √(b² - 4ac)) / (2a)`,
          steps,
        };
      }
      if (Math.abs(disc) <= 1e-10) {
        const r = -b / (2 * a);
        steps.push(`Repeated root: ${v} = -b / (2a) = ${formatSol(r)}`);
        return {
          handled: true,
          title: 'Quadratic Equation Solver',
          answer: `${v} = ${formatSol(r)} (double root)`,
          formula: `${v} = -b / (2a)`,
          steps,
        };
      }
      const realPart = formatNum(-b / (2 * a));
      const imagPart = formatNum(Math.sqrt(-disc) / Math.abs(2 * a));
      steps.push(`Since Δ < 0, the roots are complex conjugates`);
      return {
        handled: true,
        title: 'Quadratic Equation Solver',
        answer: `${v} = ${realPart} ± ${imagPart}i`,
        steps,
      };
    }

    // Degree >= 3 polynomial solver
    const roots = findRealRoots(net);
    const steps = [
      `Standard polynomial form (degree ${deg}): ${formatPoly(net, v)} = 0`,
      roots.length > 0
        ? `Found real root(s): ${roots.map((r) => `${v} = ${formatSol(r)}`).join(', ')}`
        : `No real roots found in [-200, 200]`,
    ];
    return {
      handled: true,
      title: `Polynomial Equation Solver (Degree ${deg})`,
      answer:
        roots.length > 0
          ? roots.map((r, i) => `${v}${roots.length > 1 ? `_${i + 1}` : ''} = ${formatSol(r)}`).join(', ')
          : 'No real solutions found',
      steps,
    };
  }

  // 2) General non-polynomial equation fallback: numerical root search on f(v) = LHS - RHS
  const evalDiff = (val: number): number | null => {
    const l = evalWithVars(sides[0], { [v]: val });
    const r = evalWithVars(sides[1], { [v]: val });
    if (l === null || r === null || !Number.isFinite(l) || !Number.isFinite(r)) return null;
    return l - r;
  };

  const roots: number[] = [];
  const addRoot = (r: number) => {
    const cleanR = Math.abs(r) < 1e-9 ? 0 : r;
    if (!roots.some((x) => Math.abs(x - cleanR) < 1e-4)) roots.push(cleanR);
  };

  // Multi-range scan: dense around small numbers plus wider span
  const ranges: Array<[number, number, number]> = [
    [-20, 20, 800],
    [-200, 200, 800],
  ];
  for (const [minR, maxR, stepsCount] of ranges) {
    let prevX = minR;
    let prevY = evalDiff(prevX);
    for (let i = 1; i <= stepsCount; i++) {
      const curX = minR + ((maxR - minR) * i) / stepsCount;
      const curY = evalDiff(curX);
      if (curY !== null && Math.abs(curY) < 1e-9) {
        addRoot(curX);
      } else if (prevY !== null && curY !== null && prevY * curY < 0 && Math.abs(prevY - curY) < 1e6) {
        let lo = prevX;
        let hi = curX;
        let fLo = prevY;
        for (let it = 0; it < 55; it++) {
          const mid = (lo + hi) / 2;
          const fMid = evalDiff(mid);
          if (fMid === null) break;
          if (Math.abs(fMid) < 1e-11) {
            lo = hi = mid;
            break;
          }
          if (fLo * fMid <= 0) hi = mid;
          else {
            lo = mid;
            fLo = fMid;
          }
        }
        const cand = (lo + hi) / 2;
        const check = evalDiff(cand);
        if (check !== null && Math.abs(check) < 1e-4) addRoot(cand);
      }
      prevX = curX;
      prevY = curY;
    }
  }

  if (roots.length > 0) {
    return {
      handled: true,
      title: 'Numeric Equation Solver',
      answer: roots.slice(0, 6).map((r) => `${v} = ${formatSol(r)}`).join(', '),
      steps: [
        `Solved ${sides[0].trim()} = ${sides[1].trim()} numerically on-device`,
        `Verified solution(s): ${roots.slice(0, 6).map((r) => `${v} ≈ ${formatSol(r)}`).join(', ')}`,
      ],
    };
  }

  return null;
}

// ---------- Simultaneous Linear Equations Solver (2x2 & 3x3) ----------

function trySolveSystem(query: string): MathResult | null {
  const eqStrings = query
    .replace(/\b(solve|system|simultaneous|equations?)\b/gi, '')
    .split(/\s*(?:,|;|\band\b)\s*/i)
    .map((s) => s.trim())
    .filter((s) => s.includes('='));

  if (eqStrings.length < 2 || eqStrings.length > 3) return null;

  // Identify variables used across equations
  const varSet = new Set<string>();
  for (const eq of eqStrings) {
    const stripped = eq.toLowerCase().replace(/\b(e|pi)\b/g, '');
    for (const ch of stripped) {
      if (ch >= 'a' && ch <= 'z') varSet.add(ch);
    }
  }
  const vars = Array.from(varSet).sort();
  if (vars.length !== eqStrings.length) return null;

  // Extract linear coefficients via probing: f(0) and f(e_i) - f(0)
  const n = vars.length;
  const matrix: number[][] = [];
  const zeroMap: Record<string, number> = {};
  for (const v of vars) zeroMap[v] = 0;

  for (const eq of eqStrings) {
    const [lhs, rhs] = eq.split('=');
    if (!lhs || !rhs) return null;
    const l0 = evalWithVars(lhs, zeroMap);
    const r0 = evalWithVars(rhs, zeroMap);
    if (l0 === null || r0 === null) return null;
    const f0 = l0 - r0;
    const row: number[] = [];
    for (const v of vars) {
      const probe = { ...zeroMap, [v]: 1 };
      const l1 = evalWithVars(lhs, probe);
      const r1 = evalWithVars(rhs, probe);
      if (l1 === null || r1 === null) return null;
      row.push(l1 - r1 - f0);
    }
    row.push(-f0); // Ax = b
    matrix.push(row);
  }

  // Gaussian elimination with partial pivoting
  const aug = matrix.map((r) => [...r]);
  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(aug[pivotRow][col]) < 1e-10) {
      return {
        handled: true,
        title: 'Simultaneous Linear System',
        answer: 'No unique solution (equations are parallel or dependent)',
        steps: eqStrings.map((e, i) => `Equation ${i + 1}: ${e}`),
      };
    }
    [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    const pivot = aug[col][col];
    for (let c = col; c <= n; c++) aug[col][c] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let c = col; c <= n; c++) aug[r][c] -= factor * aug[col][c];
    }
  }

  const solutions = vars.map((v, idx) => `${v} = ${formatSol(aug[idx][n])}`);
  return {
    handled: true,
    title: `${n}×${n} Simultaneous Equations Solver`,
    answer: solutions.join(', '),
    steps: [
      ...eqStrings.map((e, i) => `Equation ${i + 1}: ${e}`),
      `Eliminate variables by Gaussian row reduction`,
      `Result: ${solutions.join(', ')}`,
    ],
  };
}

// ---------- Calculus: Symbolic Derivative & Numerical Definite Integral ----------

function stripMathPreamble(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:please\s+)?(?:what\s+is\s+(?:the\s+)?|what's\s+(?:the\s+)?|find\s+(?:the\s+)?|calculate\s+(?:the\s+)?|compute\s+(?:the\s+)?|evaluate\s+(?:the\s+)?|determine\s+(?:the\s+)?|solve\s+(?:the\s+)?)/i, '')
    .replace(/\?+$/, '')
    .trim();
}

function tryCalculus(query: string): MathResult | null {
  const lower = stripMathPreamble(query).toLowerCase();

  // Derivative: d/dx (...), derivative of ..., differentiate ...
  const diffMatch = lower.match(/^(?:d\/d([a-z])\s*(?:of\s+)?|derivative\s+of\s+|differentiate\s+)(.+)$/);
  if (diffMatch) {
    const v = diffMatch[1] || detectSingleVariable(diffMatch[2]) || 'x';
    let body = diffMatch[2].trim();

    // Optional evaluation at a point: "... at x = 2"
    let evalAt: number | null = null;
    const atMatch = body.match(/^(.*?)\s+(?:at|when)\s+[a-z]\s*=\s*(-?\d+(?:\.\d+)?)$/);
    if (atMatch) {
      body = atMatch[1].trim();
      evalAt = parseFloat(atMatch[2]);
    }

    const poly = parseSymbolicPoly(body, v);
    if (poly) {
      const deriv: Poly = [];
      for (let i = 1; i < poly.length; i++) deriv.push(poly[i] * i);
      const derivStr = formatPoly(deriv, v);
      if (evalAt !== null) {
        const val = evalPoly(deriv, evalAt);
        return {
          handled: true,
          title: 'Derivative & Point Evaluation',
          answer: `f'(${v}) = ${derivStr}, and f'(${evalAt}) = ${formatSol(val)}`,
          formula: `Power rule: d/d${v} (${v}ⁿ) = n·${v}ⁿ⁻¹`,
          steps: [
            `f(${v}) = ${formatPoly(poly, v)}`,
            `f'(${v}) = ${derivStr}`,
            `Substitute ${v} = ${evalAt}: f'(${evalAt}) = ${formatSol(val)}`,
          ],
        };
      }
      return {
        handled: true,
        title: 'Derivative Calculator',
        answer: `d/d${v} (${body}) = ${derivStr}`,
        formula: `Power rule: d/d${v} (${v}ⁿ) = n·${v}ⁿ⁻¹`,
        steps: [
          `Expanded expression: ${formatPoly(poly, v)}`,
          `Differentiate term by term: ${derivStr}`,
        ],
      };
    }

    // Handle common elementary non-polynomial derivatives: sin, cos, tan, e^x, ln(x), sqrt(x)
    const compact = body.replace(/\s+/g, '');
    const elemRules: Array<[RegExp, (m: RegExpMatchArray) => { ans: string; rule: string }]> = [
      [new RegExp(`^(\\d+(?:\\.\\d+)?)?\\*?sin\\((\\d+(?:\\.\\d+)?)?\\*?${v}\\)$`), (m) => {
        const a = parseFloat(m[1] || '1');
        const k = parseFloat(m[2] || '1');
        const coef = a * k;
        return { ans: `${coef === 1 ? '' : `${formatNum(coef)}·`}cos(${k === 1 ? '' : k}${v})`, rule: 'd/dx [sin(kx)] = k·cos(kx)' };
      }],
      [new RegExp(`^(\\d+(?:\\.\\d+)?)?\\*?cos\\((\\d+(?:\\.\\d+)?)?\\*?${v}\\)$`), (m) => {
        const a = parseFloat(m[1] || '1');
        const k = parseFloat(m[2] || '1');
        const coef = -a * k;
        return { ans: `${coef === -1 ? '-' : `${formatNum(coef)}·`}sin(${k === 1 ? '' : k}${v})`, rule: 'd/dx [cos(kx)] = -k·sin(kx)' };
      }],
      [new RegExp(`^tan\\(${v}\\)$`), () => ({ ans: `sec²(${v})`, rule: 'd/dx [tan(x)] = sec²(x)' })],
      [new RegExp(`^e\\^\\(?(\\d+(?:\\.\\d+)?)?\\*?${v}\\)?$`), (m) => {
        const k = parseFloat(m[1] || '1');
        return { ans: `${k === 1 ? '' : `${formatNum(k)}·`}e^(${k === 1 ? '' : k}${v})`, rule: 'd/dx [e^(kx)] = k·e^(kx)' };
      }],
      [new RegExp(`^ln\\(${v}\\)$`), () => ({ ans: `1/${v}`, rule: 'd/dx [ln(x)] = 1/x' })],
      [new RegExp(`^(?:sqrt\\(${v}\\)|√${v})$`), () => ({ ans: `1 / (2√${v})`, rule: 'd/dx [√x] = 1/(2√x)' })],
    ];
    for (const [rx, builder] of elemRules) {
      const m = compact.match(rx);
      if (m) {
        const { ans, rule } = builder(m);
        return {
          handled: true,
          title: 'Derivative Calculator',
          answer: `d/d${v} (${body}) = ${ans}`,
          formula: rule,
          steps: [`Apply standard differentiation rule: ${rule}`, `Result: ${ans}`],
        };
      }
    }

    // Numerical central-difference derivative if evaluated at a point
    if (evalAt !== null) {
      const h = 1e-5;
      const f1 = evalWithVars(body, { [v]: evalAt + h });
      const f0 = evalWithVars(body, { [v]: evalAt - h });
      if (f1 !== null && f0 !== null) {
        const slope = (f1 - f0) / (2 * h);
        return {
          handled: true,
          title: 'Numerical Derivative',
          answer: `f'(${evalAt}) ≈ ${formatSol(slope)}`,
          steps: [
            `Central difference: [f(${evalAt} + h) − f(${evalAt} − h)] / (2h)`,
            `Estimated derivative at ${v} = ${evalAt}: ${formatSol(slope)}`,
          ],
        };
      }
    }
  }

  // Definite Integral: integrate f(x) from a to b / integral of f(x) from a to b
  const intMatch = lower.match(
    /^(?:definite\s+)?(?:integral\s+of|integrate)\s+(.+?)(?:\s+d([a-z]))?\s+from\s+(-?\d+(?:\.\d+)?)\s+to\s+(-?\d+(?:\.\d+)?)$/
  );
  if (intMatch) {
    const body = intMatch[1].trim();
    const v = intMatch[2] || detectSingleVariable(body) || 'x';
    const a = parseFloat(intMatch[3]);
    const b = parseFloat(intMatch[4]);
    const stepsN = 400; // Simpson's rule (even)
    const h = (b - a) / stepsN;
    let sum = 0;
    for (let i = 0; i <= stepsN; i++) {
      const xVal = a + i * h;
      const yVal = evalWithVars(body, { [v]: xVal });
      if (yVal === null || !Number.isFinite(yVal)) return null;
      const weight = i === 0 || i === stepsN ? 1 : i % 2 === 1 ? 4 : 2;
      sum += weight * yVal;
    }
    const integralVal = (h / 3) * sum;
    const poly = parseSymbolicPoly(body, v);
    const antiSteps: string[] = [];
    if (poly) {
      const anti: Poly = [0];
      for (let i = 0; i < poly.length; i++) anti.push(poly[i] / (i + 1));
      antiSteps.push(`Antiderivative F(${v}) = ${formatPoly(anti, v)}`);
    }
    return {
      handled: true,
      title: 'Definite Integral Calculator',
      answer: `∫[${a} to ${b}] (${body}) d${v} = ${formatSol(integralVal)}`,
      steps: [
        ...antiSteps,
        `Evaluated definite integral from ${v} = ${a} to ${v} = ${b}: ${formatSol(integralVal)}`,
      ],
    };
  }

  // Indefinite polynomial integral: integrate x^2 + 3x
  const indefMatch = lower.match(/^(?:integral\s+of|integrate)\s+(.+?)(?:\s+d([a-z]))?$/);
  if (indefMatch) {
    const body = indefMatch[1].trim();
    const v = indefMatch[2] || detectSingleVariable(body) || 'x';
    const poly = parseSymbolicPoly(body, v);
    if (poly) {
      const anti: Poly = [0];
      for (let i = 0; i < poly.length; i++) anti.push(poly[i] / (i + 1));
      const resStr = formatPoly(anti, v);
      return {
        handled: true,
        title: 'Indefinite Integral Calculator',
        answer: `∫ (${body}) d${v} = ${resStr} + C`,
        formula: `∫ ${v}ⁿ d${v} = ${v}ⁿ⁺¹ / (n + 1) + C`,
        steps: [
          `Polynomial integrand: ${formatPoly(poly, v)}`,
          `Apply power rule for integration: ${resStr} + C`,
        ],
      };
    }
  }

  return null;
}

// ---------- Factor & Expand Polynomials ----------

function tryFactorOrExpand(query: string): MathResult | null {
  const lower = stripMathPreamble(query).toLowerCase();

  const expandMatch = lower.match(/^(?:expand|simplify)\s+(.+)$/);
  if (expandMatch) {
    const body = expandMatch[1].trim();
    const v = detectSingleVariable(body) || 'x';
    const poly = parseSymbolicPoly(body, v);
    if (poly) {
      return {
        handled: true,
        title: 'Algebraic Expansion',
        answer: formatPoly(poly, v),
        steps: [`Expanded polynomial in ${v}: ${formatPoly(poly, v)}`],
      };
    }
  }

  const factorMatch = lower.match(/^(?:factor|factorize|factorise)\s+(.+)$/);
  if (factorMatch) {
    const body = factorMatch[1].trim();
    const v = detectSingleVariable(body) || 'x';
    const poly = parseSymbolicPoly(body, v);
    if (poly && poly.length === 3) {
      const [c, b, a] = poly;
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const r1 = (-b + Math.sqrt(disc)) / (2 * a);
        const r2 = (-b - Math.sqrt(disc)) / (2 * a);
        const fmtRootFactor = (r: number) =>
          Math.abs(r) < 1e-10 ? v : r > 0 ? `(${v} - ${formatNum(r)})` : `(${v} + ${formatNum(-r)})`;
        const lead = Math.abs(a - 1) < 1e-10 ? '' : `${formatNum(a)}`;
        const factored = `${lead}${fmtRootFactor(r1)}${fmtRootFactor(r2)}`;
        return {
          handled: true,
          title: 'Polynomial Factorization',
          answer: factored,
          steps: [
            `Polynomial: ${formatPoly(poly, v)}`,
            `Roots: ${v}₁ = ${formatSol(r1)}, ${v}₂ = ${formatSol(r2)}`,
            `Factored form: ${factored}`,
          ],
        };
      }
    }
  }

  return null;
}

// ---------- Geometry, Coordinate Geometry, Stats & Number Theory ----------

function tryGeometryAndApplied(query: string): MathResult | null {
  const q = query.toLowerCase().trim();

  // Circle area / circumference
  const circleArea = q.match(/area\s+(?:of\s+(?:a\s+)?)?circle.*?\b(?:r|radius)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/);
  if (circleArea) {
    const r = parseFloat(circleArea[1]);
    const area = Math.PI * r * r;
    const circ = 2 * Math.PI * r;
    return {
      handled: true,
      title: 'Circle Geometry',
      answer: `Area = ${formatNum(area)} sq units (${formatNum(r * r)}π)`,
      formula: 'A = πr²   |   C = 2πr',
      steps: [
        `A = π × ${r}² = ${formatNum(r * r)}π ≈ ${formatNum(area)}`,
        `Circumference C = 2π(${r}) ≈ ${formatNum(circ)}`,
      ],
    };
  }

  const circleCirc = q.match(/circumference.*?\b(?:r|radius)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/);
  if (circleCirc) {
    const r = parseFloat(circleCirc[1]);
    const c = 2 * Math.PI * r;
    return {
      handled: true,
      title: 'Circle Circumference',
      answer: `C = ${formatNum(c)} units (${formatNum(2 * r)}π)`,
      formula: 'C = 2πr',
      steps: [`C = 2 × π × ${r} = ${formatNum(c)}`],
    };
  }

  // Triangle Heron's formula (3 sides) or base & height
  const triHeron = q.match(/triangle.*?(?:sides?|with)\s*(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(?:and\s+)?(\d+(?:\.\d+)?)/);
  if (triHeron) {
    const [a, b, c] = [parseFloat(triHeron[1]), parseFloat(triHeron[2]), parseFloat(triHeron[3])];
    const s = (a + b + c) / 2;
    const under = s * (s - a) * (s - b) * (s - c);
    if (under <= 0) {
      return {
        handled: true,
        title: 'Triangle Area (Heron)',
        answer: 'Invalid triangle sides (violates triangle inequality)',
        steps: [`Semi-perimeter s = (${a}+${b}+${c})/2 = ${s}`],
      };
    }
    const area = Math.sqrt(under);
    return {
      handled: true,
      title: "Triangle Area (Heron's Formula)",
      answer: `Area = ${formatNum(area)} sq units`,
      formula: 'A = √(s(s-a)(s-b)(s-c)), s = (a+b+c)/2',
      steps: [`Semi-perimeter s = ${formatNum(s)}`, `A = √(${formatNum(under)}) = ${formatNum(area)}`],
    };
  }

  const triBH = q.match(/area.*triangle.*base\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?).*height\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/);
  if (triBH) {
    const b = parseFloat(triBH[1]);
    const h = parseFloat(triBH[2]);
    const area = 0.5 * b * h;
    return {
      handled: true,
      title: 'Triangle Area',
      answer: `Area = ${formatNum(area)} sq units`,
      formula: 'A = ½ × base × height',
      steps: [`A = 0.5 × ${b} × ${h} = ${formatNum(area)}`],
    };
  }

  // Pythagoras
  const pyth = q.match(/(?:pythagoras|hypotenuse).*?(\d+(?:\.\d+)?)\s*(?:,|and|&|\s)\s*(\d+(?:\.\d+)?)/);
  if (pyth) {
    const a = parseFloat(pyth[1]);
    const b = parseFloat(pyth[2]);
    const c = Math.hypot(a, b);
    return {
      handled: true,
      title: 'Pythagorean Theorem',
      answer: `Hypotenuse c = ${formatNum(c)}`,
      formula: 'c = √(a² + b²)',
      steps: [`c² = ${a}² + ${b}² = ${formatNum(a * a + b * b)}`, `c = √${formatNum(a * a + b * b)} = ${formatNum(c)}`],
    };
  }

  // Sphere / Cylinder / Cone volume
  const sphereVol = q.match(/volume.*sphere.*?\b(?:r|radius)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/);
  if (sphereVol) {
    const r = parseFloat(sphereVol[1]);
    const v = (4 / 3) * Math.PI * r ** 3;
    return {
      handled: true,
      title: 'Sphere Volume',
      answer: `Volume = ${formatNum(v)} cubic units`,
      formula: 'V = (4/3)πr³',
      steps: [`V = (4/3) × π × ${r}³ = ${formatNum(v)}`],
    };
  }

  const cylVol = q.match(/volume.*cylinder.*?\b(?:r|radius)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?).*?\b(?:h|height)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/);
  if (cylVol) {
    const r = parseFloat(cylVol[1]);
    const h = parseFloat(cylVol[2]);
    const v = Math.PI * r * r * h;
    return {
      handled: true,
      title: 'Cylinder Volume',
      answer: `Volume = ${formatNum(v)} cubic units`,
      formula: 'V = πr²h',
      steps: [`V = π × ${r}² × ${h} = ${formatNum(v)}`],
    };
  }

  // Coordinate geometry: distance / midpoint / slope / line
  const ptsMatch = q.match(/\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\).*?\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/);
  if (ptsMatch && /(distance|midpoint|slope|line|gradient)/.test(q)) {
    const x1 = parseFloat(ptsMatch[1]);
    const y1 = parseFloat(ptsMatch[2]);
    const x2 = parseFloat(ptsMatch[3]);
    const y2 = parseFloat(ptsMatch[4]);
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const slope = x2 !== x1 ? (y2 - y1) / (x2 - x1) : null;
    if (q.includes('midpoint')) {
      return {
        handled: true,
        title: 'Coordinate Midpoint',
        answer: `Midpoint = (${formatNum(mx)}, ${formatNum(my)})`,
        formula: 'M = ((x₁+x₂)/2, (y₁+y₂)/2)',
        steps: [`x_m = (${x1}+${x2})/2 = ${formatNum(mx)}`, `y_m = (${y1}+${y2})/2 = ${formatNum(my)}`],
      };
    }
    if (q.includes('slope') || q.includes('gradient') || q.includes('line')) {
      if (slope === null) {
        return {
          handled: true,
          title: 'Line & Slope',
          answer: `Vertical line x = ${formatNum(x1)} (slope undefined)`,
          steps: [`Δx = 0, so the line is vertical at x = ${formatNum(x1)}`],
        };
      }
      const intercept = y1 - slope * x1;
      const bStr = intercept === 0 ? '' : intercept > 0 ? ` + ${formatNum(intercept)}` : ` - ${formatNum(-intercept)}`;
      return {
        handled: true,
        title: 'Line Equation & Slope',
        answer: `Slope m = ${formatSol(slope)}, Line: y = ${formatNum(slope)}x${bStr}`,
        formula: 'm = (y₂ - y₁) / (x₂ - x₁)',
        steps: [
          `m = (${y2} - ${y1}) / (${x2} - ${x1}) = ${formatSol(slope)}`,
          `y-intercept c = y₁ - m·x₁ = ${formatNum(intercept)}`,
        ],
      };
    }
    return {
      handled: true,
      title: 'Euclidean Distance',
      answer: `Distance = ${formatNum(dist)}`,
      formula: 'd = √((x₂ - x₁)² + (y₂ - y₁)²)',
      steps: [
        `Δx = ${formatNum(x2 - x1)}, Δy = ${formatNum(y2 - y1)}`,
        `d = √(${formatNum((x2 - x1) ** 2 + (y2 - y1) ** 2)}) = ${formatNum(dist)}`,
      ],
    };
  }

  // Mean / Median / Mode / StdDev
  const statsMatch = q.match(/(?:mean|median|mode|average|std|standard deviation)\s*(?:of|:)?\s*([-0-9.,\s]+)$/);
  if (statsMatch) {
    const nums = statsMatch[1]
      .split(/[,\s]+/)
      .map((s) => parseFloat(s))
      .filter((n) => Number.isFinite(n));
    if (nums.length >= 2) {
      const sorted = [...nums].sort((a, b) => a - b);
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
      const variance = nums.reduce((s, x) => s + (x - mean) ** 2, 0) / nums.length;
      const sd = Math.sqrt(variance);
      return {
        handled: true,
        title: 'Statistics Summary',
        answer: `Mean = ${formatNum(mean)}, Median = ${formatNum(median)}, Std Dev = ${formatNum(sd)}`,
        steps: [
          `Sorted data (n = ${nums.length}): ${sorted.join(', ')}`,
          `Sum = ${formatNum(nums.reduce((a, b) => a + b, 0))}, Mean = ${formatNum(mean)}`,
          `Median = ${formatNum(median)}, Population Std Dev σ = ${formatNum(sd)}`,
        ],
      };
    }
  }

  // GCD & LCM
  const gcdMatch = q.match(/\b(gcd|hcf|lcm)\b[^0-9]*(\d+(?:[\s,]+\d+)+)/);
  if (gcdMatch) {
    const nums = gcdMatch[2]
      .split(/[\s,]+/)
      .map((n) => parseInt(n, 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length >= 2) {
      const g = nums.reduce((a, b) => gcdInt(a, b));
      const l = nums.reduce((a, b) => lcmInt(a, b));
      return {
        handled: true,
        title: 'GCD / LCM Calculator',
        answer: gcdMatch[1] === 'lcm' ? `LCM(${nums.join(', ')}) = ${l}` : `GCD/HCF(${nums.join(', ')}) = ${g} (LCM = ${l})`,
        steps: [`GCD / HCF = ${g}`, `LCM = ${l}`],
      };
    }
  }

  // Prime check & prime factorization
  const primeMatch = q.match(/(?:prime factors?(?:\s+of)?|factorize number|is)\s+(\d+)\s*(?:prime)?\??$/);
  if (primeMatch) {
    let n = parseInt(primeMatch[1], 10);
    if (n >= 2 && n <= 1e9) {
      const orig = n;
      const factors: number[] = [];
      for (let d = 2; d * d <= n; d++) {
        while (n % d === 0) {
          factors.push(d);
          n /= d;
        }
      }
      if (n > 1) factors.push(n);
      const isPrime = factors.length === 1 && factors[0] === orig;
      return {
        handled: true,
        title: 'Prime & Factorization',
        answer: isPrime ? `${orig} is a prime number` : `${orig} = ${factors.join(' × ')}`,
        steps: [
          isPrime ? `${orig} has no divisors other than 1 and itself` : `Prime factors: ${factors.join(' × ')}`,
        ],
      };
    }
  }

  // Combinations & Permutations: "10 choose 3", "10 C 3", "10 P 3"
  const combMatch = q.match(/(\d+)\s*(choose|c|p)\s*(\d+)/);
  if (combMatch && !q.includes('convert')) {
    const n = parseInt(combMatch[1], 10);
    const k = parseInt(combMatch[3], 10);
    if (n >= k && k >= 0 && n <= 170) {
      const isPerm = combMatch[2] === 'p';
      const val = isPerm ? factorial(n) / factorial(n - k) : factorial(n) / (factorial(k) * factorial(n - k));
      return {
        handled: true,
        title: isPerm ? 'Permutations (nPr)' : 'Combinations (nCr)',
        answer: `${n}${isPerm ? 'P' : 'C'}${k} = ${formatNum(val)}`,
        formula: isPerm ? 'nPr = n! / (n - r)!' : 'nCr = n! / (r! (n - r)!)',
        steps: [`Calculated ${n}! / ... = ${formatNum(val)}`],
      };
    }
  }

  // Simple & Compound Interest
  const interestMatch = q.match(/(simple|compound)\s+interest.*?p\s*=?\s*(\d+(?:\.\d+)?).*?r\s*=?\s*(\d+(?:\.\d+)?).*?t\s*=?\s*(\d+(?:\.\d+)?)/);
  if (interestMatch) {
    const p = parseFloat(interestMatch[2]);
    const r = parseFloat(interestMatch[3]);
    const t = parseFloat(interestMatch[4]);
    if (interestMatch[1] === 'simple') {
      const si = (p * r * t) / 100;
      return {
        handled: true,
        title: 'Simple Interest',
        answer: `SI = ${formatNum(si)}, Total Amount = ${formatNum(p + si)}`,
        formula: 'SI = (P × R × T) / 100',
        steps: [`SI = (${p} × ${r} × ${t}) / 100 = ${formatNum(si)}`, `Amount = P + SI = ${formatNum(p + si)}`],
      };
    }
    const amount = p * Math.pow(1 + r / 100, t);
    return {
      handled: true,
      title: 'Compound Interest',
      answer: `CI = ${formatNum(amount - p)}, Total Amount = ${formatNum(amount)}`,
      formula: 'A = P(1 + R/100)^T',
      steps: [`A = ${p} × (1 + ${r}/100)^${t} = ${formatNum(amount)}`, `CI = A - P = ${formatNum(amount - p)}`],
    };
  }

  // Two-number sum & difference word problem
  const sumDiffMatch = q.match(/sum.*?(\d+(?:\.\d+)?).*difference.*?(\d+(?:\.\d+)?)/);
  if (sumDiffMatch) {
    const sum = parseFloat(sumDiffMatch[1]);
    const diff = parseFloat(sumDiffMatch[2]);
    const x = (sum + diff) / 2;
    const y = (sum - diff) / 2;
    return {
      handled: true,
      title: 'Word Problem Solver',
      answer: `The two numbers are ${formatNum(x)} and ${formatNum(y)}`,
      steps: [
        `Let x + y = ${sum} and x - y = ${diff}`,
        `Add both equations: 2x = ${sum + diff} ⇒ x = ${formatNum(x)}`,
        `Subtract: y = ${sum} - ${formatNum(x)} = ${formatNum(y)}`,
      ],
    };
  }

  // Ratio split / proportion: "divide 120 in ratio 2:3"
  const ratioSplit = q.match(/(?:divide|split|share)\s+(\d+(?:\.\d+)?)\s+(?:in\s+(?:the\s+)?ratio\s+)(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)(?:\s*:\s*(\d+(?:\.\d+)?))?/);
  if (ratioSplit) {
    const total = parseFloat(ratioSplit[1]);
    const parts = [parseFloat(ratioSplit[2]), parseFloat(ratioSplit[3])];
    if (ratioSplit[4]) parts.push(parseFloat(ratioSplit[4]));
    const partSum = parts.reduce((a, b) => a + b, 0);
    const shares = parts.map((p) => formatNum((total * p) / partSum));
    return {
      handled: true,
      title: 'Ratio Division Solver',
      answer: `Shares are ${shares.join(' : ')}`,
      steps: [
        `Sum of ratio parts = ${parts.join(' + ')} = ${partSum}`,
        `Each share = Total × (part / ${partSum}) ⇒ ${shares.join(', ')}`,
      ],
    };
  }

  // Arithmetic / Geometric Progression (AP / GP)
  const apMatch = q.match(/\bap\b.*?a\s*=?\s*(-?\d+(?:\.\d+)?).*?d\s*=?\s*(-?\d+(?:\.\d+)?).*?n\s*=?\s*(\d+)/);
  if (apMatch) {
    const a = parseFloat(apMatch[1]);
    const d = parseFloat(apMatch[2]);
    const n = parseInt(apMatch[3], 10);
    const an = a + (n - 1) * d;
    const sn = (n / 2) * (2 * a + (n - 1) * d);
    return {
      handled: true,
      title: 'Arithmetic Progression (AP)',
      answer: `a_${n} = ${formatNum(an)}, Sum S_${n} = ${formatNum(sn)}`,
      formula: 'aₙ = a + (n-1)d   |   Sₙ = (n/2)[2a + (n-1)d]',
      steps: [
        `a_${n} = ${a} + (${n}-1)×(${d}) = ${formatNum(an)}`,
        `S_${n} = (${n}/2)×[2(${a}) + (${n}-1)(${d})] = ${formatNum(sn)}`,
      ],
    };
  }

  const gpMatch = q.match(/\bgp\b.*?a\s*=?\s*(-?\d+(?:\.\d+)?).*?r\s*=?\s*(-?\d+(?:\.\d+)?).*?n\s*=?\s*(\d+)/);
  if (gpMatch) {
    const a = parseFloat(gpMatch[1]);
    const r = parseFloat(gpMatch[2]);
    const n = parseInt(gpMatch[3], 10);
    const an = a * Math.pow(r, n - 1);
    const sn = Math.abs(r - 1) < 1e-10 ? a * n : (a * (Math.pow(r, n) - 1)) / (r - 1);
    return {
      handled: true,
      title: 'Geometric Progression (GP)',
      answer: `a_${n} = ${formatNum(an)}, Sum S_${n} = ${formatNum(sn)}`,
      formula: 'aₙ = a·rⁿ⁻¹   |   Sₙ = a(rⁿ - 1)/(r - 1)',
      steps: [
        `a_${n} = ${a} × (${r})^(${n}-1) = ${formatNum(an)}`,
        `S_${n} = ${formatNum(sn)}`,
      ],
    };
  }

  // Profit / Loss %
  const plMatch = q.match(/(?:cp|cost price)\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?).*?(?:sp|selling price)\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/);
  if (plMatch) {
    const cp = parseFloat(plMatch[1]);
    const sp = parseFloat(plMatch[2]);
    const diff = sp - cp;
    const pct = cp !== 0 ? (Math.abs(diff) / cp) * 100 : 0;
    const isProfit = diff >= 0;
    return {
      handled: true,
      title: isProfit ? 'Profit Calculation' : 'Loss Calculation',
      answer: `${isProfit ? 'Profit' : 'Loss'} = ${formatNum(Math.abs(diff))} (${formatNum(pct)}%)`,
      formula: isProfit ? 'Profit % = ((SP − CP) / CP) × 100' : 'Loss % = ((CP − SP) / CP) × 100',
      steps: [
        `Difference = |${sp} − ${cp}| = ${formatNum(Math.abs(diff))}`,
        `Percentage = (${formatNum(Math.abs(diff))} / ${cp}) × 100 = ${formatNum(pct)}%`,
      ],
    };
  }

  return null;
}

function tryLinearInequality(query: string): MathResult | null {
  const clean = stripMathPreamble(query);
  const ineqMatch = clean.match(/^(.+?)\s*(<=|>=|<|>)\s*(.+)$/);
  if (!ineqMatch) return null;
  const [, lhs, op, rhs] = ineqMatch;
  const v = detectSingleVariable(clean);
  if (!v) return null;
  const lp = parseSymbolicPoly(lhs, v);
  const rp = parseSymbolicPoly(rhs, v);
  if (!lp || !rp) return null;
  const net = trimPoly(addPoly(lp, rp, -1));
  if (net.length !== 2) return null;
  const [c, a] = net;
  const bound = -c / a;
  const flipOp: Record<string, string> = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
  const finalOp = a < 0 ? flipOp[op] : op;
  return {
    handled: true,
    title: 'Linear Inequality Solver',
    answer: `${v} ${finalOp} ${formatSol(bound)}`,
    steps: [
      `Rearrange: ${formatNum(a)}${v} ${op} ${formatNum(-c)}`,
      a < 0
        ? `Divide by negative ${formatNum(a)} and flip the inequality sign: ${v} ${finalOp} ${formatSol(bound)}`
        : `Divide by ${formatNum(a)}: ${v} ${finalOp} ${formatSol(bound)}`,
    ],
  };
}

function tryPercentage(query: string): MathResult | null {
  const m = query
    .toLowerCase()
    .match(/(\d+(?:\.\d+)?)\s*%\s*(?:of)\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const pct = parseFloat(m[1]);
  const base = parseFloat(m[2]);
  const res = (pct / 100) * base;
  return {
    handled: true,
    title: 'Percentage Calculation',
    answer: `${pct}% of ${base} = ${formatNum(res)}`,
    steps: [
      `Convert percentage to decimal: ${pct}% = ${pct} / 100 = ${formatNum(pct / 100)}`,
      `Multiply by ${base}: ${formatNum(pct / 100)} × ${base} = ${formatNum(res)}`,
    ],
  };
}

function tryUnitConversion(query: string): MathResult | null {
  const m = query
    .toLowerCase()
    .match(/(?:convert\s+)?(\d+(?:\.\d+)?)\s*(km\/h|m\/s|km|m|cm|mm|mi|ft|in|kg|g|mg|lb|c|f|k|hrs?|hours?|mins?|minutes?|s|l|ml|deg|rad)\s+(?:to|in|into)\s+(km\/h|m\/s|km|m|cm|mm|mi|ft|in|kg|g|mg|lb|c|f|k|hrs?|hours?|mins?|minutes?|s|l|ml|deg|rad)\b/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  const normUnit = (u: string) =>
    u
      .replace(/hours?|hrs?/, 'hr')
      .replace(/minutes?|mins?/, 'min');
  const from = normUnit(m[2]);
  const to = normUnit(m[3]);

  const lengthFactors: Record<string, number> = {
    mm: 0.001,
    cm: 0.01,
    m: 1,
    km: 1000,
    in: 0.0254,
    ft: 0.3048,
    mi: 1609.344,
  };
  const massFactors: Record<string, number> = { mg: 0.001, g: 1, kg: 1000, lb: 453.59237 };
  const timeFactors: Record<string, number> = { s: 1, min: 60, hr: 3600 };
  const volFactors: Record<string, number> = { ml: 0.001, l: 1 };
  const speedFactors: Record<string, number> = { 'm/s': 1, 'km/h': 1 / 3.6 };

  let out: number | null = null;
  let rule = '';

  if (lengthFactors[from] && lengthFactors[to]) {
    out = (val * lengthFactors[from]) / lengthFactors[to];
    rule = `1 ${from} = ${formatNum(lengthFactors[from] / lengthFactors[to])} ${to}`;
  } else if (massFactors[from] && massFactors[to]) {
    out = (val * massFactors[from]) / massFactors[to];
    rule = `1 ${from} = ${formatNum(massFactors[from] / massFactors[to])} ${to}`;
  } else if (timeFactors[from] && timeFactors[to]) {
    out = (val * timeFactors[from]) / timeFactors[to];
    rule = `1 ${from} = ${formatNum(timeFactors[from] / timeFactors[to])} ${to}`;
  } else if (volFactors[from] && volFactors[to]) {
    out = (val * volFactors[from]) / volFactors[to];
    rule = `1 ${from} = ${formatNum(volFactors[from] / volFactors[to])} ${to}`;
  } else if (speedFactors[from] && speedFactors[to]) {
    out = (val * speedFactors[from]) / speedFactors[to];
    rule = `1 m/s = 3.6 km/h`;
  } else if (from === 'deg' && to === 'rad') {
    out = (val * Math.PI) / 180;
    rule = `radians = degrees × π / 180`;
  } else if (from === 'rad' && to === 'deg') {
    out = (val * 180) / Math.PI;
    rule = `degrees = radians × 180 / π`;
  } else if (from === 'c' && to === 'f') {
    out = (val * 9) / 5 + 32;
    rule = `°F = (°C × 9/5) + 32`;
  } else if (from === 'f' && to === 'c') {
    out = ((val - 32) * 5) / 9;
    rule = `°C = (°F − 32) × 5/9`;
  } else if (from === 'c' && to === 'k') {
    out = val + 273.15;
    rule = `K = °C + 273.15`;
  } else if (from === 'k' && to === 'c') {
    out = val - 273.15;
    rule = `°C = K - 273.15`;
  }

  if (out === null) return null;
  return {
    handled: true,
    title: 'Unit Conversion',
    answer: `${val} ${from} = ${formatNum(out)} ${to}`,
    steps: [`Conversion rule: ${rule}`, `Result: ${formatNum(out)} ${to}`],
  };
}

export function solveOfflineMath(query: string): MathResult | null {
  const sys = trySolveSystem(query);
  if (sys) return sys;

  const calc = tryCalculus(query);
  if (calc) return calc;

  const factExp = tryFactorOrExpand(query);
  if (factExp) return factExp;

  const ineq = tryLinearInequality(query);
  if (ineq) return ineq;

  const eq = trySolveEquation(query);
  if (eq) return eq;

  const geom = tryGeometryAndApplied(query);
  if (geom) return geom;

  const pct = tryPercentage(query);
  if (pct) return pct;

  const conv = tryUnitConversion(query);
  if (conv) return conv;

  // Strip common prompt phrasing for pure arithmetic / scientific math
  const stripped = stripMathPreamble(query)
    .toLowerCase()
    .replace(/^=\s*/, '')
    .replace(/\s*=\s*$/, '')
    .trim();

  if (
    /[0-9]/.test(stripped) &&
    /[+\-*/^()!]|²|³|√|sqrt|cbrt|sin|cos|tan|csc|sec|cot|asin|acos|atan|log|ln|abs|pi/.test(stripped)
  ) {
    const val = evalWithVars(stripped);
    if (val !== null) {
      return {
        handled: true,
        title: 'Offline Math Calculator',
        answer: `${stripped} = ${formatSol(val)}`,
        steps: [
          `Parsed expression: ${stripped}`,
          `Evaluated locally on-device (trig uses degrees): ${formatSol(val)}`,
        ],
      };
    }
  }

  return null;
}
