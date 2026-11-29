// Safe, 100% offline recursive-descent math evaluator & equation solver (no eval, no network).

export interface MathResult {
  handled: boolean;
  title: string;
  answer: string;
  steps: string[];
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return 'Undefined';
  if (Math.abs(n) < 1e-12) return '0';
  const rounded = Math.round(n * 1e8) / 1e8;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

// Recursive descent parser for arithmetic + scientific functions
function evalExpression(rawExpr: string): number | null {
  const expr = rawExpr
    .toLowerCase()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\bpi\b/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E))
    .replace(/\s+/g, '');

  if (!expr || !/^[0-9a-z.+\-*/^()%]+$/.test(expr)) return null;

  let pos = 0;

  function peek(): string {
    return expr[pos] || '';
  }

  function consume(): string {
    return expr[pos++] || '';
  }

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
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Missing closing parenthesis');
      return val;
    }

    // Function names
    const fnMatch = expr.slice(pos).match(/^(sqrt|sin|cos|tan|log|ln|abs|round)/);
    if (fnMatch) {
      const fn = fnMatch[1];
      pos += fn.length;
      if (peek() !== '(') throw new Error('Expected "(" after ' + fn);
      consume();
      const arg = parseExpression();
      if (consume() !== ')') throw new Error('Expected ")"');
      switch (fn) {
        case 'sqrt':
          if (arg < 0) throw new Error('Square root of negative number');
          return Math.sqrt(arg);
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'log':
          if (arg <= 0) throw new Error('Logarithm undefined for <= 0');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Natural log undefined for <= 0');
          return Math.log(arg);
        case 'abs':
          return Math.abs(arg);
        case 'round':
          return Math.round(arg);
      }
    }

    const numMatch = expr.slice(pos).match(/^(\d+(\.\d+)?|\.\d+)/);
    if (numMatch) {
      pos += numMatch[1].length;
      return parseFloat(numMatch[1]);
    }
    throw new Error('Unexpected token');
  }

  try {
    const result = parseExpression();
    if (pos !== expr.length || Number.isNaN(result)) return null;
    return result;
  } catch {
    return null;
  }
}

function parseLinearSide(side: string): { coeffX: number; constant: number } | null {
  const clean = side.replace(/\s+/g, '').replace(/−/g, '-');
  if (!clean || /[^0-9x.+\-*/]/.test(clean)) return null;
  const normalized = clean.replace(/-/g, '+-');
  const terms = normalized.split('+').filter(Boolean);
  let coeffX = 0;
  let constant = 0;

  for (const term of terms) {
    if (term.includes('x')) {
      const idx = term.indexOf('x');
      if (idx !== term.length - 1) return null;
      const prefix = term.slice(0, idx).replace(/\*$/, '');
      if (prefix === '' || prefix === '+') coeffX += 1;
      else if (prefix === '-') coeffX -= 1;
      else {
        const val = Number(prefix);
        if (Number.isNaN(val)) return null;
        coeffX += val;
      }
    } else {
      const val = evalExpression(term);
      if (val === null) return null;
      constant += val;
    }
  }
  return { coeffX, constant };
}

function trySolveQuadratic(query: string): MathResult | null {
  const cleaned = query
    .toLowerCase()
    .replace(/solve|find roots of|equation|:|\?/g, '')
    .replace(/\s+/g, '');
  if (!cleaned.includes('x^2') && !cleaned.includes('x²')) return null;

  const eq = cleaned.replace(/x²/g, 'x^2');
  const parts = eq.split('=');
  if (parts.length > 2) return null;
  const lhs = parts[0];
  const rhs = parts[1] ?? '0';
  if (rhs !== '0') return null;

  const normalized = lhs.replace(/-/g, '+-');
  const terms = normalized.split('+').filter(Boolean);
  let a = 0;
  let b = 0;
  let c = 0;

  for (const term of terms) {
    if (term.endsWith('x^2')) {
      const p = term.slice(0, -3).replace(/\*$/, '');
      a += p === '' || p === '+' ? 1 : p === '-' ? -1 : Number(p);
    } else if (term.endsWith('x')) {
      const p = term.slice(0, -1).replace(/\*$/, '');
      b += p === '' || p === '+' ? 1 : p === '-' ? -1 : Number(p);
    } else {
      c += Number(term);
    }
    if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(c)) return null;
  }

  if (a === 0) return null;
  const disc = b * b - 4 * a * c;
  const steps = [
    `Standard form: ${formatNum(a)}x² + (${formatNum(b)})x + (${formatNum(c)}) = 0`,
    `Discriminant Δ = b² - 4ac = (${formatNum(b)})² - 4(${formatNum(a)})(${formatNum(c)}) = ${formatNum(disc)}`,
  ];

  if (disc > 0) {
    const r1 = (-b + Math.sqrt(disc)) / (2 * a);
    const r2 = (-b - Math.sqrt(disc)) / (2 * a);
    steps.push(`Two real roots: x = (-b ± √Δ) / 2a`);
    steps.push(`x₁ = ${formatNum(r1)}, x₂ = ${formatNum(r2)}`);
    return {
      handled: true,
      title: 'Quadratic Equation Solver',
      answer: `x₁ = ${formatNum(r1)} and x₂ = ${formatNum(r2)}`,
      steps,
    };
  }
  if (disc === 0) {
    const r = -b / (2 * a);
    steps.push(`One repeated real root: x = -b / 2a = ${formatNum(r)}`);
    return {
      handled: true,
      title: 'Quadratic Equation Solver',
      answer: `x = ${formatNum(r)} (repeated root)`,
      steps,
    };
  }
  const realPart = formatNum(-b / (2 * a));
  const imagPart = formatNum(Math.sqrt(-disc) / Math.abs(2 * a));
  steps.push(`Complex conjugate roots because Δ < 0`);
  return {
    handled: true,
    title: 'Quadratic Equation Solver',
    answer: `x = ${realPart} ± ${imagPart}i`,
    steps,
  };
}

