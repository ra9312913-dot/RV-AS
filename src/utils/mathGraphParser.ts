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
