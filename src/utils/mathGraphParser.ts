// 100% Offline Safe Math AST Parser & Evaluator for Desmos-Style Graphing Studio
// Zero eval() / new Function() — pure recursive-descent parser supporting:
//  - Explicit: y = f(x)  or bare f(x)
//  - Inequalities: y < f(x), y <= f(x), y > f(x), y >= f(x)
//  - Vertical / x-in-terms-of-y: x = g(y), x <= g(y), ...
//  - Implicit relations: x^2 + y^2 = 25, (x-1)^2/9 + y^2/4 = 1, inequalities F(x,y) < G(x,y)
//  - Polar curves: r = 3*cos(4*theta), r = 2 + 2*sin(theta)
//  - Points: (2, 3) or (a, b)
//  - Parameters / Sliders: auto-detects free variables like a, b, c, m, k, n, p, q, h

export type AstNode =
  | { kind: 'num'; value: number }
  | { kind: 'var'; name: string }
  | { kind: 'unary'; op: '-' | '+'; arg: AstNode }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { kind: 'call'; fn: string; args: AstNode[] };

export type ComparatorOp = '=' | '<' | '<=' | '>' | '>=';

export type ParsedGraphItem =
  | {
      type: 'explicit_y';
      expr: AstNode;
      cmp: ComparatorOp;
      params: string[];
    }
  | {
      type: 'explicit_x';
      expr: AstNode;
      cmp: ComparatorOp;
      params: string[];
    }
  | {
      type: 'polar';
      expr: AstNode;
      params: string[];
    }
  | {
      type: 'implicit';
      diffExpr: AstNode; // lhs - rhs
      cmp: ComparatorOp;
      params: string[];
    }
  | {
      type: 'point';
      xExpr: AstNode;
      yExpr: AstNode;
      params: string[];
    }
  | {
      type: 'invalid';
      error: string;
      params: string[];
    };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'csc',
  'sec',
  'cot',
  'asin',
  'arcsin',
  'acos',
  'arccos',
  'atan',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'sqrt',
  'abs',
  'ln',
  'log',
  'log10',
  'log2',
  'exp',
  'floor',
  'ceil',
  'round',
  'sign',
  'min',
  'max',
]);

interface Token {
  type: 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma';
  value: string;
}

function normalizeMathText(raw: string): string {
  return raw
    .replace(/π/g, 'pi')
    .replace(/θ/g, 'theta')
    .replace(/√/g, 'sqrt')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .trim();
}