function trySolveLinear(query: string): MathResult | null {
  const cleaned = query
    .toLowerCase()
    .replace(/solve|find x in|for x|:|\?/g, '')
    .trim();
  if (!cleaned.includes('=') || !cleaned.includes('x')) return null;
  const parts = cleaned.split('=');
  if (parts.length !== 2) return null;

  const left = parseLinearSide(parts[0]);
  const right = parseLinearSide(parts[1]);
  if (!left || !right) return null;

  const netX = left.coeffX - right.coeffX;
  const netConst = right.constant - left.constant;

  if (netX === 0) {
    return {
      handled: true,
      title: 'Linear Equation Solver',
      answer: netConst === 0 ? 'Infinite solutions (identity)' : 'No solution',
      steps: [`Left x terms - Right x terms = 0`, `Constant balance = ${formatNum(netConst)}`],
    };
  }

  const x = netConst / netX;
  return {
    handled: true,
    title: 'Linear Equation Solver',
    answer: `x = ${formatNum(x)}`,
    steps: [
      `Combine x terms on the left: ${formatNum(netX)}x = ${formatNum(netConst)}`,
      `Divide both sides by ${formatNum(netX)}: x = ${formatNum(netConst)} / ${formatNum(netX)} = ${formatNum(x)}`,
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
    .match(/convert\s+(\d+(?:\.\d+)?)\s*(km|m|cm|mm|kg|g|mg|c|f|hrs?|hours?|mins?|minutes?|s)\s+(?:to|in)\s+(km|m|cm|mm|kg|g|mg|c|f|hrs?|hours?|mins?|minutes?|s)/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  const from = m[2].replace(/hours?/, 'hr').replace(/hrs/, 'hr').replace(/minutes?/, 'min').replace(/mins/, 'min');
  const to = m[3].replace(/hours?/, 'hr').replace(/hrs/, 'hr').replace(/minutes?/, 'min').replace(/mins/, 'min');

  const lengthFactors: Record<string, number> = { mm: 0.001, cm: 0.01, m: 1, km: 1000 };
  const massFactors: Record<string, number> = { mg: 0.001, g: 1, kg: 1000 };
  const timeFactors: Record<string, number> = { s: 1, min: 60, hr: 3600 };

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
  } else if (from === 'c' && to === 'f') {
    out = (val * 9) / 5 + 32;
    rule = `°F = (°C × 9/5) + 32`;
  } else if (from === 'f' && to === 'c') {
    out = ((val - 32) * 5) / 9;
    rule = `°C = (°F − 32) × 5/9`;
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
  const quad = trySolveQuadratic(query);
  if (quad) return quad;

  const lin = trySolveLinear(query);
  if (lin) return lin;

  const pct = tryPercentage(query);
  if (pct) return pct;

  const conv = tryUnitConversion(query);
  if (conv) return conv;

  // Strip common prompt phrasing for pure arithmetic / scientific math
  const stripped = query
    .toLowerCase()
    .replace(/^(what is|calculate|compute|evaluate|solve|find|=)\s+/i, '')
    .replace(/\?+$/, '')
    .trim();

  if (/[0-9]/.test(stripped) && /[+\-*/^()]|sqrt|sin|cos|tan|log|ln/.test(stripped)) {
    const val = evalExpression(stripped);
    if (val !== null) {
      return {
        handled: true,
        title: 'Offline Math Calculator',
        answer: `${stripped} = ${formatNum(val)}`,
        steps: [
          `Parsed expression: ${stripped}`,
          `Computed locally on-device (trig functions use degrees): ${formatNum(val)}`,
        ],
      };
    }
  }

  return null;
}