function tokenize(src: string): Token[] {
  const s = normalizeMathText(src);
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      let dots = 0;
      while (j < s.length && (/[0-9]/.test(s[j]) || (s[j] === '.' && dots === 0))) {
        if (s[j] === '.') dots++;
        j++;
      }
      // Scientific notation like 1e-3
      if ((s[j] === 'e' || s[j] === 'E') && j + 1 < s.length && /[0-9+\-]/.test(s[j + 1])) {
        let k = j + 1;
        if (s[k] === '+' || s[k] === '-') k++;
        if (k < s.length && /[0-9]/.test(s[k])) {
          while (k < s.length && /[0-9]/.test(s[k])) k++;
          j = k;
        }
      }
      rawTokens.push({ type: 'num', value: s.slice(i, j) });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j++;
      const word = s.slice(i, j);
      const low = word.toLowerCase();
      if (FUNCTIONS.has(low) || low === 'pi' || low === 'tau' || low === 'theta') {
        rawTokens.push({ type: 'id', value: low });
      } else if (word.length > 1) {
        // Split implicit multiplication like "2xy" or "mx" into single-letter variables
        for (const letter of word) {
          rawTokens.push({ type: 'id', value: letter });
        }
      } else {
        rawTokens.push({ type: 'id', value: word });
      }
      i = j;
      continue;
    }
    if (ch === '(' || ch === '[') {
      rawTokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')' || ch === ']') {
      rawTokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      rawTokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      rawTokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '|') {
      // Allow |x| style later? Throw clear syntax hint if unmatched
      throw new Error(`Use abs(...) instead of |...|`);
    }
    throw new Error(`Unexpected symbol "${ch}"`);
  }

  // Insert implicit '*' between adjacent terms:
  // num id | num lparen | id lparen (when id is NOT a function!) | rparen id | rparen num | rparen lparen | id id
  const out: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const cur = rawTokens[idx];
    if (idx > 0) {
      const prev = rawTokens[idx - 1];
      const prevIsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'id' && !FUNCTIONS.has(prev.value));
      const curStartsVal =
        cur.type === 'num' || cur.type === 'id' || cur.type === 'lparen';
      if (prevIsVal && curStartsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }
  return out;
}

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): AstNode {
    if (this.tokens.length === 0) throw new Error('Empty expression');
    const node = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error(`Unexpected "${this.tokens[this.pos].value}"`);
    }
    return node;
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '+' || this.peek()!.value === '-')) {
      const op = this.consume().value as '+' | '-';
      const right = this.parseMulDiv();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseMulDiv(): AstNode {
    let left = this.parseUnary();
    while (this.peek()?.type === 'op' && (this.peek()!.value === '*' || this.peek()!.value === '/')) {
      const op = this.consume().value as '*' | '/';
      const right = this.parseUnary();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  private parseUnary(): AstNode {
    if (this.peek()?.type === 'op' && (this.peek()!.value === '-' || this.peek()!.value === '+')) {
      const op = this.consume().value as '-' | '+';
      const arg = this.parseUnary();
      return { kind: 'unary', op, arg };
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const base = this.parsePrimary();
    if (this.peek()?.type === 'op' && this.peek()!.value === '^') {
      this.consume();
      const exp = this.parseUnary(); // Right-associative: 2^3^2 and x^-2
      return { kind: 'binary', op: '^', left: base, right: exp };
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();
    if (!tok) throw new Error('Incomplete expression');

    if (tok.type === 'num') {
      this.consume();
      const v = Number(tok.value);
      if (!Number.isFinite(v)) throw new Error(`Invalid number "${tok.value}"`);
      return { kind: 'num', value: v };
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      if (this.peek()?.type !== 'rparen') throw new Error('Missing closing ")"');
      this.consume();
      return inner;
    }

    if (tok.type === 'id') {
      this.consume();
      if (FUNCTIONS.has(tok.value)) {
        if (this.peek()?.type === 'lparen') {
          this.consume();
          const args: AstNode[] = [];
          if (this.peek()?.type !== 'rparen') {
            args.push(this.parseAddSub());
            while (this.peek()?.type === 'comma') {
              this.consume();
              args.push(this.parseAddSub());
            }
          }
          if (this.peek()?.type !== 'rparen') throw new Error(`Missing ")" after ${tok.value}(...)`);
          this.consume();
          return { kind: 'call', fn: tok.value, args };
        }
        // Allow shorthand like sin x without parens
        const arg = this.parseUnary();
        return { kind: 'call', fn: tok.value, args: [arg] };
      }
      return { kind: 'var', name: tok.value };
    }

    throw new Error(`Unexpected "${tok.value}"`);
  }
}

export function parseMathExpr(raw: string): AstNode {
  return new Parser(tokenize(raw)).parse();
}

function collectVars(node: AstNode, out: Set<string>): void {
  switch (node.kind) {
    case 'num':
      return;
    case 'var':
      out.add(node.name);
      return;
    case 'unary':
      collectVars(node.arg, out);
      return;
    case 'binary':
      collectVars(node.left, out);
      collectVars(node.right, out);
      return;
    case 'call':
      for (const a of node.args) collectVars(a, out);
      return;
  }
}

export function evalAst(node: AstNode, env: Record<string, number>): number {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var': {
      if (node.name in env) return env[node.name];
      if (node.name in CONSTANTS) return CONSTANTS[node.name];
      return NaN;
    }
    case 'unary': {
      const v = evalAst(node.arg, env);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const a = evalAst(node.left, env);
      const b = evalAst(node.right, env);
      switch (node.op) {
        case '+':
          return a + b;
        case '-':
          return a - b;
        case '*':
          return a * b;
        case '/':
          return b === 0 ? NaN : a / b;
        case '^':
          return Math.pow(a, b);
      }
    }
    case 'call': {
      const vals = node.args.map((a) => evalAst(a, env));
      const x = vals[0] ?? NaN;
      switch (node.fn) {
        case 'sin':
          return Math.sin(x);
        case 'cos':
          return Math.cos(x);
        case 'tan':
          return Math.tan(x);
        case 'csc':
          return 1 / Math.sin(x);
        case 'sec':
          return 1 / Math.cos(x);
        case 'cot':
          return 1 / Math.tan(x);
        case 'asin':
        case 'arcsin':
          return Math.asin(x);
        case 'acos':
        case 'arccos':
          return Math.acos(x);
        case 'atan':
        case 'arctan':
          return Math.atan(x);
        case 'sinh':
          return Math.sinh(x);
        case 'cosh':
          return Math.cosh(x);
        case 'tanh':
          return Math.tanh(x);
        case 'sqrt':
          return x < 0 ? NaN : Math.sqrt(x);
        case 'abs':
          return Math.abs(x);
        case 'ln':
          return x <= 0 ? NaN : Math.log(x);
        case 'log':
        case 'log10':
          return x <= 0 ? NaN : Math.log10(x);
        case 'log2':
          return x <= 0 ? NaN : Math.log2(x);
        case 'exp':
          return Math.exp(x);
        case 'floor':
          return Math.floor(x);
        case 'ceil':
          return Math.ceil(x);
        case 'round':
          return Math.round(x);
        case 'sign':
          return Math.sign(x);
        case 'min':
          return Math.min(...vals);
        case 'max':
          return Math.max(...vals);
        default:
          return NaN;
      }
    }
  }
}

export function parseGraphInput(rawInput: string): ParsedGraphItem {
  const s = normalizeMathText(rawInput);
  if (!s) {
    return { type: 'invalid', error: 'Type an equation like y = x^2 - 4', params: [] };
  }

  try {
    // Point literal: (xExpr, yExpr)
    if (s.startsWith('(') && s.endsWith(')') && !s.includes('=') && !s.includes('<') && !s.includes('>')) {
      const inner = s.slice(1, -1);
      // Split at top-level comma
      let depth = 0;
      let commaIdx = -1;
      for (let i = 0; i < inner.length; i++) {
        if (inner[i] === '(') depth++;
        else if (inner[i] === ')') depth--;
        else if (inner[i] === ',' && depth === 0) {
          commaIdx = i;
          break;
        }
      }
      if (commaIdx > 0) {
        const xExpr = parseMathExpr(inner.slice(0, commaIdx));
        const yExpr = parseMathExpr(inner.slice(commaIdx + 1));
        const vars = new Set<string>();
        collectVars(xExpr, vars);
        collectVars(yExpr, vars);
        const params = filterSliderVars(vars, ['x', 'y', 'theta', 'r']);
        return { type: 'point', xExpr, yExpr, params };
      }
    }

    // Check comparator (=, <=, >=, <, >)
    const relMatch = s.match(/^(.*?)(<=|>=|=|<|>)(.*)$/);
    if (!relMatch) {
      // Bare expression f(x): treat as y = f(x)
      const expr = parseMathExpr(s);
      const vars = new Set<string>();
      collectVars(expr, vars);
      const params = filterSliderVars(vars, ['x', 'y']);
      return { type: 'explicit_y', expr, cmp: '=', params };
    }

    const lhsStr = relMatch[1].trim();
    const cmp = relMatch[2] as ComparatorOp;
    const rhsStr = relMatch[3].trim();

    if (!lhsStr || !rhsStr) {
      return { type: 'invalid', error: 'Complete both sides of the equation', params: [] };
    }

    // Explicit y = f(x) or f(x) = y
    if (/^(y|f\s*\(\s*x\s*\))$/i.test(lhsStr)) {
      const rhs = parseMathExpr(rhsStr);
      const rhsVars = new Set<string>();
      collectVars(rhs, rhsVars);
      if (!rhsVars.has('y')) {
        return {
          type: 'explicit_y',
          expr: rhs,
          cmp,
          params: filterSliderVars(rhsVars, ['x', 'y']),
        };
      }
    }
    if (cmp === '=' && /^(y|f\s*\(\s*x\s*\))$/i.test(rhsStr)) {
      const lhs = parseMathExpr(lhsStr);
      const lhsVars = new Set<string>();
      collectVars(lhs, lhsVars);
      if (!lhsVars.has('y')) {
        return {
          type: 'explicit_y',
          expr: lhs,
          cmp: '=',
          params: filterSliderVars(lhsVars, ['x', 'y']),
        };
      }
    }

    // Explicit x = g(y)
    if (lhsStr === 'x') {
      const rhs = parseMathExpr(rhsStr);
      const rhsVars = new Set<string>();
      collectVars(rhs, rhsVars);
      if (!rhsVars.has('x')) {
        return {
          type: 'explicit_x',
          expr: rhs,
          cmp,
          params: filterSliderVars(rhsVars, ['x', 'y']),
        };
      }
    }

    // Polar: r = f(theta)
    if (cmp === '=' && lhsStr === 'r') {
      const rhs = parseMathExpr(rhsStr);
      const rhsVars = new Set<string>();
      collectVars(rhs, rhsVars);
      return {
        type: 'polar',
        expr: rhs,
        params: filterSliderVars(rhsVars, ['x', 'y', 'r', 'theta', 't']),
      };
    }

    // General implicit equation or inequality: lhs - rhs = 0
    const lhsAst = parseMathExpr(lhsStr);
    const rhsAst = parseMathExpr(rhsStr);
    const diffExpr: AstNode = { kind: 'binary', op: '-', left: lhsAst, right: rhsAst };
    const vars = new Set<string>();
    collectVars(diffExpr, vars);
    return {
      type: 'implicit',
      diffExpr,
      cmp,
      params: filterSliderVars(vars, ['x', 'y']),
    };
  } catch (err) {
    return {
      type: 'invalid',
      error: err instanceof Error ? err.message : 'Syntax error',
      params: [],
    };
  }
}

function filterSliderVars(vars: Set<string>, reserved: string[]): string[] {
  const res = new Set(reserved);
  const out: string[] = [];
  for (const v of vars) {
    const low = v.toLowerCase();
    if (low in CONSTANTS || res.has(low) || res.has(v)) continue;
    out.push(v);
  }
  return out.sort();
}

// ---------- Variable Error & Syntax Inconsistency Analyzer ----------

export interface SyntaxHighlightSpan {
  start: number;
  end: number;
  text: string;
  severity: 'error' | 'warning' | 'ok';
  code?: string;
}

export interface EquationIssue {
  id: string;
  severity: 'error' | 'warning';
  code: string;
  message: string;
  start: number;
  end: number;
  suggestion?: string;
}

export interface EquationDiagnostic {
  raw: string;
  isValid: boolean;
  hasErrors: boolean;
  hasWarnings: boolean;
  spans: SyntaxHighlightSpan[];
  issues: EquationIssue[];
  fixedExpression: string | null;
}

const KNOWN_WORDS = new Set([
  ...FUNCTIONS,
  'pi',
  'tau',
  'theta',
  'e',
  'x',
  'y',
  'r',
  't',
]);

const FUNCTION_PREFIXES = [
  'arcsin',
  'arccos',
  'arctan',
  'sqrt',
  'sinh',
  'cosh',
  'tanh',
  'log10',
  'log2',
  'asin',
  'acos',
  'atan',
  'ceil',
  'floor',
  'round',
  'sign',
  'sin',
  'cos',
  'tan',
  'csc',
  'sec',
  'cot',
  'abs',
  'exp',
  'log',
  'ln',
];

function strDamerauDist(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function closestKnownFunctionOrTheta(word: string): string | null {
  const low = word.toLowerCase();
  const candidates = [...FUNCTIONS, 'theta', 'pi'];
  let best: string | null = null;
  let bestDist = 3;
  for (const cand of candidates) {
    if (Math.abs(cand.length - low.length) > 2) continue;
    const d = strDamerauDist(low, cand);
    if (d > 0 && d < bestDist && d <= (low.length <= 3 ? 1 : 2)) {
      bestDist = d;
      best = cand;
    }
  }
  return best;
}

function applyReplacement(raw: string, start: number, end: number, replacement: string): string {
  return raw.slice(0, start) + replacement + raw.slice(end);
}

/**
 * Normalizes handwritten math OCR output into clean graphable syntax before diagnostics.
 */
export function normalizeHandwrittenEquation(rawOcr: string): string {
  let s = rawOcr
    .replace(/\n+/g, ' ')
    .replace(/[—–−]/g, '-')
    .replace(/[×✕](?=\s*\^)/g, 'x')
    .replace(/([=+\-*/(])\s*[×✕]/g, '$1 x')
    .replace(/^[×✕]/g, 'x')
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/\s*\^\s*/g, '^')
    .replace(/\s*([=<>+\-/])\s*/g, ' $1 ')
    .replace(/\b(s1n|5in|sin)\b/gi, 'sin')
    .replace(/\b(c0s|cos)\b/gi, 'cos')
    .replace(/\b(t4n|tan)\b/gi, 'tan')
    .replace(/\b(l0g|1og)\b/gi, 'log')
    .replace(/\b5qrt\b/gi, 'sqrt')
    .replace(/\s+/g, ' ')
    .trim();

  // Clean parentheses spacing
  s = s.replace(/\s*\^\s*/g, '^').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  return s;
}

/**
 * Inspects a written or typed math equation, pinpoints variable errors and syntax
 * inconsistencies with exact character spans, and generates one-tap auto-fix suggestions.
 */
export function analyzeGraphExpression(rawInput: string): EquationDiagnostic {
  const raw = rawInput ?? '';
  if (!raw.trim()) {
    return {
      raw,
      isValid: false,
      hasErrors: false,
      hasWarnings: false,
      spans: [],
      issues: [],
      fixedExpression: null,
    };
  }

  const issues: EquationIssue[] = [];
  let issueSeq = 0;
  const addIssue = (
    severity: 'error' | 'warning',
    code: string,
    message: string,
    start: number,
    end: number,
    suggestion?: string
  ) => {
    const clampedStart = Math.max(0, Math.min(raw.length, start));
    const clampedEnd = Math.max(clampedStart, Math.min(raw.length, end));
    issues.push({
      id: `${code}_${issueSeq++}`,
      severity,
      code,
      message,
      start: clampedStart,
      end: clampedEnd,
      suggestion,
    });
  };

  // 1. Check multi-character operator inconsistencies (==, =>, =<, :=, **, //, consecutive binary ops)
  const cmpHits: Array<{ start: number; end: number; op: string }> = [];
  let idx = 0;
  while (idx < raw.length) {
    const ch = raw[idx];
    const next = raw[idx + 1] || '';

    if (ch === '=' && next === '=') {
      addIssue(
        'error',
        'double_equals',
        'Use single "=" instead of "==" for equations.',
        idx,
        idx + 2,
        applyReplacement(raw, idx, idx + 2, '=')
      );
      cmpHits.push({ start: idx, end: idx + 2, op: '==' });
      idx += 2;
      continue;
    }
    if (ch === '=' && next === '<') {
      addIssue(
        'error',
        'reversed_leq',
        'Write "<=" instead of "=<".',
        idx,
        idx + 2,
        applyReplacement(raw, idx, idx + 2, '<=')
      );
      cmpHits.push({ start: idx, end: idx + 2, op: '=<' });
      idx += 2;
      continue;
    }
    if (ch === '=' && next === '>') {
      addIssue(
        'error',
        'reversed_geq',
        'Write ">=" instead of "=>".',
        idx,
        idx + 2,
        applyReplacement(raw, idx, idx + 2, '>=')
      );
      cmpHits.push({ start: idx, end: idx + 2, op: '=>' });
      idx += 2;
      continue;
    }
    if (ch === ':' && next === '=') {
      addIssue(
        'error',
        'assign_colon',
        'Use "=" instead of ":=" to define an equation.',
        idx,
        idx + 2,
        applyReplacement(raw, idx, idx + 2, '=')
      );
      cmpHits.push({ start: idx, end: idx + 2, op: ':=' });
      idx += 2;
      continue;
    }
    if ((ch === '<' || ch === '>') && next === '=') {
      cmpHits.push({ start: idx, end: idx + 2, op: ch + next });
      idx += 2;
      continue;
    }
    if (ch === '=' || ch === '<' || ch === '>' || ch === '≤' || ch === '≥') {
      cmpHits.push({ start: idx, end: idx + 1, op: ch });
      idx++;
      continue;
    }
    if (ch === '*' && next === '*') {
      addIssue(
        'error',
        'python_power',
        'Use "^" instead of "**" for exponents.',
        idx,
        idx + 2,
        applyReplacement(raw, idx, idx + 2, '^')
      );
      idx += 2;
      continue;
    }
    if (ch === '/' && next === '/') {
      addIssue(
        'error',
        'double_slash',
        'Unexpected double "//" division operator.',
        idx,
        idx + 2,
        applyReplacement(raw, idx, idx + 2, '/')
      );
      idx += 2;
      continue;
    }
    idx++;
  }

  // Multiple comparators on one line (e.g. "y = x = 2")
  if (cmpHits.length > 1) {
    const second = cmpHits[1];
    addIssue(
      'error',
      'multiple_comparators',
      'Only one "=" or inequality comparator is allowed per expression.',
      second.start,
      second.end
    );
  } else if (cmpHits.length === 1) {
    const c = cmpHits[0];
    const leftTrim = raw.slice(0, c.start).trim();
    const rightTrim = raw.slice(c.end).trim();
    if (!leftTrim) {
      addIssue('error', 'missing_lhs', `Add a variable (like "y") before "${c.op}".`, c.start, c.end, `y ${raw.trim()}`);
    }
    if (!rightTrim) {
      addIssue('error', 'missing_rhs', `Complete the right-hand side after "${c.op}".`, c.start, c.end);
    }
  }

  // 2. Absolute value bars |...|
  const barIndices: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '|') barIndices.push(i);
  }
  if (barIndices.length >= 2) {
    let fixedAbs = raw;
    for (let k = barIndices.length - 2; k >= 0; k -= 2) {
      const a = barIndices[k];
      const b = barIndices[k + 1];
      fixedAbs = fixedAbs.slice(0, a) + `abs(${fixedAbs.slice(a + 1, b)})` + fixedAbs.slice(b + 1);
      addIssue(
        'error',
        'abs_bars',
        'Use abs(...) function instead of "|...|" bars.',
        a,
        b + 1,
        applyReplacement(raw, a, b + 1, `abs(${raw.slice(a + 1, b)})`)
      );
    }
  } else if (barIndices.length === 1) {
    addIssue('error', 'stray_bar', 'Use abs(...) instead of "|".', barIndices[0], barIndices[0] + 1);
  }

  // 3. Unmatched / mismatched delimiters () [] {}
  const parenStack: Array<{ ch: string; idx: number }> = [];
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const expectedClose: Record<string, string> = { '(': ')', '[': ')', '{': ')' };
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '(' || ch === '[' || ch === '{') {
      if (ch === '{') {
        addIssue(
          'warning',
          'curly_brace',
          'Use "(" and ")" parentheses instead of "{" "}".',
          i,
          i + 1,
          applyReplacement(raw, i, i + 1, '(')
        );
      }
      parenStack.push({ ch, idx: i });
    } else if (ch === ')' || ch === ']' || ch === '}') {
      if (ch === '}') {
        addIssue(
          'warning',
          'curly_brace',
          'Use "(" and ")" parentheses instead of "{" "}".',
          i,
          i + 1,
          applyReplacement(raw, i, i + 1, ')')
        );
      }
      const top = parenStack.pop();
      if (!top) {
        addIssue(
          'error',
          'extra_rparen',
          `Extra closing "${ch}" with no matching opening bracket.`,
          i,
          i + 1,
          applyReplacement(raw, i, i + 1, '')
        );
      } else if (pairs[top.ch] !== ch) {
        addIssue(
          'error',
          'mismatched_bracket',
          `Mismatched delimiter: opened with "${top.ch}" but closed with "${ch}".`,
          i,
          i + 1,
          applyReplacement(raw, i, i + 1, expectedClose[top.ch] || ')')
        );
      }
    }
    if (ch === '(' && raw[i + 1] === ')') {
      addIssue('error', 'empty_parens', 'Empty parentheses "()" have no expression inside.', i, i + 2);
    }
  }
  while (parenStack.length > 0) {
    const open = parenStack.pop()!;
    const closeCh = open.ch === '[' ? ']' : ')';
    addIssue(
      'error',
      'missing_rparen',
      `Missing closing "${closeCh}" for "${open.ch}".`,
      open.idx,
      open.idx + 1,
      raw + closeCh
    );
  }

  // 4. Comma decimals (0,5) vs ordered pair (x, y) & repeated dots (1.2.3)
  const commaDecimalRe = /(\d),(\d)/g;
  let cm: RegExpExecArray | null;
  while ((cm = commaDecimalRe.exec(raw)) !== null) {
    const commaPos = cm.index + cm[1].length;
    addIssue(
      'error',
      'comma_decimal',
      'Use "." for decimals (e.g. 0.5) instead of ",".',
      commaPos,
      commaPos + 1,
      applyReplacement(raw, commaPos, commaPos + 1, '.')
    );
  }

  const multiDotRe = /\d+\.\d+(?:\.\d+)+/g;
  let mdm: RegExpExecArray | null;
  while ((mdm = multiDotRe.exec(raw)) !== null) {
    const firstDot = mdm[0].indexOf('.');
    const secondDot = mdm[0].indexOf('.', firstDot + 1);
    const absPos = mdm.index + secondDot;
    addIssue(
      'error',
      'multiple_dots',
      `Number "${mdm[0]}" contains multiple decimal points.`,
      absPos,
      absPos + 1,
      applyReplacement(raw, absPos, absPos + 1, '')
    );
  }

  // 5. Stray / unexpected symbols & consecutive binary operators (+*, *+, +/, ^*, trailing op)
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (/[^a-zA-Z0-9_.,()[\]{}+\-*/^=<>|\sπθ√×÷−≤≥²³]/.test(ch)) {
      addIssue(
        'error',
        'bad_symbol',
        `Unsupported character "${ch}" in math equation.`,
        i,
        i + 1,
        applyReplacement(raw, i, i + 1, '')
      );
    }
  }

  // Check binary operator spacing issues ignoring valid unary '+' / '-'
  const opSeqRe = /([+*/^])\s*([*/^])|(\+)\s*(\+)/g;
  let osm: RegExpExecArray | null;
  while ((osm = opSeqRe.exec(raw)) !== null) {
    const spanText = osm[0];
    if (spanText === '**' || spanText === '//') continue; // Already flagged
    addIssue(
      'error',
      'consecutive_ops',
      `Consecutive operators "${spanText.replace(/\s+/g, '')}" cannot appear back-to-back.`,
      osm.index,
      osm.index + spanText.length,
      applyReplacement(raw, osm.index, osm.index + spanText.length, spanText[0])
    );
  }

  // Trailing binary operator at end of line or right before ')'
  const trimmedEndLen = raw.trimEnd().length;
  if (trimmedEndLen > 0 && /[+\-*/^]/.test(raw[trimmedEndLen - 1])) {
    const opPos = trimmedEndLen - 1;
    addIssue(
      'error',
      'trailing_operator',
      `Incomplete expression ending with "${raw[opPos]}".`,
      opPos,
      opPos + 1,
      raw.slice(0, opPos).trimEnd()
    );
  }
  const beforeCloseRe = /([+\-*/^])\s*\)/g;
  let bcm: RegExpExecArray | null;
  while ((bcm = beforeCloseRe.exec(raw)) !== null) {
    addIssue(
      'error',
      'op_before_close',
      `Missing term between "${bcm[1]}" and ")".`,
      bcm.index,
      bcm.index + 1
    );
  }

  // 6. Identifier & Variable Consistency Checks
  const firstEqIdx = cmpHits.length > 0 ? cmpHits[0].start : -1;
  const firstEqEnd = cmpHits.length > 0 ? cmpHits[0].end : -1;
  const lhsRaw = firstEqIdx >= 0 ? raw.slice(0, firstEqIdx).trim() : '';
  const rhsRaw = firstEqEnd >= 0 ? raw.slice(firstEqEnd).trim() : '';
  const isPolarEq = /^r$/i.test(lhsRaw);
  const isExplicitY = /^(y|f\s*\(\s*x\s*\))$/i.test(lhsRaw);
  const isExplicitX = /^x$/i.test(lhsRaw);

  const idRe = /[a-zA-Z][a-zA-Z0-9_]*/g;
  let im: RegExpExecArray | null;
  const allIdTokens: Array<{ word: string; start: number; end: number; inRhs: boolean }> = [];
  while ((im = idRe.exec(raw)) !== null) {
    const word = im[0];
    const start = im.index;
    const end = start + word.length;
    const inRhs = firstEqEnd >= 0 ? start >= firstEqEnd : false;
    allIdTokens.push({ word, start, end, inRhs });

    const low = word.toLowerCase();
    const afterChar = raw.slice(end).trimStart()[0] || '';
    const beforeChar = start > 0 ? raw[start - 1] : '';

    // 6a. Scientific notation like 1e-3
    if ((word === 'e' || word === 'E') && /[0-9]/.test(beforeChar) && /^[+\-]?\d/.test(raw.slice(end))) {
      continue;
    }

    // 6b. Uppercase reserved axes or functions (X, Y, R, Theta, Sin, Cos, Sqrt, PI)
    if (
      (word === 'X' || word === 'Y' || word === 'R' || (low === 'theta' && word !== 'theta') || (low === 'pi' && word !== 'pi') || (FUNCTIONS.has(low) && word !== low))
    ) {
      const expected = low;
      const reason =
        word === 'X' || word === 'Y' || word === 'R' || low === 'theta'
          ? `Uppercase variable "${word}" won't plot as a coordinate axis; use lowercase "${expected}".`
          : `Use lowercase "${expected}" instead of "${word}".`;
      addIssue(
        word === 'X' || word === 'Y' || word === 'R' ? 'error' : 'warning',
        'uppercase_var',
        reason,
        start,
        end,
        applyReplacement(raw, start, end, expected)
      );
      continue;
    }

    // 6c. Skip if valid known lowercase word or constant
    if (KNOWN_WORDS.has(low)) {
      // Polar vs Cartesian mismatch checks
      if (low === 'theta' && !isPolarEq && !lhsRaw.toLowerCase().includes('r')) {
        addIssue(
          'warning',
          'theta_in_cartesian',
          '"theta" is for polar curves (e.g. "r = 3*cos(theta)"). Use "x" for Cartesian graphs.',
          start,
          end,
          applyReplacement(raw, start, end, 'x')
        );
      } else if ((low === 'x' || low === 'y') && isPolarEq && inRhs) {
        addIssue(
          'warning',
          'xy_in_polar',
          `Polar equation "r = ..." expects angle "theta" instead of "${word}".`,
          start,
          end,
          applyReplacement(raw, start, end, 'theta')
        );
      } else if (low === 'y' && isExplicitY && inRhs) {
        addIssue(
          'warning',
          'self_ref_y',
          '"y" appears on both sides (implicit solve). Did you mean "x"?',
          start,
          end,
          applyReplacement(raw, start, end, 'x')
        );
      } else if (low === 'x' && isExplicitX && inRhs) {
        addIssue(
          'warning',
          'self_ref_x',
          '"x" appears on both sides. Did you mean "y"?',
          start,
          end,
          applyReplacement(raw, start, end, 'y')
        );
      }
      continue;
    }

    // 6d. Misspelled function call like "sni(x)" or "sqt(x)" or misspelled "thetha"
    if (afterChar === '(') {
      const matchFn = closestKnownFunctionOrTheta(word);
      if (matchFn && FUNCTIONS.has(matchFn)) {
        addIssue(
          'error',
          'typo_function',
          `Unknown function "${word}(...)". Did you mean "${matchFn}(...)"?`,
          start,
          end,
          applyReplacement(raw, start, end, matchFn)
        );
        continue;
      }
    }

    // 6e. Concatenated trig/math function without parentheses: e.g. "sinx", "cosx", "tanx", "sqrtx", "lnx"
    let matchedPrefix: string | null = null;
    for (const fn of FUNCTION_PREFIXES) {
      if (low.startsWith(fn) && low.length > fn.length) {
        matchedPrefix = fn;
        break;
      }
    }
    if (matchedPrefix) {
      const rest = word.slice(matchedPrefix.length);
      if (/^(theta|pi|tau|[xytr]|[0-9]+[xytr]?|[abm])$/i.test(rest)) {
        addIssue(
          'error',
          'missing_func_parens',
          `Missing parentheses around "${rest}" in "${word}". Write "${matchedPrefix}(${rest})".`,
          start,
          end,
          applyReplacement(raw, start, end, `${matchedPrefix}(${rest.toLowerCase()})`)
        );
        continue;
      }
    }

    // 6f. Misspelled theta ("teta", "thetha", "thata")
    if (low.length >= 4 && strDamerauDist(low, 'theta') <= 2) {
      addIssue(
        'warning',
        'typo_theta',
        `Did you mean "theta" instead of "${word}"?`,
        start,
        end,
        applyReplacement(raw, start, end, 'theta')
      );
      continue;
    }

    // 6g. Multi-letter non-function variable (>= 3 letters like "slope", "radius", "abc")
    if (word.length >= 3) {
      const splitProd = word.split('').join('*');
      addIssue(
        'warning',
        'multi_letter_var',
        `Multi-letter name "${word}" is split into ${splitProd}. Use a single letter (e.g. "${word[0].toLowerCase()}") for a slider.`,
        start,
        end,
        applyReplacement(raw, start, end, word[0].toLowerCase())
      );
    }
  }

  // 7. Constant-only equation warning (e.g. "5 = 3" or "4 + 2" with '=' but no axes/params)
  const parsed = parseGraphInput(raw);
  if (parsed.type === 'invalid') {
    const alreadyHasError = issues.some((it) => it.severity === 'error');
    if (!alreadyHasError) {
      addIssue('error', 'parse_error', parsed.error, 0, raw.length);
    }
  } else if (
    cmpHits.length === 1 &&
    allIdTokens.length === 0 &&
    !raw.includes('π') &&
    !raw.includes('θ') &&
    lhsRaw.length > 0 &&
    rhsRaw.length > 0
  ) {
    addIssue(
      'warning',
      'no_variables',
      'No variables (x, y, or theta) found to plot on the coordinate plane.',
      0,
      raw.length
    );
  }

  // Build combined fixedExpression if we have non-overlapping auto-fixable issues
  let fixedExpression: string | null = null;
  const fixable = issues
    .filter((i) => typeof i.suggestion === 'string' && i.suggestion !== raw)
    .sort((a, b) => a.start - b.start);

  if (fixable.length === 1) {
    fixedExpression = fixable[0].suggestion!;
  } else if (fixable.length > 1) {
    // Apply single-pass normalized fixes cleanly from right to left when possible
    let cur = raw;
    // Use iterative stabilization up to 5 passes so cascading fixes (e.g. Y = X^2 -> y = x^2) compose cleanly
    for (let pass = 0; pass < 5; pass++) {
      const subDiag = pass === 0 ? null : analyzeGraphExpressionShallowFix(cur);
      const candidate = pass === 0 ? applyOneStepSafeFix(cur, issues) : subDiag;
      if (!candidate || candidate === cur) break;
      cur = candidate;
    }
    if (cur !== raw) fixedExpression = cur;
  }

  // Deduplicate overlapping spans & construct ordered Highlight Spans covering [0..raw.length]
  const sortedIssues = [...issues].sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return a.severity === 'error' ? -1 : 1;
  });

  const charSev: Array<'ok' | 'warning' | 'error'> = Array(raw.length).fill('ok');
  const charCode: Array<string | undefined> = Array(raw.length).fill(undefined);
  for (const iss of sortedIssues) {
    for (let p = iss.start; p < iss.end; p++) {
      if (charSev[p] === 'error') continue;
      charSev[p] = iss.severity;
      charCode[p] = iss.code;
    }
  }

  const spans: SyntaxHighlightSpan[] = [];
  let spanStart = 0;
  while (spanStart < raw.length) {
    const sev = charSev[spanStart];
    const code = charCode[spanStart];
    let spanEnd = spanStart + 1;
    while (spanEnd < raw.length && charSev[spanEnd] === sev) spanEnd++;
    spans.push({
      start: spanStart,
      end: spanEnd,
      text: raw.slice(spanStart, spanEnd),
      severity: sev,
      code,
    });
    spanStart = spanEnd;
  }

  const hasErrors = issues.some((i) => i.severity === 'error') || parsed.type === 'invalid';
  const hasWarnings = issues.some((i) => i.severity === 'warning');

  return {
    raw,
    isValid: parsed.type !== 'invalid' && !issues.some((i) => i.severity === 'error'),
    hasErrors,
    hasWarnings,
    spans,
    issues: sortedIssues,
    fixedExpression,
  };
}

function applyOneStepSafeFix(raw: string, issues: EquationIssue[]): string | null {
  const withFix = issues.find((i) => typeof i.suggestion === 'string' && i.suggestion !== raw);
  return withFix?.suggestion ?? null;
}

function analyzeGraphExpressionShallowFix(raw: string): string | null {
  // Prevent infinite recursion: only inspect when invoked on fixed candidate
  let next = raw
    .replace(/==/g, '=')
    .replace(/=</g, '<=')
    .replace(/=>/g, '>=')
    .replace(/:=/g, '=')
    .replace(/\*\*/g, '^')
    .replace(/\|([^|]+)\|/g, 'abs($1)')
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/\b(X|Y|R)\b/g, (m) => m.toLowerCase())
    .replace(/\b(theta|pi|tau|sin|cos|tan|csc|sec|cot|asin|acos|atan|sqrt|abs|ln|log|exp)\b/gi, (m) =>
      m.toLowerCase()
    );
  // Missing parens on sinx / cosx etc.
  next = next.replace(
    /\b(arcsin|arccos|arctan|sqrt|sinh|cosh|tanh|sin|cos|tan|csc|sec|cot|abs|exp|log|ln)(theta|pi|[xytr])\b/gi,
    (_, fn, arg) => `${fn.toLowerCase()}(${arg.toLowerCase()})`
  );
  // Balance missing ')'
  let depth = 0;
  for (const ch of next) {
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
  }
  if (depth > 0) next += ')'.repeat(depth);
  return next === raw ? null : next;
}

