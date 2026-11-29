// 100% Offline Pure-TypeScript Python 3 Interpreter + Data Science & ML Stack
// Supports core Python 3, math, random, statistics, numpy, pandas, matplotlib.pyplot,
// and scikit-learn style ML models (LinearRegression, LogisticRegression, KNN, DecisionTree, KMeans).

export interface PlotSeries {
  kind: 'line' | 'scatter' | 'bar' | 'hist';
  x: Array<number | string>;
  y: number[];
  label?: string;
  color: string;
}

export interface PyPlotFigure {
  id: string;
  title: string;
  xlabel: string;
  ylabel: string;
  grid: boolean;
  showLegend: boolean;
  series: PlotSeries[];
}

export interface PythonRunResult {
  output: string;
  error: string | null;
  plots: PyPlotFigure[];
  durationMs: number;
}

type PyVal =
  | null
  | boolean
  | number
  | string
  | PyList
  | PyTuple
  | PyDict
  | PySet
  | PyFunc
  | PyBuiltin
  | PyClass
  | PyInstance
  | PyModule
  | PyArray
  | PySeries
  | PyDataFrame;

interface PyList {
  kind: 'list';
  items: PyVal[];
}
interface PyTuple {
  kind: 'tuple';
  items: PyVal[];
}
interface PyDict {
  kind: 'dict';
  entries: Map<string, { key: PyVal; value: PyVal }>;
}
interface PySet {
  kind: 'set';
  entries: Map<string, PyVal>;
}
interface PyArray {
  kind: 'ndarray';
  data: PyVal[]; // 1D flat or nested PyVal (numbers/booleans/nested PyArray)
  shape: number[];
}
interface PySeries {
  kind: 'series';
  name: string;
  index: PyVal[];
  values: PyVal[];
}
interface PyDataFrame {
  kind: 'dataframe';
  columns: string[];
  data: Record<string, PyVal[]>;
}
interface PyFunc {
  kind: 'func';
  name: string;
  params: Array<{ name: string; defaultExpr: Expr | null; star?: '*' | '**' }>;
  body: Stmt[];
  closure: Env;
}
interface PyBuiltin {
  kind: 'builtin';
  name: string;
  fn: (args: PyVal[], kwargs: Record<string, PyVal>, ctx: ExecCtx, line: number) => PyVal;
}
interface PyClass {
  kind: 'class';
  name: string;
  base: PyClass | null;
  methods: Map<string, PyFunc>;
  attrs: Map<string, PyVal>;
}
interface PyInstance {
  kind: 'instance';
  cls: PyClass;
  attrs: Map<string, PyVal>;
}
interface PyModule {
  kind: 'module';
  name: string;
  attrs: Map<string, PyVal>;
}

class PyError extends Error {
  line: number;
  pyType: string;
  constructor(pyType: string, message: string, line = 1) {
    super(message);
    this.pyType = pyType;
    this.line = line;
  }
}

class ReturnSignal {
  value: PyVal;
  constructor(value: PyVal) {
    this.value = value;
  }
}
class BreakSignal {}
class ContinueSignal {}

// ---------- Lexer ----------

type TokType =
  | 'NUM'
  | 'STR'
  | 'FSTR'
  | 'ID'
  | 'KW'
  | 'OP'
  | 'PUNC'
  | 'NEWLINE'
  | 'INDENT'
  | 'DEDENT'
  | 'EOF';

interface Token {
  type: TokType;
  val: string;
  line: number;
}

const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'break', 'class',
  'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for',
  'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while',
]);

function tokenize(source: string): Token[] {
  const src = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = src.split('\n');
  const tokens: Token[] = [];
  const indentStack: number[] = [0];
  let bracketDepth = 0;

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const lineNum = lineIdx + 1;
    const rawLine = lines[lineIdx];

    let pos = 0;
    if (bracketDepth === 0) {
      let indent = 0;
      while (pos < rawLine.length && (rawLine[pos] === ' ' || rawLine[pos] === '\t')) {
        indent += rawLine[pos] === '\t' ? 4 : 1;
        pos++;
      }
      if (pos >= rawLine.length || rawLine[pos] === '#') {
        continue;
      }
      const top = indentStack[indentStack.length - 1];
      if (indent > top) {
        indentStack.push(indent);
        tokens.push({ type: 'INDENT', val: '', line: lineNum });
      } else if (indent < top) {
        while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
          indentStack.pop();
          tokens.push({ type: 'DEDENT', val: '', line: lineNum });
        }
        if (indent !== indentStack[indentStack.length - 1]) {
          throw new PyError('IndentationError', 'unindent does not match any outer indentation level', lineNum);
        }
      }
    }

    while (pos < rawLine.length) {
      const ch = rawLine[pos];
      if (ch === ' ' || ch === '\t') {
        pos++;
        continue;
      }
      if (ch === '#') break;
      if (ch === '\\' && pos === rawLine.length - 1) {
        pos++;
        continue;
      }

      const lowerCh = ch.toLowerCase();
      const nextCh = rawLine[pos + 1];
      const isF = lowerCh === 'f' && (nextCh === '"' || nextCh === "'");
      const isR = lowerCh === 'r' && (nextCh === '"' || nextCh === "'");
      if (ch === '"' || ch === "'" || isF || isR) {
        let startPos = pos;
        if (isF || isR) startPos++;
        const quote = rawLine[startPos];
        const triple = rawLine.slice(startPos, startPos + 3) === quote.repeat(3);

        if (triple) {
          let curLineIdx = lineIdx;
          let curPos = startPos + 3;
          let buf = '';
          let closed = false;
          while (curLineIdx < lines.length) {
            const curLine = lines[curLineIdx];
            const endIdx = curLine.indexOf(quote.repeat(3), curPos);
            if (endIdx >= 0) {
              buf += curLine.slice(curPos, endIdx);
              lineIdx = curLineIdx;
              pos = endIdx + 3;
              closed = true;
              break;
            } else {
              buf += curLine.slice(curPos) + '\n';
              curLineIdx++;
              curPos = 0;
            }
          }
          if (!closed) throw new PyError('SyntaxError', 'unterminated triple-quoted string literal', lineNum);
          tokens.push({
            type: isF ? 'FSTR' : 'STR',
            val: isR ? buf : unescapePyString(buf),
            line: lineNum,
          });
          if (curLineIdx !== lineIdx) break;
          continue;
        }

        let p = startPos + 1;
        let out = '';
        let closed = false;
        while (p < rawLine.length) {
          const c = rawLine[p];
          if (c === '\\' && p + 1 < rawLine.length) {
            out += isR ? c + rawLine[p + 1] : decodeEscape(rawLine[p + 1]);
            p += 2;
            continue;
          }
          if (c === quote) {
            closed = true;
            p++;
            break;
          }
          out += c;
          p++;
        }
        if (!closed) throw new PyError('SyntaxError', 'unterminated string literal', lineNum);
        tokens.push({ type: isF ? 'FSTR' : 'STR', val: out, line: lineNum });
        pos = p;
        continue;
      }

      if ((ch >= '0' && ch <= '9') || (ch === '.' && rawLine[pos + 1] >= '0' && rawLine[pos + 1] <= '9')) {
        const slice = rawLine.slice(pos);
        const m = slice.match(
          /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][+-]?\d[\d_]*)?|\.\d[\d_]*(?:[eE][+-]?\d[\d_]*)?)/
        );
        if (m) {
          tokens.push({ type: 'NUM', val: m[0].replace(/_/g, ''), line: lineNum });
          pos += m[0].length;
          continue;
        }
      }

      if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
        const m = rawLine.slice(pos).match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
        const word = m ? m[0] : ch;
        tokens.push({
          type: KEYWORDS.has(word) ? 'KW' : 'ID',
          val: word,
          line: lineNum,
        });
        pos += word.length;
        continue;
      }

      const three = rawLine.slice(pos, pos + 3);
      if (['//=', '**=', '<<=', '>>='].includes(three)) {
        tokens.push({ type: 'OP', val: three, line: lineNum });
        pos += 3;
        continue;
      }
      const two = rawLine.slice(pos, pos + 2);
      if (
        ['==', '!=', '<=', '>=', '//', '**', '<<', '>>', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '->'].includes(
          two
        )
      ) {
        tokens.push({ type: 'OP', val: two, line: lineNum });
        pos += 2;
        continue;
      }

      if ('([{'.includes(ch)) {
        bracketDepth++;
        tokens.push({ type: 'PUNC', val: ch, line: lineNum });
        pos++;
        continue;
      }
      if (')]}'.includes(ch)) {
        bracketDepth = Math.max(0, bracketDepth - 1);
        tokens.push({ type: 'PUNC', val: ch, line: lineNum });
        pos++;
        continue;
      }

      if (',:.;@'.includes(ch)) {
        tokens.push({ type: 'PUNC', val: ch, line: lineNum });
        pos++;
        continue;
      }

      if ('+-*/%&|^~<>='.includes(ch)) {
        tokens.push({ type: 'OP', val: ch, line: lineNum });
        pos++;
        continue;
      }

      throw new PyError('SyntaxError', `unexpected character '${ch}'`, lineNum);
    }

    if (bracketDepth === 0 && !rawLine.endsWith('\\')) {
      tokens.push({ type: 'NEWLINE', val: '', line: lineNum });
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: 'DEDENT', val: '', line: lines.length });
  }
  tokens.push({ type: 'EOF', val: '', line: lines.length });
  return tokens;
}

function decodeEscape(c: string): string {
  switch (c) {
    case 'n': return '\n';
    case 't': return '\t';
    case 'r': return '\r';
    case '\\': return '\\';
    case "'": return "'";
    case '"': return '"';
    case '0': return '\0';
    default: return '\\' + c;
  }
}

function unescapePyString(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && i + 1 < s.length) {
      out += decodeEscape(s[i + 1]);
      i++;
    } else {
      out += s[i];
    }
  }
  return out;
}

// ---------- AST ----------

type Expr =
  | { k: 'lit'; v: PyVal; line: number }
  | { k: 'fstr'; raw: string; line: number }
  | { k: 'var'; name: string; line: number }
  | { k: 'list'; items: Expr[]; line: number }
  | { k: 'tuple'; items: Expr[]; line: number }
  | { k: 'set'; items: Expr[]; line: number }
  | { k: 'dict'; pairs: Array<[Expr, Expr]>; line: number }
  | { k: 'comp'; kind: 'list' | 'set'; elt: Expr; target: Target; iter: Expr; cond: Expr | null; line: number }
  | { k: 'dictcomp'; key: Expr; val: Expr; target: Target; iter: Expr; cond: Expr | null; line: number }
  | { k: 'unary'; op: string; expr: Expr; line: number }
  | { k: 'bin'; op: string; left: Expr; right: Expr; line: number }
  | { k: 'cmp'; left: Expr; ops: Array<{ op: string; right: Expr }>; line: number }
  | { k: 'ifexpr'; test: Expr; body: Expr; orelse: Expr; line: number }
  | { k: 'lambda'; params: Array<{ name: string; defaultExpr: Expr | null; star?: '*' | '**' }>; body: Expr; line: number }
  | { k: 'call'; fn: Expr; args: Array<{ name?: string; expr: Expr; star?: '*' | '**' }>; line: number }
  | { k: 'attr'; obj: Expr; attr: string; line: number }
  | { k: 'idx'; obj: Expr; index: Expr; line: number }
  | { k: 'slice'; obj: Expr; start: Expr | null; stop: Expr | null; step: Expr | null; line: number };

type Target =
  | { k: 'var'; name: string; line: number }
  | { k: 'attr'; obj: Expr; attr: string; line: number }
  | { k: 'idx'; obj: Expr; index: Expr; line: number }
  | { k: 'tuple'; items: Target[]; line: number };

type Stmt =
  | { k: 'expr'; expr: Expr; line: number }
  | { k: 'assign'; targets: Target[]; value: Expr; line: number }
  | { k: 'augassign'; target: Target; op: string; value: Expr; line: number }
  | { k: 'del'; target: Target; line: number }
  | { k: 'return'; value: Expr | null; line: number }
  | { k: 'break'; line: number }
  | { k: 'continue'; line: number }
  | { k: 'pass'; line: number }
  | { k: 'global'; names: string[]; line: number }
  | { k: 'nonlocal'; names: string[]; line: number }
  | { k: 'assert'; test: Expr; msg: Expr | null; line: number }
  | { k: 'raise'; expr: Expr | null; line: number }
  | { k: 'import'; mods: Array<{ parts: string[]; alias: string | null }>; line: number }
  | { k: 'fromimport'; parts: string[]; names: Array<{ name: string; alias: string }>; line: number }
  | { k: 'if'; branches: Array<{ test: Expr; body: Stmt[] }>; orelse: Stmt[]; line: number }
  | { k: 'while'; test: Expr; body: Stmt[]; orelse: Stmt[]; line: number }
  | { k: 'for'; target: Target; iter: Expr; body: Stmt[]; orelse: Stmt[]; line: number }
  | { k: 'def'; name: string; params: Array<{ name: string; defaultExpr: Expr | null; star?: '*' | '**' }>; body: Stmt[]; line: number }
  | { k: 'class'; name: string; base: Expr | null; body: Stmt[]; line: number }
  | { k: 'try'; body: Stmt[]; handlers: Array<{ typeExpr: Expr | null; name: string | null; body: Stmt[] }>; finallyBody: Stmt[]; line: number };

// ---------- Parser ----------

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.tokens.length - 1, this.pos + offset)];
  }
  private next(): Token {
    const t = this.peek();
    if (t.type !== 'EOF') this.pos++;
    return t;
  }
  private match(type: TokType, val?: string): boolean {
    const t = this.peek();
    if (t.type === type && (val === undefined || t.val === val)) {
      this.next();
      return true;
    }
    return false;
  }
  private expect(type: TokType, val?: string): Token {
    const t = this.peek();
    if (t.type !== type || (val !== undefined && t.val !== val)) {
      throw new PyError('SyntaxError', `expected ${val ?? type}, got '${t.val || t.type}'`, t.line);
    }
    return this.next();
  }
  private skipNewlines() {
    while (this.peek().type === 'NEWLINE') this.next();
  }
  private parseDottedName(): string[] {
    const parts = [this.expect('ID').val];
    while (this.match('PUNC', '.')) {
      parts.push(this.expect('ID').val);
    }
    return parts;
  }

  parseModule(): Stmt[] {
    const body: Stmt[] = [];
    this.skipNewlines();
    while (this.peek().type !== 'EOF') {
      body.push(this.parseStmt());
      this.skipNewlines();
    }
    return body;
  }

  private parseBlock(): Stmt[] {
    this.expect('PUNC', ':');
    if (this.peek().type !== 'NEWLINE') {
      const single = this.parseSimpleStmt();
      this.skipNewlines();
      return [single];
    }
    this.expect('NEWLINE');
    this.skipNewlines();
    this.expect('INDENT');
    const stmts: Stmt[] = [];
    while (this.peek().type !== 'DEDENT' && this.peek().type !== 'EOF') {
      stmts.push(this.parseStmt());
      this.skipNewlines();
    }
    this.expect('DEDENT');
    return stmts;
  }

  private parseStmt(): Stmt {
    const t = this.peek();
    if (t.type === 'KW') {
      if (t.val === 'if') return this.parseIf();
      if (t.val === 'while') return this.parseWhile();
      if (t.val === 'for') return this.parseFor();
      if (t.val === 'def') return this.parseDef();
      if (t.val === 'class') return this.parseClass();
      if (t.val === 'try') return this.parseTry();
    }
    return this.parseSimpleStmt();
  }

  private parseSimpleStmt(): Stmt {
    const t = this.peek();
    if (t.type === 'KW') {
      if (t.val === 'return') {
        this.next();
        const val =
          this.peek().type === 'NEWLINE' || this.peek().type === 'EOF' || this.peek().val === ';'
            ? null
            : this.parseTupleOrExpr();
        this.consumeStmtEnd();
        return { k: 'return', value: val, line: t.line };
      }
      if (t.val === 'break') { this.next(); this.consumeStmtEnd(); return { k: 'break', line: t.line }; }
      if (t.val === 'continue') { this.next(); this.consumeStmtEnd(); return { k: 'continue', line: t.line }; }
      if (t.val === 'pass') { this.next(); this.consumeStmtEnd(); return { k: 'pass', line: t.line }; }
      if (t.val === 'global' || t.val === 'nonlocal') {
        const kw = this.next().val;
        const names = [this.expect('ID').val];
        while (this.match('PUNC', ',')) names.push(this.expect('ID').val);
        this.consumeStmtEnd();
        return { k: kw as 'global' | 'nonlocal', names, line: t.line };
      }
      if (t.val === 'assert') {
        this.next();
        const test = this.parseExpr();
        const msg = this.match('PUNC', ',') ? this.parseExpr() : null;
        this.consumeStmtEnd();
        return { k: 'assert', test, msg, line: t.line };
      }
      if (t.val === 'raise') {
        this.next();
        const expr =
          this.peek().type === 'NEWLINE' || this.peek().type === 'EOF' ? null : this.parseExpr();
        this.consumeStmtEnd();
        return { k: 'raise', expr, line: t.line };
      }
      if (t.val === 'del') {
        this.next();
        const target = this.exprToTarget(this.parseExpr());
        this.consumeStmtEnd();
        return { k: 'del', target, line: t.line };
      }
      if (t.val === 'import') {
        this.next();
        const mods: Array<{ parts: string[]; alias: string | null }> = [];
        do {
          const parts = this.parseDottedName();
          const alias = this.match('KW', 'as') ? this.expect('ID').val : null;
          mods.push({ parts, alias });
        } while (this.match('PUNC', ','));
        this.consumeStmtEnd();
        return { k: 'import', mods, line: t.line };
      }
      if (t.val === 'from') {
        this.next();
        const parts = this.parseDottedName();
        this.expect('KW', 'import');
        const names: Array<{ name: string; alias: string }> = [];
        if (this.match('OP', '*')) {
          names.push({ name: '*', alias: '*' });
        } else {
          const paren = this.match('PUNC', '(');
          do {
            const name = this.expect('ID').val;
            const alias = this.match('KW', 'as') ? this.expect('ID').val : name;
            names.push({ name, alias });
          } while (this.match('PUNC', ',') && (!paren || this.peek().val !== ')'));
          if (paren) this.expect('PUNC', ')');
        }
        this.consumeStmtEnd();
        return { k: 'fromimport', parts, names, line: t.line };
      }
    }

    const first = this.parseTupleOrExpr();
    if (this.peek().type === 'OP' && ['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^='].includes(this.peek().val)) {
      const op = this.next().val.slice(0, -1);
      const val = this.parseTupleOrExpr();
      this.consumeStmtEnd();
      return { k: 'augassign', target: this.exprToTarget(first), op, value: val, line: t.line };
    }
    if (this.peek().type === 'OP' && this.peek().val === '=') {
      const targets: Target[] = [this.exprToTarget(first)];
      while (this.match('OP', '=')) {
        const expr = this.parseTupleOrExpr();
        if (this.peek().type === 'OP' && this.peek().val === '=') {
          targets.push(this.exprToTarget(expr));
        } else {
          this.consumeStmtEnd();
          return { k: 'assign', targets, value: expr, line: t.line };
        }
      }
    }
    this.consumeStmtEnd();
    return { k: 'expr', expr: first, line: t.line };
  }

  private consumeStmtEnd() {
    if (this.peek().type === 'NEWLINE') this.next();
    else if (this.peek().type === 'EOF' || this.peek().type === 'DEDENT') return;
  }

  private exprToTarget(expr: Expr): Target {
    if (expr.k === 'var') return { k: 'var', name: expr.name, line: expr.line };
    if (expr.k === 'attr') return { k: 'attr', obj: expr.obj, attr: expr.attr, line: expr.line };
    if (expr.k === 'idx') return { k: 'idx', obj: expr.obj, index: expr.index, line: expr.line };
    if (expr.k === 'tuple' || expr.k === 'list') {
      return { k: 'tuple', items: expr.items.map((x) => this.exprToTarget(x)), line: expr.line };
    }
    throw new PyError('SyntaxError', 'cannot assign to expression', expr.line);
  }

  private parseIf(): Stmt {
    const line = this.expect('KW', 'if').line;
    const branches: Array<{ test: Expr; body: Stmt[] }> = [];
    branches.push({ test: this.parseExpr(), body: this.parseBlock() });
    this.skipNewlines();
    while (this.match('KW', 'elif')) {
      branches.push({ test: this.parseExpr(), body: this.parseBlock() });
      this.skipNewlines();
    }
    const orelse = this.match('KW', 'else') ? this.parseBlock() : [];
    return { k: 'if', branches, orelse, line };
  }

  private parseWhile(): Stmt {
    const line = this.expect('KW', 'while').line;
    const test = this.parseExpr();
    const body = this.parseBlock();
    this.skipNewlines();
    const orelse = this.match('KW', 'else') ? this.parseBlock() : [];
    return { k: 'while', test, body, orelse, line };
  }

  private parseFor(): Stmt {
    const line = this.expect('KW', 'for').line;
    const targetExpr = this.parseTargetList();
    this.expect('KW', 'in');
    const iter = this.parseTupleOrExpr();
    const body = this.parseBlock();
    this.skipNewlines();
    const orelse = this.match('KW', 'else') ? this.parseBlock() : [];
    return { k: 'for', target: this.exprToTarget(targetExpr), iter, body, orelse, line };
  }

  private parseTargetList(): Expr {
    const first = this.parseBitwiseOr();
    if (!this.match('PUNC', ',')) return first;
    const items = [first];
    while (this.peek().type !== 'KW' && this.peek().val !== 'in' && this.peek().type !== 'NEWLINE') {
      items.push(this.parseBitwiseOr());
      if (!this.match('PUNC', ',')) break;
    }
    return { k: 'tuple', items, line: first.line };
  }

  private parseDef(): Stmt {
    const line = this.expect('KW', 'def').line;
    const name = this.expect('ID').val;
    this.expect('PUNC', '(');
    const params = this.parseParamList(')');
    this.expect('PUNC', ')');
    if (this.match('OP', '->')) this.parseExpr();
    const body = this.parseBlock();
    return { k: 'def', name, params, body, line };
  }

  private parseParamList(endTok: string) {
    const params: Array<{ name: string; defaultExpr: Expr | null; star?: '*' | '**' }> = [];
    while (this.peek().val !== endTok) {
      let star: '*' | '**' | undefined;
      if (this.match('OP', '**')) star = '**';
      else if (this.match('OP', '*')) star = '*';
      const pname = this.expect('ID').val;
      if (this.match('PUNC', ':')) this.parseExpr();
      const defaultExpr = this.match('OP', '=') ? this.parseExpr() : null;
      params.push({ name: pname, defaultExpr, star });
      if (!this.match('PUNC', ',')) break;
    }
    return params;
  }

  private parseClass(): Stmt {
    const line = this.expect('KW', 'class').line;
    const name = this.expect('ID').val;
    let base: Expr | null = null;
    if (this.match('PUNC', '(')) {
      if (this.peek().val !== ')') {
        base = this.parseExpr();
        while (this.match('PUNC', ',')) this.parseExpr();
      }
      this.expect('PUNC', ')');
    }
    const body = this.parseBlock();
    return { k: 'class', name, base, body, line };
  }

  private parseTry(): Stmt {
    const line = this.expect('KW', 'try').line;
    const body = this.parseBlock();
    this.skipNewlines();
    const handlers: Array<{ typeExpr: Expr | null; name: string | null; body: Stmt[] }> = [];
    while (this.match('KW', 'except')) {
      let typeExpr: Expr | null = null;
      let name: string | null = null;
      if (this.peek().val !== ':') {
        typeExpr = this.parseExpr();
        if (this.match('KW', 'as')) name = this.expect('ID').val;
      }
      handlers.push({ typeExpr, name, body: this.parseBlock() });
      this.skipNewlines();
    }
    const finallyBody = this.match('KW', 'finally') ? this.parseBlock() : [];
    return { k: 'try', body, handlers, finallyBody, line };
  }

  private parseTupleOrExpr(): Expr {
    const first = this.parseExpr();
    if (!this.match('PUNC', ',')) return first;
    const items = [first];
    while (
      this.peek().type !== 'NEWLINE' &&
      this.peek().type !== 'EOF' &&
      this.peek().type !== 'DEDENT' &&
      this.peek().val !== ')' &&
      this.peek().val !== ']' &&
      this.peek().val !== '=' &&
      !['+=', '-=', '*=', '/=', '//=', '%=', '**='].includes(this.peek().val)
    ) {
      items.push(this.parseExpr());
      if (!this.match('PUNC', ',')) break;
    }
    return { k: 'tuple', items, line: first.line };
  }

  private parseExpr(): Expr {
    if (this.peek().type === 'KW' && this.peek().val === 'lambda') {
      const line = this.next().line;
      const params = this.peek().val === ':' ? [] : this.parseParamList(':');
      this.expect('PUNC', ':');
      const body = this.parseExpr();
      return { k: 'lambda', params, body, line };
    }
    const body = this.parseOr();
    if (this.match('KW', 'if')) {
      const test = this.parseOr();
      this.expect('KW', 'else');
      const orelse = this.parseExpr();
      return { k: 'ifexpr', test, body, orelse, line: body.line };
    }
    return body;
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.match('KW', 'or')) {
      left = { k: 'bin', op: 'or', left, right: this.parseAnd(), line: left.line };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseNot();
    while (this.match('KW', 'and')) {
      left = { k: 'bin', op: 'and', left, right: this.parseNot(), line: left.line };
    }
    return left;
  }

  private parseNot(): Expr {
    if (this.peek().type === 'KW' && this.peek().val === 'not') {
      const line = this.next().line;
      return { k: 'unary', op: 'not', expr: this.parseNot(), line };
    }
    return this.parseComparison();
  }

  private parseComparison(): Expr {
    const left = this.parseBitwiseOr();
    const ops: Array<{ op: string; right: Expr }> = [];
    while (true) {
      const t = this.peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.val)) {
        this.next();
        ops.push({ op: t.val, right: this.parseBitwiseOr() });
      } else if (t.type === 'KW' && t.val === 'in') {
        this.next();
        ops.push({ op: 'in', right: this.parseBitwiseOr() });
      } else if (t.type === 'KW' && t.val === 'not' && this.peek(1).type === 'KW' && this.peek(1).val === 'in') {
        this.next(); this.next();
        ops.push({ op: 'not in', right: this.parseBitwiseOr() });
      } else if (t.type === 'KW' && t.val === 'is') {
        this.next();
        if (this.match('KW', 'not')) ops.push({ op: 'is not', right: this.parseBitwiseOr() });
        else ops.push({ op: 'is', right: this.parseBitwiseOr() });
      } else {
        break;
      }
    }
    return ops.length > 0 ? { k: 'cmp', left, ops, line: left.line } : left;
  }

  private parseBitwiseOr(): Expr {
    let left = this.parseBitwiseXor();
    while (this.match('OP', '|')) left = { k: 'bin', op: '|', left, right: this.parseBitwiseXor(), line: left.line };
    return left;
  }
  private parseBitwiseXor(): Expr {
    let left = this.parseBitwiseAnd();
    while (this.match('OP', '^')) left = { k: 'bin', op: '^', left, right: this.parseBitwiseAnd(), line: left.line };
    return left;
  }
  private parseBitwiseAnd(): Expr {
    let left = this.parseShift();
    while (this.match('OP', '&')) left = { k: 'bin', op: '&', left, right: this.parseShift(), line: left.line };
    return left;
  }
  private parseShift(): Expr {
    let left = this.parseAdd();
    while (this.peek().type === 'OP' && (this.peek().val === '<<' || this.peek().val === '>>')) {
      const op = this.next().val;
      left = { k: 'bin', op, left, right: this.parseAdd(), line: left.line };
    }
    return left;
  }
  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().type === 'OP' && (this.peek().val === '+' || this.peek().val === '-')) {
      const op = this.next().val;
      left = { k: 'bin', op, left, right: this.parseMul(), line: left.line };
    }
    return left;
  }
  private parseMul(): Expr {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && ['*', '/', '//', '%', '@'].includes(this.peek().val)) {
      const op = this.next().val;
      left = { k: 'bin', op, left, right: this.parseUnary(), line: left.line };
    }
    return left;
  }
  private parseUnary(): Expr {
    const t = this.peek();
    if (t.type === 'OP' && ['+', '-', '~'].includes(t.val)) {
      this.next();
      return { k: 'unary', op: t.val, expr: this.parseUnary(), line: t.line };
    }
    return this.parsePower();
  }
  private parsePower(): Expr {
    const left = this.parsePostfix();
    if (this.match('OP', '**')) {
      return { k: 'bin', op: '**', left, right: this.parseUnary(), line: left.line };
    }
    return left;
  }

  private parsePostfix(): Expr {
    let expr = this.parseAtom();
    while (true) {
      const t = this.peek();
      if (t.type === 'PUNC' && t.val === '(') {
        this.next();
        const args: Array<{ name?: string; expr: Expr; star?: '*' | '**' }> = [];
        while (this.peek().val !== ')') {
          if (this.match('OP', '**')) {
            args.push({ star: '**', expr: this.parseExpr() });
          } else if (this.match('OP', '*')) {
            args.push({ star: '*', expr: this.parseExpr() });
          } else if (this.peek().type === 'ID' && this.peek(1).type === 'OP' && this.peek(1).val === '=') {
            const name = this.next().val;
            this.next();
            args.push({ name, expr: this.parseExpr() });
          } else {
            const e = this.parseExpr();
            if (this.peek().type === 'KW' && this.peek().val === 'for') {
              this.next();
              const target = this.exprToTarget(this.parseTargetList());
              this.expect('KW', 'in');
              const iter = this.parseOr();
              const cond = this.match('KW', 'if') ? this.parseExpr() : null;
              args.push({ expr: { k: 'comp', kind: 'list', elt: e, target, iter, cond, line: e.line } });
            } else {
              args.push({ expr: e });
            }
          }
          if (!this.match('PUNC', ',')) break;
        }
        this.expect('PUNC', ')');
        expr = { k: 'call', fn: expr, args, line: t.line };
      } else if (t.type === 'PUNC' && t.val === '.') {
        this.next();
        const attr = this.expect('ID').val;
        expr = { k: 'attr', obj: expr, attr, line: t.line };
      } else if (t.type === 'PUNC' && t.val === '[') {
        this.next();
        let start: Expr | null = null;
        if (this.peek().val !== ':') {
          start = this.parseTupleOrExpr();
        }
        if (this.match('PUNC', ':')) {
          let stop: Expr | null = null;
          let step: Expr | null = null;
          if (this.peek().val !== ':' && this.peek().val !== ']') stop = this.parseExpr();
          if (this.match('PUNC', ':') && this.peek().val !== ']') step = this.parseExpr();
          this.expect('PUNC', ']');
          expr = { k: 'slice', obj: expr, start, stop, step, line: t.line };
        } else {
          this.expect('PUNC', ']');
          expr = { k: 'idx', obj: expr, index: start!, line: t.line };
        }
      } else {
        break;
      }
    }
    return expr;
  }

  private parseAtom(): Expr {
    const t = this.peek();
    if (t.type === 'NUM') {
      this.next();
      const v =
        t.val.startsWith('0x') || t.val.startsWith('0X')
          ? parseInt(t.val.slice(2), 16)
          : t.val.startsWith('0b') || t.val.startsWith('0B')
            ? parseInt(t.val.slice(2), 2)
            : t.val.startsWith('0o') || t.val.startsWith('0O')
              ? parseInt(t.val.slice(2), 8)
              : Number(t.val);
      return { k: 'lit', v, line: t.line };
    }
    if (t.type === 'STR') {
      this.next();
      let str = t.val;
      while (this.peek().type === 'STR') str += this.next().val;
      return { k: 'lit', v: str, line: t.line };
    }
    if (t.type === 'FSTR') {
      this.next();
      return { k: 'fstr', raw: t.val, line: t.line };
    }
    if (t.type === 'KW') {
      if (t.val === 'True') { this.next(); return { k: 'lit', v: true, line: t.line }; }
      if (t.val === 'False') { this.next(); return { k: 'lit', v: false, line: t.line }; }
      if (t.val === 'None') { this.next(); return { k: 'lit', v: null, line: t.line }; }
    }
    if (t.type === 'ID') {
      this.next();
      return { k: 'var', name: t.val, line: t.line };
    }
    if (t.type === 'PUNC' && t.val === '(') {
      this.next();
      if (this.match('PUNC', ')')) return { k: 'tuple', items: [], line: t.line };
      const first = this.parseExpr();
      if (this.peek().type === 'KW' && this.peek().val === 'for') {
        this.next();
        const target = this.exprToTarget(this.parseTargetList());
        this.expect('KW', 'in');
        const iter = this.parseOr();
        const cond = this.match('KW', 'if') ? this.parseExpr() : null;
        this.expect('PUNC', ')');
        return { k: 'comp', kind: 'list', elt: first, target, iter, cond, line: t.line };
      }
      if (this.match('PUNC', ',')) {
        const items = [first];
        while (this.peek().val !== ')') {
          items.push(this.parseExpr());
          if (!this.match('PUNC', ',')) break;
        }
        this.expect('PUNC', ')');
        return { k: 'tuple', items, line: t.line };
      }
      this.expect('PUNC', ')');
      return first;
    }
    if (t.type === 'PUNC' && t.val === '[') {
      this.next();
      if (this.match('PUNC', ']')) return { k: 'list', items: [], line: t.line };
      const first = this.parseExpr();
      if (this.match('KW', 'for')) {
        const target = this.exprToTarget(this.parseTargetList());
        this.expect('KW', 'in');
        const iter = this.parseOr();
        const cond = this.match('KW', 'if') ? this.parseExpr() : null;
        this.expect('PUNC', ']');
        return { k: 'comp', kind: 'list', elt: first, target, iter, cond, line: t.line };
      }
      const items = [first];
      while (this.match('PUNC', ',') && this.peek().val !== ']') {
        items.push(this.parseExpr());
      }
      this.expect('PUNC', ']');
      return { k: 'list', items, line: t.line };
    }
    if (t.type === 'PUNC' && t.val === '{') {
      this.next();
      if (this.match('PUNC', '}')) return { k: 'dict', pairs: [], line: t.line };
      const first = this.parseExpr();
      if (this.match('PUNC', ':')) {
        const val = this.parseExpr();
        if (this.match('KW', 'for')) {
          const target = this.exprToTarget(this.parseTargetList());
          this.expect('KW', 'in');
          const iter = this.parseOr();
          const cond = this.match('KW', 'if') ? this.parseExpr() : null;
          this.expect('PUNC', '}');
          return { k: 'dictcomp', key: first, val, target, iter, cond, line: t.line };
        }
        const pairs: Array<[Expr, Expr]> = [[first, val]];
        while (this.match('PUNC', ',') && this.peek().val !== '}') {
          const k = this.parseExpr();
          this.expect('PUNC', ':');
          const v = this.parseExpr();
          pairs.push([k, v]);
        }
        this.expect('PUNC', '}');
        return { k: 'dict', pairs, line: t.line };
      }
      if (this.match('KW', 'for')) {
        const target = this.exprToTarget(this.parseTargetList());
        this.expect('KW', 'in');
        const iter = this.parseOr();
        const cond = this.match('KW', 'if') ? this.parseExpr() : null;
        this.expect('PUNC', '}');
        return { k: 'comp', kind: 'set', elt: first, target, iter, cond, line: t.line };
      }
      const items = [first];
      while (this.match('PUNC', ',') && this.peek().val !== '}') items.push(this.parseExpr());
      this.expect('PUNC', '}');
      return { k: 'set', items, line: t.line };
    }

    throw new PyError('SyntaxError', `unexpected token '${t.val || t.type}'`, t.line);
  }
}

// ---------- Runtime & Environment ----------

class Env {
  parent: Env | null;
  vars = new Map<string, PyVal>();
  globals = new Set<string>();
  nonlocals = new Set<string>();
  root: Env;

  constructor(parent: Env | null = null) {
    this.parent = parent;
    this.root = parent ? parent.root : this;
  }

  get(name: string, line: number): PyVal {
    if (this.globals.has(name)) {
      if (this.root.vars.has(name)) return this.root.vars.get(name)!;
      throw new PyError('NameError', `name '${name}' is not defined`, line);
    }
    if (this.vars.has(name)) return this.vars.get(name)!;
    if (this.parent) return this.parent.get(name, line);
    throw new PyError('NameError', `name '${name}' is not defined`, line);
  }

  set(name: string, val: PyVal) {
    if (this.globals.has(name)) {
      this.root.vars.set(name, val);
      return;
    }
    if (this.nonlocals.has(name)) {
      let cur = this.parent;
      while (cur && cur !== this.root) {
        if (cur.vars.has(name)) {
          cur.vars.set(name, val);
          return;
        }
        cur = cur.parent;
      }
    }
    this.vars.set(name, val);
  }
}

interface ExecCtx {
  stdout: string[];
  stdinLines: string[];
  stdinIdx: number;
  plots: PyPlotFigure[];
  activePlot: PyPlotFigure | null;
  steps: number;
  maxSteps: number;
  startMs: number;
  maxMs: number;
  tick: (line: number) => void;
}

function isTruthy(v: PyVal): boolean {
  if (v === null || v === false) return false;
  if (v === true) return true;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (typeof v === 'object') {
    if (v.kind === 'list' || v.kind === 'tuple') return v.items.length > 0;
    if (v.kind === 'dict' || v.kind === 'set') return v.entries.size > 0;
    if (v.kind === 'ndarray') return v.data.length > 0;
    if (v.kind === 'series') return v.values.length > 0;
    if (v.kind === 'dataframe') return (v.data[v.columns[0]]?.length ?? 0) > 0;
  }
  return true;
}

function pyKey(v: PyVal, line: number): string {
  if (v === null) return 'N:';
  if (typeof v === 'boolean') return `B:${v ? 1 : 0}`;
  if (typeof v === 'number') return `D:${v}`;
  if (typeof v === 'string') return `S:${v}`;
  if (typeof v === 'object' && v.kind === 'tuple') {
    return `T:[${v.items.map((x) => pyKey(x, line)).join(',')}]`;
  }
  throw new PyError('TypeError', 'unhashable type', line);
}

function pyEqual(a: PyVal, b: PyVal): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'boolean') return a === (b ? 1 : 0);
  if (typeof a === 'boolean' && typeof b === 'number') return (a ? 1 : 0) === b;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if ((a.kind === 'list' && b.kind === 'list') || (a.kind === 'tuple' && b.kind === 'tuple')) {
      return a.items.length === b.items.length && a.items.every((x, i) => pyEqual(x, b.items[i]));
    }
    if (a.kind === 'ndarray' && b.kind === 'ndarray') {
      return a.data.length === b.data.length && a.data.every((x, i) => pyEqual(x, b.data[i]));
    }
    if (a.kind === 'dict' && b.kind === 'dict') {
      if (a.entries.size !== b.entries.size) return false;
      for (const [k, ent] of a.entries) {
        const other = b.entries.get(k);
        if (!other || !pyEqual(ent.value, other.value)) return false;
      }
      return true;
    }
    if (a.kind === 'set' && b.kind === 'set') {
      if (a.entries.size !== b.entries.size) return false;
      for (const k of a.entries.keys()) if (!b.entries.has(k)) return false;
      return true;
    }
  }
  return false;
}

function formatNum(n: number): string {
  if (Object.is(n, -0)) return '0';
  if (Number.isInteger(n)) return String(n);
  const rounded = Number(n.toFixed(6));
  return String(rounded);
}

function formatDataFrame(df: PyDataFrame): string {
  const nRows = df.columns.length > 0 ? (df.data[df.columns[0]]?.length ?? 0) : 0;
  if (df.columns.length === 0) return 'Empty DataFrame';
  const showRows = Math.min(nRows, 20);
  const idxLabels = Array.from({ length: showRows }, (_, i) => String(i));
  const idxW = Math.max(1, ...idxLabels.map((s) => s.length));
  const widths = df.columns.map((c) => {
    const colVals = (df.data[c] || []).slice(0, showRows).map((v) =>
      typeof v === 'number' ? formatNum(v) : String(v ?? 'NaN')
    );
    return Math.max(c.length, ...colVals.map((s) => s.length));
  });

  const header = ' '.repeat(idxW) + '  ' + df.columns.map((c, i) => c.padStart(widths[i])).join('  ');
  const lines = [header];
  for (let r = 0; r < showRows; r++) {
    const rowStr = df.columns
      .map((c, i) => {
        const v = df.data[c][r];
        const txt = typeof v === 'number' ? formatNum(v) : String(v ?? 'NaN');
        return txt.padStart(widths[i]);
      })
      .join('  ');
    lines.push(idxLabels[r].padStart(idxW) + '  ' + rowStr);
  }
  if (nRows > showRows) lines.push(`... (${nRows} rows x ${df.columns.length} columns)`);
  return lines.join('\n');
}

function formatSeries(s: PySeries): string {
  const show = Math.min(s.values.length, 20);
  const idxStrs = s.index.slice(0, show).map((v) => String(v));
  const idxW = Math.max(1, ...idxStrs.map((x) => x.length));
  const lines: string[] = [];
  for (let i = 0; i < show; i++) {
    const val = s.values[i];
    const txt = typeof val === 'number' ? formatNum(val) : String(val ?? 'NaN');
    lines.push(`${idxStrs[i].padEnd(idxW)}  ${txt}`);
  }
  if (s.name) lines.push(`Name: ${s.name}, length: ${s.values.length}`);
  return lines.join('\n');
}

function pyRepr(v: PyVal, ctx?: ExecCtx, line = 1): string {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return Object.is(v, -0) ? '0' : String(v);
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (typeof v === 'object') {
    if (v.kind === 'list') return `[${v.items.map((x) => pyRepr(x, ctx, line)).join(', ')}]`;
    if (v.kind === 'tuple') {
      if (v.items.length === 1) return `(${pyRepr(v.items[0], ctx, line)},)`;
      return `(${v.items.map((x) => pyRepr(x, ctx, line)).join(', ')})`;
    }
    if (v.kind === 'ndarray') {
      return `array([${v.data.map((x) => (typeof x === 'number' ? formatNum(x) : pyRepr(x, ctx, line))).join(', ')}])`;
    }
    if (v.kind === 'series') return formatSeries(v);
    if (v.kind === 'dataframe') return formatDataFrame(v);
    if (v.kind === 'dict') {
      const parts: string[] = [];
      v.entries.forEach((ent) => parts.push(`${pyRepr(ent.key, ctx, line)}: ${pyRepr(ent.value, ctx, line)}`));
      return `{${parts.join(', ')}}`;
    }
    if (v.kind === 'set') {
      if (v.entries.size === 0) return 'set()';
      const parts: string[] = [];
      v.entries.forEach((val) => parts.push(pyRepr(val, ctx, line)));
      return `{${parts.join(', ')}}`;
    }
    if (v.kind === 'func') return `<function ${v.name}>`;
    if (v.kind === 'builtin') return `<built-in function ${v.name}>`;
    if (v.kind === 'class') return `<class '${v.name}'>`;
    if (v.kind === 'module') return `<module '${v.name}'>`;
    if (v.kind === 'instance') {
      const m = lookupClassMethod(v.cls, '__str__') || lookupClassMethod(v.cls, '__repr__');
      if (m && ctx) {
        const res = callCallable(m, [v], {}, ctx, line);
        return typeof res === 'string' ? res : pyStr(res, ctx, line);
      }
      return `<${v.cls.name} object>`;
    }
  }
  return String(v);
}

function pyStr(v: PyVal, ctx?: ExecCtx, line = 1): string {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') {
    if (v.kind === 'dataframe') return formatDataFrame(v);
    if (v.kind === 'series') return formatSeries(v);
    if (v.kind === 'ndarray') {
      return `[${v.data.map((x) => (typeof x === 'number' ? formatNum(x) : pyStr(x, ctx, line))).join(' ')}]`;
    }
    if (v.kind === 'instance') {
      const m = lookupClassMethod(v.cls, '__str__');
      if (m && ctx) {
        const res = callCallable(m, [v], {}, ctx, line);
        return typeof res === 'string' ? res : String(res);
      }
    }
  }
  return pyRepr(v, ctx, line);
}

function toIterable(v: PyVal, line: number): PyVal[] {
  if (typeof v === 'string') return Array.from(v);
  if (v && typeof v === 'object') {
    if (v.kind === 'list' || v.kind === 'tuple') return v.items;
    if (v.kind === 'ndarray') return v.data;
    if (v.kind === 'series') return v.values;
    if (v.kind === 'set') return Array.from(v.entries.values());
    if (v.kind === 'dict') return Array.from(v.entries.values()).map((e) => e.key);
  }
  throw new PyError('TypeError', 'object is not iterable', line);
}

function toNumberArray(v: PyVal, line: number): number[] {
  return toIterable(v, line).map((x) => Number(x));
}

function toMatrix(v: PyVal, line: number): number[][] {
  if (v && typeof v === 'object' && v.kind === 'ndarray' && v.shape.length === 2) {
    const [r, c] = v.shape;
    const mat: number[][] = [];
    for (let i = 0; i < r; i++) {
      mat.push(v.data.slice(i * c, (i + 1) * c).map(Number));
    }
    return mat;
  }
  if (v && typeof v === 'object' && v.kind === 'dataframe') {
    const nRows = v.columns.length > 0 ? (v.data[v.columns[0]]?.length ?? 0) : 0;
    const mat: number[][] = [];
    for (let r = 0; r < nRows; r++) {
      mat.push(v.columns.map((c) => Number(v.data[c][r])));
    }
    return mat;
  }
  const rows = toIterable(v, line);
  return rows.map((row) => toNumberArray(row, line));
}

function makeArray(items: PyVal[]): PyArray {
  // Detect 2D nested lists
  if (
    items.length > 0 &&
    items.every(
      (it) =>
        it &&
        typeof it === 'object' &&
        (it.kind === 'list' || it.kind === 'tuple' || it.kind === 'ndarray')
    )
  ) {
    const first = items[0] as PyList | PyTuple | PyArray;
    const cols = first.kind === 'ndarray' ? first.data.length : first.items.length;
    const sameLen = items.every((it) => {
      const seq = it as PyList | PyTuple | PyArray;
      const len = seq.kind === 'ndarray' ? seq.data.length : seq.items.length;
      return len === cols;
    });
    if (sameLen) {
      const flat: PyVal[] = [];
      for (const it of items) {
        const seq = it as PyList | PyTuple | PyArray;
        flat.push(...(seq.kind === 'ndarray' ? seq.data : seq.items));
      }
      return { kind: 'ndarray', data: flat, shape: [items.length, cols] };
    }
  }
  return { kind: 'ndarray', data: [...items], shape: [items.length] };
}

function lookupClassMethod(cls: PyClass, name: string): PyFunc | null {
  if (cls.methods.has(name)) return cls.methods.get(name)!;
  if (cls.base) return lookupClassMethod(cls.base, name);
  return null;
}

function lookupClassAttr(cls: PyClass, name: string): PyVal | undefined {
  if (cls.attrs.has(name)) return cls.attrs.get(name)!;
  if (cls.methods.has(name)) return cls.methods.get(name)!;
  if (cls.base) return lookupClassAttr(cls.base, name);
  return undefined;
}

function callCallable(
  fn: PyVal,
  args: PyVal[],
  kwargs: Record<string, PyVal>,
  ctx: ExecCtx,
  line: number
): PyVal {
  ctx.tick(line);
  if (!fn || typeof fn !== 'object') {
    throw new PyError('TypeError', `'${typeof fn}' object is not callable`, line);
  }
  if (fn.kind === 'builtin') {
    return fn.fn(args, kwargs, ctx, line);
  }
  if (fn.kind === 'class') {
    const inst: PyInstance = { kind: 'instance', cls: fn, attrs: new Map() };
    const init = lookupClassMethod(fn, '__init__');
    if (init) {
      callCallable(init, [inst, ...args], kwargs, ctx, line);
    } else if (args.length > 0) {
      throw new PyError('TypeError', `${fn.name}() takes no arguments`, line);
    }
    return inst;
  }
  if (fn.kind === 'func') {
    const scope = new Env(fn.closure);
    const remainingKw = { ...kwargs };
    let argIdx = 0;

    for (const p of fn.params) {
      if (p.star === '*') {
        const rest = args.slice(argIdx);
        argIdx = args.length;
        scope.vars.set(p.name, { kind: 'tuple', items: rest });
      } else if (p.star === '**') {
        const entries = new Map<string, { key: PyVal; value: PyVal }>();
        for (const [k, v] of Object.entries(remainingKw)) {
          entries.set(`S:${k}`, { key: k, value: v });
          delete remainingKw[k];
        }
        scope.vars.set(p.name, { kind: 'dict', entries });
      } else if (argIdx < args.length) {
        scope.vars.set(p.name, args[argIdx++]);
      } else if (Object.prototype.hasOwnProperty.call(remainingKw, p.name)) {
        scope.vars.set(p.name, remainingKw[p.name]);
        delete remainingKw[p.name];
      } else if (p.defaultExpr) {
        scope.vars.set(p.name, evalExpr(p.defaultExpr, fn.closure, ctx));
      } else {
        throw new PyError('TypeError', `${fn.name}() missing required argument: '${p.name}'`, line);
      }
    }

    if (argIdx < args.length) {
      throw new PyError('TypeError', `${fn.name}() takes ${fn.params.length} arguments but ${args.length} were given`, line);
    }
    const extraKw = Object.keys(remainingKw);
    if (extraKw.length > 0) {
      throw new PyError('TypeError', `${fn.name}() got unexpected keyword argument '${extraKw[0]}'`, line);
    }

    try {
      execBlock(fn.body, scope, ctx);
    } catch (sig) {
      if (sig instanceof ReturnSignal) return sig.value;
      throw sig;
    }
    return null;
  }
  throw new PyError('TypeError', 'object is not callable', line);
}

function formatWithSpec(val: PyVal, spec: string, ctx: ExecCtx, line: number): string {
  if (!spec) return pyStr(val, ctx, line);
  const m = spec.match(/^(?:([<>^])(\d+))?(?:\.(\d+))?([dfsxXb%])?$/);
  if (!m) return pyStr(val, ctx, line);
  const [, align, widthStr, precStr, typ] = m;
  let s = '';
  if (typ === 'f' || (precStr && !typ && typeof val === 'number')) {
    const p = precStr ? Number(precStr) : 6;
    s = Number(val).toFixed(p);
  } else if (typ === '%') {
    const p = precStr ? Number(precStr) : 6;
    s = (Number(val) * 100).toFixed(p) + '%';
  } else if (typ === 'd') {
    s = String(Math.trunc(Number(val)));
  } else if (typ === 'x') {
    s = Math.trunc(Number(val)).toString(16);
  } else if (typ === 'X') {
    s = Math.trunc(Number(val)).toString(16).toUpperCase();
  } else if (typ === 'b') {
    s = Math.trunc(Number(val)).toString(2);
  } else {
    s = pyStr(val, ctx, line);
  }
  if (widthStr) {
    const w = Number(widthStr);
    if (s.length < w) {
      const pad = ' '.repeat(w - s.length);
      if (align === '<') s = s + pad;
      else if (align === '^') {
        const left = Math.floor(pad.length / 2);
        s = pad.slice(0, left) + s + pad.slice(left);
      } else {
        s = pad + s;
      }
    }
  }
  return s;
}

function evalFString(raw: string, env: Env, ctx: ExecCtx, line: number): string {
  let out = '';
  let i = 0;
  while (i < raw.length) {
    if (raw[i] === '{') {
      if (raw[i + 1] === '{') {
        out += '{';
        i += 2;
        continue;
      }
      let depth = 1;
      let j = i + 1;
      let inQ: string | null = null;
      let colonIdx = -1;
      while (j < raw.length && depth > 0) {
        const c = raw[j];
        if (inQ) {
          if (c === '\\') { j += 2; continue; }
          if (c === inQ) inQ = null;
        } else {
          if (c === "'" || c === '"') inQ = c;
          else if (c === '{') depth++;
          else if (c === '}') { depth--; if (depth === 0) break; }
          else if (c === ':' && depth === 1 && colonIdx === -1) colonIdx = j;
        }
        j++;
      }
      if (depth !== 0) throw new PyError('SyntaxError', "f-string: single '{' is not allowed", line);
      const exprText = (colonIdx >= 0 ? raw.slice(i + 1, colonIdx) : raw.slice(i + 1, j)).trim();
      const spec = colonIdx >= 0 ? raw.slice(colonIdx + 1, j).trim() : '';
      const toks = tokenize(exprText);
      const stmts = new Parser(toks).parseModule();
      if (stmts.length === 0 || stmts[0].k !== 'expr') {
        throw new PyError('SyntaxError', 'invalid f-string expression', line);
      }
      const val = evalExpr(stmts[0].expr, env, ctx);
      out += formatWithSpec(val, spec, ctx, line);
      i = j + 1;
    } else if (raw[i] === '}' && raw[i + 1] === '}') {
      out += '}';
      i += 2;
    } else {
      out += raw[i];
      i++;
    }
  }
  return out;
}

function getAttr(obj: PyVal, attr: string, line: number): PyVal {
  if (obj && typeof obj === 'object') {
    if (obj.kind === 'module') {
      if (obj.attrs.has(attr)) return obj.attrs.get(attr)!;
      throw new PyError('AttributeError', `module '${obj.name}' has no attribute '${attr}'`, line);
    }
    if (obj.kind === 'instance') {
      if (obj.attrs.has(attr)) return obj.attrs.get(attr)!;
      const clsAttr = lookupClassAttr(obj.cls, attr);
      if (clsAttr !== undefined) {
        if (clsAttr && typeof clsAttr === 'object' && clsAttr.kind === 'func') {
          return {
            kind: 'builtin',
            name: `${obj.cls.name}.${attr}`,
            fn: (args, kw, ctx, ln) => callCallable(clsAttr, [obj, ...args], kw, ctx, ln),
          };
        }
        return clsAttr;
      }
      throw new PyError('AttributeError', `'${obj.cls.name}' object has no attribute '${attr}'`, line);
    }
    if (obj.kind === 'class') {
      const clsAttr = lookupClassAttr(obj, attr);
      if (clsAttr !== undefined) return clsAttr;
      throw new PyError('AttributeError', `class '${obj.name}' has no attribute '${attr}'`, line);
    }
    if (obj.kind === 'ndarray') return ndarrayAttr(obj, attr, line);
    if (obj.kind === 'series') return seriesAttr(obj, attr, line);
    if (obj.kind === 'dataframe') return dataframeAttr(obj, attr, line);
    if (obj.kind === 'list') return listMethod(obj, attr, line);
    if (obj.kind === 'dict') return dictMethod(obj, attr, line);
    if (obj.kind === 'set') return setMethod(obj, attr, line);
  }
  if (typeof obj === 'string') return strMethod(obj, attr, line);
  throw new PyError('AttributeError', `'${typeof obj}' object has no attribute '${attr}'`, line);
}

// ---------- Array / Series / DataFrame Methods ----------

function ndarrayAttr(arr: PyArray, attr: string, line: number): PyVal {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `ndarray.${attr}`, fn });
  const nums = () => arr.data.map(Number);
  switch (attr) {
    case 'shape': return { kind: 'tuple', items: arr.shape };
    case 'ndim': return arr.shape.length;
    case 'size': return arr.data.length;
    case 'T': {
      if (arr.shape.length !== 2) return arr;
      const [r, c] = arr.shape;
      const out: PyVal[] = [];
      for (let j = 0; j < c; j++) for (let i = 0; i < r; i++) out.push(arr.data[i * c + j]);
      return { kind: 'ndarray', data: out, shape: [c, r] };
    }
    case 'tolist': return b(() => {
      if (arr.shape.length === 2) {
        const [r, c] = arr.shape;
        const rows: PyVal[] = [];
        for (let i = 0; i < r; i++) rows.push({ kind: 'list', items: arr.data.slice(i * c, (i + 1) * c) });
        return { kind: 'list', items: rows };
      }
      return { kind: 'list', items: [...arr.data] };
    });
    case 'flatten': return b(() => ({ kind: 'ndarray', data: [...arr.data], shape: [arr.data.length] }));
    case 'copy': return b(() => ({ kind: 'ndarray', data: [...arr.data], shape: [...arr.shape] }));
    case 'reshape': return b((args, _kw, _ctx, ln) => {
      const dims = args.length === 1 && typeof args[0] === 'object' ? toNumberArray(args[0], ln) : args.map(Number);
      const total = arr.data.length;
      const resolved = dims.map((d) => (d === -1 ? Math.trunc(total / Math.max(1, dims.filter((x) => x > 0).reduce((a, x) => a * x, 1))) : Math.trunc(d)));
      if (resolved.reduce((a, x) => a * x, 1) !== total) {
        throw new PyError('ValueError', `cannot reshape array of size ${total}`, ln);
      }
      return { kind: 'ndarray', data: [...arr.data], shape: resolved };
    });
    case 'sum': return b(() => nums().reduce((a, x) => a + x, 0));
    case 'mean': return b(() => {
      const ns = nums();
      return ns.length ? ns.reduce((a, x) => a + x, 0) / ns.length : 0;
    });
    case 'std': return b(() => {
      const ns = nums();
      if (!ns.length) return 0;
      const m = ns.reduce((a, x) => a + x, 0) / ns.length;
      return Math.sqrt(ns.reduce((a, x) => a + (x - m) ** 2, 0) / ns.length);
    });
    case 'var': return b(() => {
      const ns = nums();
      if (!ns.length) return 0;
      const m = ns.reduce((a, x) => a + x, 0) / ns.length;
      return ns.reduce((a, x) => a + (x - m) ** 2, 0) / ns.length;
    });
    case 'min': return b(() => Math.min(...nums()));
    case 'max': return b(() => Math.max(...nums()));
    case 'argmin': return b(() => {
      const ns = nums();
      let best = 0;
      for (let i = 1; i < ns.length; i++) if (ns[i] < ns[best]) best = i;
      return best;
    });
    case 'argmax': return b(() => {
      const ns = nums();
      let best = 0;
      for (let i = 1; i < ns.length; i++) if (ns[i] > ns[best]) best = i;
      return best;
    });
    case 'round': return b(([d = 0]) => {
      const f = Math.pow(10, Math.trunc(Number(d)));
      return { kind: 'ndarray', data: nums().map((n) => Math.round(n * f) / f), shape: [...arr.shape] };
    });
    case 'dot': return b(([other], _kw, _ctx, ln) => npDot(arr, other, ln));
    default:
      throw new PyError('AttributeError', `'ndarray' object has no attribute '${attr}'`, line);
  }
}

function seriesAttr(s: PySeries, attr: string, line: number): PyVal {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `Series.${attr}`, fn });
  const nums = () => s.values.filter((v) => v !== null && !Number.isNaN(Number(v))).map(Number);
  switch (attr) {
    case 'values': return { kind: 'ndarray', data: [...s.values], shape: [s.values.length] };
    case 'index': return { kind: 'list', items: [...s.index] };
    case 'name': return s.name;
    case 'mean': return b(() => { const ns = nums(); return ns.reduce((a, x) => a + x, 0) / Math.max(1, ns.length); });
    case 'sum': return b(() => nums().reduce((a, x) => a + x, 0));
    case 'min': return b(() => Math.min(...nums()));
    case 'max': return b(() => Math.max(...nums()));
    case 'std': return b(() => {
      const ns = nums();
      if (ns.length < 2) return 0;
      const m = ns.reduce((a, x) => a + x, 0) / ns.length;
      return Math.sqrt(ns.reduce((a, x) => a + (x - m) ** 2, 0) / (ns.length - 1));
    });
    case 'tolist': return b(() => ({ kind: 'list', items: [...s.values] }));
    case 'head': return b(([n = 5]) => ({
      kind: 'series',
      name: s.name,
      index: s.index.slice(0, Number(n)),
      values: s.values.slice(0, Number(n)),
    }));
    case 'value_counts': return b(() => {
      const counts = new Map<string, { val: PyVal; count: number }>();
      for (const v of s.values) {
        const k = String(v);
        const cur = counts.get(k);
        if (cur) cur.count++;
        else counts.set(k, { val: v, count: 1 });
      }
      const sorted = Array.from(counts.values()).sort((a, b) => b.count - a.count);
      return {
        kind: 'series',
        name: 'count',
        index: sorted.map((x) => x.val),
        values: sorted.map((x) => x.count),
      };
    });
    default:
      throw new PyError('AttributeError', `'Series' object has no attribute '${attr}'`, line);
  }
}

function dataframeAttr(df: PyDataFrame, attr: string, line: number): PyVal {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `DataFrame.${attr}`, fn });
  const nRows = df.columns.length > 0 ? (df.data[df.columns[0]]?.length ?? 0) : 0;
  switch (attr) {
    case 'columns': return { kind: 'list', items: [...df.columns] };
    case 'shape': return { kind: 'tuple', items: [nRows, df.columns.length] };
    case 'values': {
      const flat: PyVal[] = [];
      for (let r = 0; r < nRows; r++) for (const c of df.columns) flat.push(df.data[c][r]);
      return { kind: 'ndarray', data: flat, shape: [nRows, df.columns.length] };
    }
    case 'head': return b(([n = 5]) => sliceDataFrame(df, 0, Math.min(nRows, Number(n))));
    case 'tail': return b(([n = 5]) => sliceDataFrame(df, Math.max(0, nRows - Number(n)), nRows));
    case 'mean':
    case 'sum':
    case 'min':
    case 'max':
      return b(() => {
        const numCols: string[] = [];
        const vals: number[] = [];
        for (const c of df.columns) {
          const ns = df.data[c].filter((v) => typeof v === 'number') as number[];
          if (ns.length === nRows && nRows > 0) {
            numCols.push(c);
            if (attr === 'sum') vals.push(ns.reduce((a, x) => a + x, 0));
            else if (attr === 'mean') vals.push(ns.reduce((a, x) => a + x, 0) / ns.length);
            else if (attr === 'min') vals.push(Math.min(...ns));
            else vals.push(Math.max(...ns));
          }
        }
        return { kind: 'series', name: attr, index: numCols, values: vals };
      });
    case 'describe': return b(() => {
      const stats = ['count', 'mean', 'std', 'min', 'max'];
      const numCols = df.columns.filter((c) => df.data[c].every((v) => typeof v === 'number'));
      const outData: Record<string, PyVal[]> = { stat: stats };
      for (const c of numCols) {
        const ns = df.data[c] as number[];
        const m = ns.reduce((a, x) => a + x, 0) / Math.max(1, ns.length);
        const std = ns.length > 1 ? Math.sqrt(ns.reduce((a, x) => a + (x - m) ** 2, 0) / (ns.length - 1)) : 0;
        outData[c] = [ns.length, m, std, Math.min(...ns), Math.max(...ns)];
      }
      return { kind: 'dataframe', columns: ['stat', ...numCols], data: outData };
    });
    case 'sort_values': return b((args, kw, _ctx, ln) => {
      const col = String(kw.by ?? args[0]);
      const asc = kw.ascending === undefined ? true : Boolean(kw.ascending);
      if (!df.data[col]) throw new PyError('KeyError', col, ln);
      const idxs = Array.from({ length: nRows }, (_, i) => i);
      idxs.sort((i, j) => compareValues(df.data[col][i], df.data[col][j], ln) * (asc ? 1 : -1));
      const newData: Record<string, PyVal[]> = {};
      for (const c of df.columns) newData[c] = idxs.map((i) => df.data[c][i]);
      return { kind: 'dataframe', columns: [...df.columns], data: newData };
    });
    case 'groupby': return b(([col], _kw, _ctx, ln) => {
      const keyCol = String(col);
      if (!df.data[keyCol]) throw new PyError('KeyError', keyCol, ln);
      const groups = new Map<string, { key: PyVal; idxs: number[] }>();
      for (let i = 0; i < nRows; i++) {
        const kv = df.data[keyCol][i];
        const ks = String(kv);
        if (!groups.has(ks)) groups.set(ks, { key: kv, idxs: [] });
        groups.get(ks)!.idxs.push(i);
      }
      const agg = (mode: 'mean' | 'sum' | 'count'): PyDataFrame => {
        const numCols = df.columns.filter((c) => c !== keyCol && df.data[c].every((v) => typeof v === 'number'));
        const outCols = [keyCol, ...(mode === 'count' ? df.columns.filter((c) => c !== keyCol) : numCols)];
        const outData: Record<string, PyVal[]> = {};
        outCols.forEach((c) => { outData[c] = []; });
        groups.forEach((g) => {
          outData[keyCol].push(g.key);
          for (const c of outCols.slice(1)) {
            const vals = g.idxs.map((idx) => Number(df.data[c][idx]));
            if (mode === 'count') outData[c].push(g.idxs.length);
            else if (mode === 'sum') outData[c].push(vals.reduce((a, x) => a + x, 0));
            else outData[c].push(vals.reduce((a, x) => a + x, 0) / vals.length);
          }
        });
        return { kind: 'dataframe', columns: outCols, data: outData };
      };
      const mods = new Map<string, PyVal>();
      mods.set('mean', makeBuiltin('groupby.mean', () => agg('mean')));
      mods.set('sum', makeBuiltin('groupby.sum', () => agg('sum')));
      mods.set('count', makeBuiltin('groupby.count', () => agg('count')));
      return { kind: 'module', name: 'DataFrameGroupBy', attrs: mods };
    });
    case 'to_dict': return b(() => {
      const entries = new Map<string, { key: PyVal; value: PyVal }>();
      for (const c of df.columns) {
        entries.set(`S:${c}`, { key: c, value: { kind: 'list', items: [...df.data[c]] } });
      }
      return { kind: 'dict', entries };
    });
    default:
      if (df.columns.includes(attr)) {
        return { kind: 'series', name: attr, index: Array.from({ length: nRows }, (_, i) => i), values: [...df.data[attr]] };
      }
      throw new PyError('AttributeError', `'DataFrame' object has no attribute '${attr}'`, line);
  }
}

function sliceDataFrame(df: PyDataFrame, start: number, stop: number): PyDataFrame {
  const data: Record<string, PyVal[]> = {};
  for (const c of df.columns) data[c] = df.data[c].slice(start, stop);
  return { kind: 'dataframe', columns: [...df.columns], data };
}

function strMethod(s: string, attr: string, line: number): PyBuiltin {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `str.${attr}`, fn });
  switch (attr) {
    case 'upper': return b(() => s.toUpperCase());
    case 'lower': return b(() => s.toLowerCase());
    case 'title': return b(() => s.replace(/\b\w/g, (c) => c.toUpperCase()));
    case 'capitalize': return b(() => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : ''));
    case 'strip': return b(([ch]) => ch ? s.replace(new RegExp(`^[${String(ch)}]+|[${String(ch)}]+$`, 'g'), '') : s.trim());
    case 'lstrip': return b(() => s.trimStart());
    case 'rstrip': return b(() => s.trimEnd());
    case 'split': return b(([sep]) => ({
      kind: 'list',
      items: sep === undefined || sep === null ? (s.trim() ? s.trim().split(/\s+/) : []) : s.split(String(sep)),
    }));
    case 'join': return b(([iter], _kw, _ctx, ln) =>
      toIterable(iter, ln).map((x) => pyStr(x, _ctx, ln)).join(s)
    );
    case 'replace': return b(([a, r, count]) => {
      const target = String(a);
      const rep = String(r);
      if (count === undefined) return s.split(target).join(rep);
      let res = s;
      for (let i = 0; i < Number(count); i++) res = res.replace(target, rep);
      return res;
    });
    case 'find': return b(([sub]) => s.indexOf(String(sub)));
    case 'index': return b(([sub], _kw, _ctx, ln) => {
      const idx = s.indexOf(String(sub));
      if (idx < 0) throw new PyError('ValueError', 'substring not found', ln);
      return idx;
    });
    case 'count': return b(([sub]) => {
      const t = String(sub);
      return t ? s.split(t).length - 1 : s.length + 1;
    });
    case 'startswith': return b(([p]) => s.startsWith(String(p)));
    case 'endswith': return b(([p]) => s.endsWith(String(p)));
    case 'isdigit': return b(() => /^\d+$/.test(s));
    case 'isalpha': return b(() => /^[a-zA-Z]+$/.test(s));
    case 'isalnum': return b(() => /^[a-zA-Z0-9]+$/.test(s));
    case 'format': return b((args, kw, ctx, ln) => {
      let auto = 0;
      return s.replace(/\{([^}]*)\}/g, (_all, inside) => {
        const trimmed = String(inside).trim();
        if (!trimmed) return pyStr(args[auto++], ctx, ln);
        if (/^\d+$/.test(trimmed)) return pyStr(args[Number(trimmed)], ctx, ln);
        if (Object.prototype.hasOwnProperty.call(kw, trimmed)) return pyStr(kw[trimmed], ctx, ln);
        return '';
      });
    });
    default:
      throw new PyError('AttributeError', `'str' object has no attribute '${attr}'`, line);
  }
}

function listMethod(list: PyList, attr: string, line: number): PyBuiltin {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `list.${attr}`, fn });
  switch (attr) {
    case 'append': return b(([x]) => { list.items.push(x); return null; });
    case 'extend': return b(([it], _kw, _ctx, ln) => { list.items.push(...toIterable(it, ln)); return null; });
    case 'insert': return b(([idx, x]) => { list.items.splice(Number(idx), 0, x); return null; });
    case 'pop': return b(([idx], _kw, _ctx, ln) => {
      if (list.items.length === 0) throw new PyError('IndexError', 'pop from empty list', ln);
      const i = idx === undefined ? list.items.length - 1 : (Number(idx) < 0 ? list.items.length + Number(idx) : Number(idx));
      if (i < 0 || i >= list.items.length) throw new PyError('IndexError', 'pop index out of range', ln);
      return list.items.splice(i, 1)[0];
    });
    case 'remove': return b(([x], _kw, _ctx, ln) => {
      const idx = list.items.findIndex((item) => pyEqual(item, x));
      if (idx < 0) throw new PyError('ValueError', 'list.remove(x): x not in list', ln);
      list.items.splice(idx, 1);
      return null;
    });
    case 'clear': return b(() => { list.items.length = 0; return null; });
    case 'copy': return b(() => ({ kind: 'list', items: [...list.items] }));
    case 'reverse': return b(() => { list.items.reverse(); return null; });
    case 'index': return b(([x], _kw, _ctx, ln) => {
      const idx = list.items.findIndex((item) => pyEqual(item, x));
      if (idx < 0) throw new PyError('ValueError', 'x not in list', ln);
      return idx;
    });
    case 'count': return b(([x]) => list.items.filter((item) => pyEqual(item, x)).length);
    case 'sort': return b((_args, kw, ctx, ln) => {
      const rev = Boolean(kw.reverse);
      const keyFn = kw.key;
      const decorated = list.items.map((item) => ({
        item,
        k: keyFn ? callCallable(keyFn, [item], {}, ctx, ln) : item,
      }));
      decorated.sort((a, b) => compareValues(a.k, b.k, ln) * (rev ? -1 : 1));
      list.items = decorated.map((d) => d.item);
      return null;
    });
    default:
      throw new PyError('AttributeError', `'list' object has no attribute '${attr}'`, line);
  }
}

function dictMethod(dict: PyDict, attr: string, line: number): PyBuiltin {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `dict.${attr}`, fn });
  switch (attr) {
    case 'get': return b(([k, def = null], _kw, _ctx, ln) => dict.entries.get(pyKey(k, ln))?.value ?? def);
    case 'keys': return b(() => ({ kind: 'list', items: Array.from(dict.entries.values()).map((e) => e.key) }));
    case 'values': return b(() => ({ kind: 'list', items: Array.from(dict.entries.values()).map((e) => e.value) }));
    case 'items': return b(() => ({
      kind: 'list',
      items: Array.from(dict.entries.values()).map((e) => ({ kind: 'tuple', items: [e.key, e.value] })),
    }));
    case 'pop': return b(([k, def], _kw, _ctx, ln) => {
      const pk = pyKey(k, ln);
      const ent = dict.entries.get(pk);
      if (ent) { dict.entries.delete(pk); return ent.value; }
      if (def !== undefined) return def;
      throw new PyError('KeyError', pyRepr(k), ln);
    });
    case 'update': return b(([other]) => {
      if (other && typeof other === 'object' && other.kind === 'dict') {
        other.entries.forEach((v, k) => dict.entries.set(k, { ...v }));
      }
      return null;
    });
    case 'setdefault': return b(([k, def = null], _kw, _ctx, ln) => {
      const pk = pyKey(k, ln);
      if (!dict.entries.has(pk)) dict.entries.set(pk, { key: k, value: def });
      return dict.entries.get(pk)!.value;
    });
    case 'clear': return b(() => { dict.entries.clear(); return null; });
    case 'copy': return b(() => ({ kind: 'dict', entries: new Map(dict.entries) }));
    default:
      throw new PyError('AttributeError', `'dict' object has no attribute '${attr}'`, line);
  }
}

function setMethod(set: PySet, attr: string, line: number): PyBuiltin {
  const b = (fn: PyBuiltin['fn']): PyBuiltin => ({ kind: 'builtin', name: `set.${attr}`, fn });
  switch (attr) {
    case 'add': return b(([x], _kw, _ctx, ln) => { set.entries.set(pyKey(x, ln), x); return null; });
    case 'discard': return b(([x], _kw, _ctx, ln) => { set.entries.delete(pyKey(x, ln)); return null; });
    case 'remove': return b(([x], _kw, _ctx, ln) => {
      const k = pyKey(x, ln);
      if (!set.entries.has(k)) throw new PyError('KeyError', pyRepr(x), ln);
      set.entries.delete(k);
      return null;
    });
    case 'clear': return b(() => { set.entries.clear(); return null; });
    case 'union': return b(([other], _kw, _ctx, ln) => {
      const m = new Map(set.entries);
      for (const x of toIterable(other, ln)) m.set(pyKey(x, ln), x);
      return { kind: 'set', entries: m };
    });
    case 'intersection': return b(([other], _kw, _ctx, ln) => {
      const otherKeys = new Set(toIterable(other, ln).map((x) => pyKey(x, ln)));
      const m = new Map<string, PyVal>();
      set.entries.forEach((v, k) => { if (otherKeys.has(k)) m.set(k, v); });
      return { kind: 'set', entries: m };
    });
    case 'difference': return b(([other], _kw, _ctx, ln) => {
      const otherKeys = new Set(toIterable(other, ln).map((x) => pyKey(x, ln)));
      const m = new Map<string, PyVal>();
      set.entries.forEach((v, k) => { if (!otherKeys.has(k)) m.set(k, v); });
      return { kind: 'set', entries: m };
    });
    default:
      throw new PyError('AttributeError', `'set' object has no attribute '${attr}'`, line);
  }
}

function compareValues(a: PyVal, b: PyVal, line: number): number {
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if ((a.kind === 'list' && b.kind === 'list') || (a.kind === 'tuple' && b.kind === 'tuple')) {
      const n = Math.min(a.items.length, b.items.length);
      for (let i = 0; i < n; i++) {
        const c = compareValues(a.items[i], b.items[i], line);
        if (c !== 0) return c;
      }
      return a.items.length - b.items.length;
    }
  }
  throw new PyError('TypeError', 'unsupported operand types for comparison', line);
}

function broadcastVectorOp(op: string, a: PyVal, b: PyVal, line: number): PyVal {
  const isSeqA = a && typeof a === 'object' && (a.kind === 'ndarray' || a.kind === 'series');
  const isSeqB = b && typeof b === 'object' && (b.kind === 'ndarray' || b.kind === 'series');

  if (op === '@' && isSeqA && isSeqB) return npDot(a, b, line);

  if (isSeqA && isSeqB) {
    const arrA = a.kind === 'ndarray' ? a.data : a.values;
    const arrB = b.kind === 'ndarray' ? b.data : b.values;
    const n = Math.min(arrA.length, arrB.length);
    const out = Array.from({ length: n }, (_, i) => evalBinOp(op, arrA[i], arrB[i], line));
    if (a.kind === 'series') return { kind: 'series', name: a.name, index: [...a.index.slice(0, n)], values: out };
    return { kind: 'ndarray', data: out, shape: [...(a as PyArray).shape] };
  }
  if (isSeqA) {
    const arrA = a.kind === 'ndarray' ? a.data : a.values;
    const out = arrA.map((x) => evalBinOp(op, x, b, line));
    if (a.kind === 'series') return { kind: 'series', name: a.name, index: [...a.index], values: out };
    return { kind: 'ndarray', data: out, shape: [...(a as PyArray).shape] };
  }
  if (isSeqB) {
    const arrB = b.kind === 'ndarray' ? b.data : b.values;
    const out = arrB.map((x) => evalBinOp(op, a, x, line));
    if (b.kind === 'series') return { kind: 'series', name: b.name, index: [...b.index], values: out };
    return { kind: 'ndarray', data: out, shape: [...(b as PyArray).shape] };
  }
  return null;
}

function evalBinOp(op: string, a: PyVal, b: PyVal, line: number): PyVal {
  if (
    (a && typeof a === 'object' && (a.kind === 'ndarray' || a.kind === 'series')) ||
    (b && typeof b === 'object' && (b.kind === 'ndarray' || b.kind === 'series'))
  ) {
    return broadcastVectorOp(op, a, b, line);
  }

  if (op === '+') {
    if (typeof a === 'number' && typeof b === 'number') return a + b;
    if (typeof a === 'string' && typeof b === 'string') return a + b;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      if (a.kind === 'list' && b.kind === 'list') return { kind: 'list', items: [...a.items, ...b.items] };
      if (a.kind === 'tuple' && b.kind === 'tuple') return { kind: 'tuple', items: [...a.items, ...b.items] };
    }
  }
  if (op === '*') {
    if (typeof a === 'number' && typeof b === 'number') return a * b;
    if (typeof a === 'string' && typeof b === 'number') return a.repeat(Math.max(0, Math.trunc(b)));
    if (typeof a === 'number' && typeof b === 'string') return b.repeat(Math.max(0, Math.trunc(a)));
    if (a && typeof a === 'object' && a.kind === 'list' && typeof b === 'number') {
      const items: PyVal[] = [];
      for (let i = 0; i < Math.trunc(b); i++) items.push(...a.items);
      return { kind: 'list', items };
    }
  }
  if (typeof a === 'number' && typeof b === 'number') {
    if (op === '-') return a - b;
    if (op === '/') {
      if (b === 0) throw new PyError('ZeroDivisionError', 'division by zero', line);
      return a / b;
    }
    if (op === '//') {
      if (b === 0) throw new PyError('ZeroDivisionError', 'integer division or modulo by zero', line);
      return Math.floor(a / b);
    }
    if (op === '%') {
      if (b === 0) throw new PyError('ZeroDivisionError', 'integer division or modulo by zero', line);
      return ((a % b) + b) % b;
    }
    if (op === '**') return Math.pow(a, b);
    if (op === '&') return Math.trunc(a) & Math.trunc(b);
    if (op === '|') return Math.trunc(a) | Math.trunc(b);
    if (op === '^') return Math.trunc(a) ^ Math.trunc(b);
    if (op === '<<') return Math.trunc(a) << Math.trunc(b);
    if (op === '>>') return Math.trunc(a) >> Math.trunc(b);
  }
  if (op === '%' && typeof a === 'string') {
    const args = b && typeof b === 'object' && b.kind === 'tuple' ? b.items : [b];
    let idx = 0;
    return a.replace(/%(\.\d+)?[sdf]/g, (_m, prec) => {
      const v = args[idx++];
      if (_m.endsWith('f')) return Number(v).toFixed(prec ? Number(prec.slice(1)) : 6);
      if (_m.endsWith('d')) return String(Math.trunc(Number(v)));
      return pyStr(v);
    });
  }
  throw new PyError('TypeError', `unsupported operand type(s) for ${op}`, line);
}

function evalVectorCmp(op: string, a: PyVal, b: PyVal, line: number): PyVal {
  const isSeqA = a && typeof a === 'object' && (a.kind === 'ndarray' || a.kind === 'series');
  const arr = isSeqA ? (a.kind === 'ndarray' ? a.data : a.values) : [];
  const otherArr =
    b && typeof b === 'object' && (b.kind === 'ndarray' || b.kind === 'series')
      ? b.kind === 'ndarray' ? b.data : b.values
      : null;

  const res = arr.map((x, i) => {
    const y = otherArr ? otherArr[i] : b;
    if (op === '==') return pyEqual(x, y);
    if (op === '!=') return !pyEqual(x, y);
    if (op === '<') return compareValues(x, y, line) < 0;
    if (op === '<=') return compareValues(x, y, line) <= 0;
    if (op === '>') return compareValues(x, y, line) > 0;
    if (op === '>=') return compareValues(x, y, line) >= 0;
    return false;
  });

  if (a && typeof a === 'object' && a.kind === 'series') {
    return { kind: 'series', name: a.name, index: [...a.index], values: res };
  }
  return { kind: 'ndarray', data: res, shape: [...((a as PyArray)?.shape || [res.length])] };
}

function evalExpr(expr: Expr, env: Env, ctx: ExecCtx): PyVal {
  ctx.tick(expr.line);
  switch (expr.k) {
    case 'lit': return expr.v;
    case 'fstr': return evalFString(expr.raw, env, ctx, expr.line);
    case 'var': return env.get(expr.name, expr.line);
    case 'list': return { kind: 'list', items: expr.items.map((x) => evalExpr(x, env, ctx)) };
    case 'tuple': return { kind: 'tuple', items: expr.items.map((x) => evalExpr(x, env, ctx)) };
    case 'set': {
      const entries = new Map<string, PyVal>();
      for (const it of expr.items) {
        const v = evalExpr(it, env, ctx);
        entries.set(pyKey(v, expr.line), v);
      }
      return { kind: 'set', entries };
    }
    case 'dict': {
      const entries = new Map<string, { key: PyVal; value: PyVal }>();
      for (const [ke, ve] of expr.pairs) {
        const key = evalExpr(ke, env, ctx);
        const value = evalExpr(ve, env, ctx);
        entries.set(pyKey(key, expr.line), { key, value });
      }
      return { kind: 'dict', entries };
    }
    case 'comp': {
      const iterVals = toIterable(evalExpr(expr.iter, env, ctx), expr.line);
      const scope = new Env(env);
      if (expr.kind === 'list') {
        const items: PyVal[] = [];
        for (const item of iterVals) {
          assignTarget(expr.target, item, scope, ctx);
          if (!expr.cond || isTruthy(evalExpr(expr.cond, scope, ctx))) {
            items.push(evalExpr(expr.elt, scope, ctx));
          }
        }
        return { kind: 'list', items };
      } else {
        const entries = new Map<string, PyVal>();
        for (const item of iterVals) {
          assignTarget(expr.target, item, scope, ctx);
          if (!expr.cond || isTruthy(evalExpr(expr.cond, scope, ctx))) {
            const val = evalExpr(expr.elt, scope, ctx);
            entries.set(pyKey(val, expr.line), val);
          }
        }
        return { kind: 'set', entries };
      }
    }
    case 'dictcomp': {
      const iterVals = toIterable(evalExpr(expr.iter, env, ctx), expr.line);
      const scope = new Env(env);
      const entries = new Map<string, { key: PyVal; value: PyVal }>();
      for (const item of iterVals) {
        assignTarget(expr.target, item, scope, ctx);
        if (!expr.cond || isTruthy(evalExpr(expr.cond, scope, ctx))) {
          const key = evalExpr(expr.key, scope, ctx);
          const value = evalExpr(expr.val, scope, ctx);
          entries.set(pyKey(key, expr.line), { key, value });
        }
      }
      return { kind: 'dict', entries };
    }
    case 'unary': {
      const v = evalExpr(expr.expr, env, ctx);
      if (v && typeof v === 'object' && v.kind === 'ndarray' && expr.op === '-') {
        return { kind: 'ndarray', data: v.data.map((x) => -Number(x)), shape: [...v.shape] };
      }
      if (expr.op === 'not') return !isTruthy(v);
      if (expr.op === '-') return -Number(v);
      if (expr.op === '+') return +Number(v);
      if (expr.op === '~') return ~Math.trunc(Number(v));
      return v;
    }
    case 'bin': {
      if (expr.op === 'and') {
        const l = evalExpr(expr.left, env, ctx);
        return isTruthy(l) ? evalExpr(expr.right, env, ctx) : l;
      }
      if (expr.op === 'or') {
        const l = evalExpr(expr.left, env, ctx);
        return isTruthy(l) ? l : evalExpr(expr.right, env, ctx);
      }
      const l = evalExpr(expr.left, env, ctx);
      const r = evalExpr(expr.right, env, ctx);
      return evalBinOp(expr.op, l, r, expr.line);
    }
    case 'cmp': {
      const leftVal = evalExpr(expr.left, env, ctx);
      if (
        expr.ops.length === 1 &&
        leftVal &&
        typeof leftVal === 'object' &&
        (leftVal.kind === 'ndarray' || leftVal.kind === 'series') &&
        ['==', '!=', '<', '<=', '>', '>='].includes(expr.ops[0].op)
      ) {
        return evalVectorCmp(expr.ops[0].op, leftVal, evalExpr(expr.ops[0].right, env, ctx), expr.line);
      }
      let cur = leftVal;
      for (const step of expr.ops) {
        const next = evalExpr(step.right, env, ctx);
        let ok = false;
        if (step.op === '==') ok = pyEqual(cur, next);
        else if (step.op === '!=') ok = !pyEqual(cur, next);
        else if (step.op === '<') ok = compareValues(cur, next, expr.line) < 0;
        else if (step.op === '<=') ok = compareValues(cur, next, expr.line) <= 0;
        else if (step.op === '>') ok = compareValues(cur, next, expr.line) > 0;
        else if (step.op === '>=') ok = compareValues(cur, next, expr.line) >= 0;
        else if (step.op === 'is') ok = cur === next;
        else if (step.op === 'is not') ok = cur !== next;
        else if (step.op === 'in' || step.op === 'not in') {
          let found = false;
          if (typeof next === 'string') found = next.includes(String(cur));
          else if (next && typeof next === 'object' && next.kind === 'dict') found = next.entries.has(pyKey(cur, expr.line));
          else if (next && typeof next === 'object' && next.kind === 'set') found = next.entries.has(pyKey(cur, expr.line));
          else if (next && typeof next === 'object' && next.kind === 'dataframe') found = next.columns.includes(String(cur));
          else found = toIterable(next, expr.line).some((x) => pyEqual(x, cur));
          ok = step.op === 'in' ? found : !found;
        }
        if (!ok) return false;
        cur = next;
      }
      return true;
    }
    case 'ifexpr':
      return isTruthy(evalExpr(expr.test, env, ctx))
        ? evalExpr(expr.body, env, ctx)
        : evalExpr(expr.orelse, env, ctx);
    case 'lambda':
      return {
        kind: 'func',
        name: '<lambda>',
        params: expr.params,
        body: [{ k: 'return', value: expr.body, line: expr.line }],
        closure: env,
      };
    case 'call': {
      const fn = evalExpr(expr.fn, env, ctx);
      const args: PyVal[] = [];
      const kwargs: Record<string, PyVal> = {};
      for (const a of expr.args) {
        const val = evalExpr(a.expr, env, ctx);
        if (a.star === '*') args.push(...toIterable(val, expr.line));
        else if (a.star === '**') {
          if (val && typeof val === 'object' && val.kind === 'dict') {
            val.entries.forEach((ent) => { kwargs[String(ent.key)] = ent.value; });
          }
        } else if (a.name) kwargs[a.name] = val;
        else args.push(val);
      }
      return callCallable(fn, args, kwargs, ctx, expr.line);
    }
    case 'attr':
      return getAttr(evalExpr(expr.obj, env, ctx), expr.attr, expr.line);
    case 'idx': {
      const obj = evalExpr(expr.obj, env, ctx);
      const key = evalExpr(expr.index, env, ctx);
      if (typeof obj === 'string') {
        const n = obj.length;
        const i = Number(key) < 0 ? n + Number(key) : Number(key);
        if (i < 0 || i >= n || !Number.isInteger(i)) throw new PyError('IndexError', 'string index out of range', expr.line);
        return obj[i];
      }
      if (obj && typeof obj === 'object') {
        if (obj.kind === 'ndarray') {
          // 2D indexing arr[r, c]
          if (key && typeof key === 'object' && key.kind === 'tuple' && key.items.length === 2 && obj.shape.length === 2) {
            const r = Number(key.items[0]) < 0 ? obj.shape[0] + Number(key.items[0]) : Number(key.items[0]);
            const c = Number(key.items[1]) < 0 ? obj.shape[1] + Number(key.items[1]) : Number(key.items[1]);
            if (r < 0 || r >= obj.shape[0] || c < 0 || c >= obj.shape[1]) throw new PyError('IndexError', 'index out of bounds', expr.line);
            return obj.data[r * obj.shape[1] + c];
          }
          // Boolean mask indexing arr[mask]
          if (key && typeof key === 'object' && (key.kind === 'ndarray' || key.kind === 'series' || key.kind === 'list')) {
            const mask = key.kind === 'ndarray' ? key.data : key.kind === 'series' ? key.values : key.items;
            const filtered = obj.data.filter((_, idx) => Boolean(mask[idx]));
            return { kind: 'ndarray', data: filtered, shape: [filtered.length] };
          }
          if (obj.shape.length === 2) {
            const r = Number(key) < 0 ? obj.shape[0] + Number(key) : Number(key);
            if (r < 0 || r >= obj.shape[0]) throw new PyError('IndexError', 'row index out of bounds', expr.line);
            const c = obj.shape[1];
            return { kind: 'ndarray', data: obj.data.slice(r * c, (r + 1) * c), shape: [c] };
          }
          const i = Number(key) < 0 ? obj.data.length + Number(key) : Number(key);
          if (i < 0 || i >= obj.data.length) throw new PyError('IndexError', 'index out of bounds', expr.line);
          return obj.data[i];
        }
        if (obj.kind === 'dataframe') {
          if (typeof key === 'string') {
            if (!obj.data[key]) throw new PyError('KeyError', key, expr.line);
            return {
              kind: 'series',
              name: key,
              index: Array.from({ length: obj.data[key].length }, (_, i) => i),
              values: [...obj.data[key]],
            };
          }
          if (key && typeof key === 'object' && (key.kind === 'list' || key.kind === 'ndarray' || key.kind === 'series')) {
            const arr = key.kind === 'list' ? key.items : key.kind === 'ndarray' ? key.data : key.values;
            if (arr.every((x) => typeof x === 'boolean')) {
              const nRows = obj.data[obj.columns[0]]?.length ?? 0;
              const newData: Record<string, PyVal[]> = {};
              for (const c of obj.columns) newData[c] = [];
              for (let r = 0; r < nRows; r++) {
                if (arr[r]) for (const c of obj.columns) newData[c].push(obj.data[c][r]);
              }
              return { kind: 'dataframe', columns: [...obj.columns], data: newData };
            }
            const cols = arr.map(String);
            const newData: Record<string, PyVal[]> = {};
            for (const c of cols) {
              if (!obj.data[c]) throw new PyError('KeyError', c, expr.line);
              newData[c] = [...obj.data[c]];
            }
            return { kind: 'dataframe', columns: cols, data: newData };
          }
          throw new PyError('KeyError', pyRepr(key), expr.line);
        }
        if (obj.kind === 'series') {
          const i = Number(key) < 0 ? obj.values.length + Number(key) : Number(key);
          if (i < 0 || i >= obj.values.length) throw new PyError('IndexError', 'Series index out of range', expr.line);
          return obj.values[i];
        }
        if (obj.kind === 'list' || obj.kind === 'tuple') {
          const n = obj.items.length;
          const i = Number(key) < 0 ? n + Number(key) : Number(key);
          if (i < 0 || i >= n || !Number.isInteger(i)) throw new PyError('IndexError', 'sequence index out of range', expr.line);
          return obj.items[i];
        }
        if (obj.kind === 'dict') {
          const ent = obj.entries.get(pyKey(key, expr.line));
          if (!ent) throw new PyError('KeyError', pyRepr(key), expr.line);
          return ent.value;
        }
      }
      throw new PyError('TypeError', 'object is not subscriptable', expr.line);
    }
    case 'slice': {
      const obj = evalExpr(expr.obj, env, ctx);
      const stepVal = expr.step ? Math.trunc(Number(evalExpr(expr.step, env, ctx))) : 1;
      if (stepVal === 0) throw new PyError('ValueError', 'slice step cannot be zero', expr.line);
      const seq =
        typeof obj === 'string'
          ? Array.from(obj)
          : obj && typeof obj === 'object' && (obj.kind === 'list' || obj.kind === 'tuple')
            ? obj.items
            : obj && typeof obj === 'object' && obj.kind === 'ndarray'
              ? obj.data
              : null;
      if (!seq) throw new PyError('TypeError', 'object is not sliceable', expr.line);
      const len = seq.length;
      const clamp = (v: number) => (v < 0 ? Math.max(stepVal > 0 ? 0 : -1, len + v) : Math.min(len - (stepVal > 0 ? 0 : 1), v));
      const start = expr.start ? clamp(Math.trunc(Number(evalExpr(expr.start, env, ctx)))) : (stepVal > 0 ? 0 : len - 1);
      const stop = expr.stop ? clamp(Math.trunc(Number(evalExpr(expr.stop, env, ctx)))) : (stepVal > 0 ? len : -1);
      const out: PyVal[] = [];
      if (stepVal > 0) for (let i = start; i < stop; i += stepVal) out.push(seq[i]);
      else for (let i = start; i > stop; i += stepVal) out.push(seq[i]);
      if (typeof obj === 'string') return out.join('');
      if (obj && typeof obj === 'object' && obj.kind === 'ndarray') return { kind: 'ndarray', data: out, shape: [out.length] };
      return obj && typeof obj === 'object' && obj.kind === 'tuple' ? { kind: 'tuple', items: out } : { kind: 'list', items: out };
    }
  }
}

function assignTarget(target: Target, value: PyVal, env: Env, ctx: ExecCtx) {
  if (target.k === 'var') {
    env.set(target.name, value);
    return;
  }
  if (target.k === 'attr') {
    const obj = evalExpr(target.obj, env, ctx);
    if (obj && typeof obj === 'object' && (obj.kind === 'instance' || obj.kind === 'class')) {
      obj.attrs.set(target.attr, value);
      return;
    }
    throw new PyError('AttributeError', 'cannot set attribute', target.line);
  }
  if (target.k === 'idx') {
    const obj = evalExpr(target.obj, env, ctx);
    const key = evalExpr(target.index, env, ctx);
    if (obj && typeof obj === 'object') {
      if (obj.kind === 'list') {
        const i = Number(key) < 0 ? obj.items.length + Number(key) : Number(key);
        if (i < 0 || i >= obj.items.length) throw new PyError('IndexError', 'list assignment index out of range', target.line);
        obj.items[i] = value;
        return;
      }
      if (obj.kind === 'ndarray') {
        const i = Number(key) < 0 ? obj.data.length + Number(key) : Number(key);
        if (i < 0 || i >= obj.data.length) throw new PyError('IndexError', 'array index out of range', target.line);
        obj.data[i] = value;
        return;
      }
      if (obj.kind === 'dataframe' && typeof key === 'string') {
        const arr = toIterable(value, target.line);
        if (!obj.columns.includes(key)) obj.columns.push(key);
        obj.data[key] = [...arr];
        return;
      }
      if (obj.kind === 'dict') {
        obj.entries.set(pyKey(key, target.line), { key, value });
        return;
      }
    }
    throw new PyError('TypeError', 'object does not support item assignment', target.line);
  }
  if (target.k === 'tuple') {
    const items = toIterable(value, target.line);
    if (items.length !== target.items.length) {
      throw new PyError('ValueError', `expected ${target.items.length} values to unpack, got ${items.length}`, target.line);
    }
    target.items.forEach((sub, i) => assignTarget(sub, items[i], env, ctx));
  }
}

function execBlock(stmts: Stmt[], env: Env, ctx: ExecCtx) {
  for (const s of stmts) execStmt(s, env, ctx);
}

function execStmt(stmt: Stmt, env: Env, ctx: ExecCtx) {
  ctx.tick(stmt.line);
  switch (stmt.k) {
    case 'pass': return;
    case 'break': throw new BreakSignal();
    case 'continue': throw new ContinueSignal();
    case 'return': throw new ReturnSignal(stmt.value ? evalExpr(stmt.value, env, ctx) : null);
    case 'expr': evalExpr(stmt.expr, env, ctx); return;
    case 'global': stmt.names.forEach((n) => env.globals.add(n)); return;
    case 'nonlocal': stmt.names.forEach((n) => env.nonlocals.add(n)); return;
    case 'assign': {
      const val = evalExpr(stmt.value, env, ctx);
      stmt.targets.forEach((t) => assignTarget(t, val, env, ctx));
      return;
    }
    case 'augassign': {
      const readTarget: Expr =
        stmt.target.k === 'var'
          ? { k: 'var', name: stmt.target.name, line: stmt.line }
          : stmt.target.k === 'attr'
            ? { k: 'attr', obj: stmt.target.obj, attr: stmt.target.attr, line: stmt.line }
            : stmt.target.k === 'idx'
              ? { k: 'idx', obj: stmt.target.obj, index: stmt.target.index, line: stmt.line }
              : { k: 'lit', v: null, line: stmt.line };
      const cur = evalExpr(readTarget, env, ctx);
      const rhs = evalExpr(stmt.value, env, ctx);
      assignTarget(stmt.target, evalBinOp(stmt.op, cur, rhs, stmt.line), env, ctx);
      return;
    }
    case 'del': {
      if (stmt.target.k === 'var') env.vars.delete(stmt.target.name);
      else if (stmt.target.k === 'idx') {
        const obj = evalExpr(stmt.target.obj, env, ctx);
        const key = evalExpr(stmt.target.index, env, ctx);
        if (obj && typeof obj === 'object' && obj.kind === 'list') {
          const i = Number(key) < 0 ? obj.items.length + Number(key) : Number(key);
          obj.items.splice(i, 1);
        } else if (obj && typeof obj === 'object' && obj.kind === 'dict') {
          obj.entries.delete(pyKey(key, stmt.line));
        }
      }
      return;
    }
    case 'assert': {
      if (!isTruthy(evalExpr(stmt.test, env, ctx))) {
        const msg = stmt.msg ? pyStr(evalExpr(stmt.msg, env, ctx), ctx, stmt.line) : 'Assertion failed';
        throw new PyError('AssertionError', msg, stmt.line);
      }
      return;
    }
    case 'raise': {
      if (!stmt.expr) throw new PyError('RuntimeError', 'No active exception to reraise', stmt.line);
      const val = evalExpr(stmt.expr, env, ctx);
      throw new PyError('Exception', pyStr(val, ctx, stmt.line), stmt.line);
    }
    case 'if': {
      for (const b of stmt.branches) {
        if (isTruthy(evalExpr(b.test, env, ctx))) {
          execBlock(b.body, env, ctx);
          return;
        }
      }
      execBlock(stmt.orelse, env, ctx);
      return;
    }
    case 'while': {
      let broke = false;
      while (isTruthy(evalExpr(stmt.test, env, ctx))) {
        ctx.tick(stmt.line);
        try { execBlock(stmt.body, env, ctx); } catch (sig) {
          if (sig instanceof ContinueSignal) continue;
          if (sig instanceof BreakSignal) { broke = true; break; }
          throw sig;
        }
      }
      if (!broke) execBlock(stmt.orelse, env, ctx);
      return;
    }
    case 'for': {
      const items = toIterable(evalExpr(stmt.iter, env, ctx), stmt.line);
      let broke = false;
      for (const item of items) {
        ctx.tick(stmt.line);
        assignTarget(stmt.target, item, env, ctx);
        try { execBlock(stmt.body, env, ctx); } catch (sig) {
          if (sig instanceof ContinueSignal) continue;
          if (sig instanceof BreakSignal) { broke = true; break; }
          throw sig;
        }
      }
      if (!broke) execBlock(stmt.orelse, env, ctx);
      return;
    }
    case 'def': {
      env.set(stmt.name, { kind: 'func', name: stmt.name, params: stmt.params, body: stmt.body, closure: env });
      return;
    }
    case 'class': {
      let base: PyClass | null = null;
      if (stmt.base) {
        const bVal = evalExpr(stmt.base, env, ctx);
        if (!bVal || typeof bVal !== 'object' || bVal.kind !== 'class') throw new PyError('TypeError', 'base must be a class', stmt.line);
        base = bVal;
      }
      const clsEnv = new Env(env);
      execBlock(stmt.body, clsEnv, ctx);
      const methods = new Map<string, PyFunc>();
      const attrs = new Map<string, PyVal>();
      clsEnv.vars.forEach((v, k) => {
        if (v && typeof v === 'object' && v.kind === 'func') methods.set(k, v);
        else attrs.set(k, v);
      });
      env.set(stmt.name, { kind: 'class', name: stmt.name, base, methods, attrs });
      return;
    }
    case 'try': {
      try { execBlock(stmt.body, env, ctx); } catch (err) {
        if (err instanceof ReturnSignal || err instanceof BreakSignal || err instanceof ContinueSignal) throw err;
        if (stmt.handlers.length === 0) throw err;
        const h = stmt.handlers[0];
        if (h.name) env.set(h.name, err instanceof Error ? err.message : String(err));
        execBlock(h.body, env, ctx);
      } finally {
        if (stmt.finallyBody.length > 0) execBlock(stmt.finallyBody, env, ctx);
      }
      return;
    }
    case 'import': {
      for (const m of stmt.mods) {
        const fullName = m.parts.join('.');
        const mod = loadStdModule(fullName, stmt.line);
        if (m.alias) {
          env.set(m.alias, mod);
        } else if (m.parts.length === 1) {
          env.set(m.parts[0], mod);
        } else {
          // import matplotlib.pyplot without alias binds matplotlib.pyplot
          const root = loadStdModule(m.parts[0], stmt.line);
          env.set(m.parts[0], root);
        }
      }
      return;
    }
    case 'fromimport': {
      const fullName = stmt.parts.join('.');
      const mod = loadStdModule(fullName, stmt.line);
      for (const n of stmt.names) {
        if (n.name === '*') {
          mod.attrs.forEach((v, k) => env.set(k, v));
        } else {
          if (!mod.attrs.has(n.name)) {
            throw new PyError('ImportError', `cannot import name '${n.name}' from '${fullName}'`, stmt.line);
          }
          env.set(n.alias, mod.attrs.get(n.name)!);
        }
      }
      return;
    }
  }
}

// ---------- Offline Data Science & ML Helpers ----------

function makeBuiltin(name: string, fn: PyBuiltin['fn']): PyBuiltin {
  return { kind: 'builtin', name, fn };
}

function npDot(a: PyVal, b: PyVal, line: number): PyVal {
  const arrA = a && typeof a === 'object' && a.kind === 'ndarray' ? a : makeArray(toIterable(a, line));
  const arrB = b && typeof b === 'object' && b.kind === 'ndarray' ? b : makeArray(toIterable(b, line));

  if (arrA.shape.length === 1 && arrB.shape.length === 1) {
    const n = Math.min(arrA.data.length, arrB.data.length);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(arrA.data[i]) * Number(arrB.data[i]);
    return sum;
  }
  if (arrA.shape.length === 2 && arrB.shape.length === 1) {
    const [r, c] = arrA.shape;
    const out: number[] = [];
    for (let i = 0; i < r; i++) {
      let sum = 0;
      for (let j = 0; j < c; j++) sum += Number(arrA.data[i * c + j]) * Number(arrB.data[j]);
      out.push(sum);
    }
    return { kind: 'ndarray', data: out, shape: [r] };
  }
  if (arrA.shape.length === 2 && arrB.shape.length === 2) {
    const [r1, c1] = arrA.shape;
    const [r2, c2] = arrB.shape;
    if (c1 !== r2) throw new PyError('ValueError', `matmul shape mismatch (${r1}x${c1} vs ${r2}x${c2})`, line);
    const out: number[] = [];
    for (let i = 0; i < r1; i++) {
      for (let j = 0; j < c2; j++) {
        let sum = 0;
        for (let k = 0; k < c1; k++) sum += Number(arrA.data[i * c1 + k]) * Number(arrB.data[k * c2 + j]);
        out.push(sum);
      }
    }
    return { kind: 'ndarray', data: out, shape: [r1, c2] };
  }
  throw new PyError('ValueError', 'unsupported dot dimensions', line);
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
    }
    [M[i], M[pivot]] = [M[pivot], M[i]];
    const diag = Math.abs(M[i][i]) < 1e-10 ? 1e-10 : M[i][i];
    for (let j = i; j <= n; j++) M[i][j] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = M[r][i];
      for (let j = i; j <= n; j++) M[r][j] -= factor * M[i][j];
    }
  }
  return M.map((row) => row[n]);
}

function createSklearnModule(sub?: string): PyModule {
  const buildLinearModel = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    attrs.set('LinearRegression', makeBuiltin('LinearRegression', () => {
      let coef: number[] = [];
      let intercept = 0;
      const inst: PyInstance = {
        kind: 'instance',
        cls: { kind: 'class', name: 'LinearRegression', base: null, methods: new Map(), attrs: new Map() },
        attrs: new Map(),
      };
      const predictFn = (Xval: PyVal, ln: number): PyArray => {
        const X = toMatrix(Xval, ln);
        const preds = X.map((row) => row.reduce((acc, v, j) => acc + v * (coef[j] ?? 0), intercept));
        return { kind: 'ndarray', data: preds, shape: [preds.length] };
      };
      inst.attrs.set('fit', makeBuiltin('LinearRegression.fit', ([Xval, yval], _kw, _ctx, ln) => {
        const X = toMatrix(Xval, ln);
        const y = toNumberArray(yval, ln);
        const m = X.length;
        const p = X[0]?.length ?? 1;
        // Normal equation on augmented design matrix [1, x1, ..., xp] with tiny ridge for stability
        const cols = p + 1;
        const XTX: number[][] = Array.from({ length: cols }, () => Array(cols).fill(0));
        const XTy: number[] = Array(cols).fill(0);
        for (let i = 0; i < m; i++) {
          const row = [1, ...X[i]];
          for (let j = 0; j < cols; j++) {
            XTy[j] += row[j] * y[i];
            for (let k = 0; k < cols; k++) XTX[j][k] += row[j] * row[k];
          }
        }
        for (let j = 1; j < cols; j++) XTX[j][j] += 1e-8;
        const w = solveLinearSystem(XTX, XTy);
        intercept = w[0];
        coef = w.slice(1);
        inst.attrs.set('intercept_', intercept);
        inst.attrs.set('coef_', { kind: 'ndarray', data: [...coef], shape: [coef.length] });
        return inst;
      }));
      inst.attrs.set('predict', makeBuiltin('LinearRegression.predict', ([Xval], _kw, _ctx, ln) => predictFn(Xval, ln)));
      inst.attrs.set('score', makeBuiltin('LinearRegression.score', ([Xval, yval], _kw, _ctx, ln) => {
        const y = toNumberArray(yval, ln);
        const pred = predictFn(Xval, ln).data.map(Number);
        const meanY = y.reduce((a, b) => a + b, 0) / Math.max(1, y.length);
        const ssRes = y.reduce((a, yi, i) => a + (yi - pred[i]) ** 2, 0);
        const ssTot = y.reduce((a, yi) => a + (yi - meanY) ** 2, 0);
        return ssTot === 0 ? 1 : 1 - ssRes / ssTot;
      }));
      return inst;
    }));

    attrs.set('LogisticRegression', makeBuiltin('LogisticRegression', (_args, kw) => {
      const lr = Number(kw.lr ?? 0.15);
      const epochs = Math.trunc(Number(kw.max_iter ?? 600));
      let weights: number[] = [];
      let bias = 0;
      const inst: PyInstance = {
        kind: 'instance',
        cls: { kind: 'class', name: 'LogisticRegression', base: null, methods: new Map(), attrs: new Map() },
        attrs: new Map(),
      };
      const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
      const probs = (Xval: PyVal, ln: number): number[] => {
        const X = toMatrix(Xval, ln);
        return X.map((row) => sigmoid(row.reduce((a, v, j) => a + v * (weights[j] ?? 0), bias)));
      };
      inst.attrs.set('fit', makeBuiltin('LogisticRegression.fit', ([Xval, yval], _kw, _ctx, ln) => {
        const X = toMatrix(Xval, ln);
        const y = toNumberArray(yval, ln);
        const m = X.length;
        const p = X[0]?.length ?? 1;
        weights = Array(p).fill(0);
        bias = 0;
        for (let ep = 0; ep < epochs; ep++) {
          const dw = Array(p).fill(0);
          let db = 0;
          for (let i = 0; i < m; i++) {
            const z = X[i].reduce((a, v, j) => a + v * weights[j], bias);
            const err = sigmoid(z) - y[i];
            db += err;
            for (let j = 0; j < p; j++) dw[j] += err * X[i][j];
          }
          bias -= (lr * db) / m;
          for (let j = 0; j < p; j++) weights[j] -= (lr * dw[j]) / m;
        }
        inst.attrs.set('intercept_', bias);
        inst.attrs.set('coef_', { kind: 'ndarray', data: [...weights], shape: [weights.length] });
        return inst;
      }));
      inst.attrs.set('predict', makeBuiltin('LogisticRegression.predict', ([Xval], _kw, _ctx, ln) => {
        const ps = probs(Xval, ln).map((p) => (p >= 0.5 ? 1 : 0));
        return { kind: 'ndarray', data: ps, shape: [ps.length] };
      }));
      inst.attrs.set('predict_proba', makeBuiltin('LogisticRegression.predict_proba', ([Xval], _kw, _ctx, ln) => {
        const ps = probs(Xval, ln);
        const flat: number[] = [];
        ps.forEach((p) => { flat.push(1 - p, p); });
        return { kind: 'ndarray', data: flat, shape: [ps.length, 2] };
      }));
      inst.attrs.set('score', makeBuiltin('LogisticRegression.score', ([Xval, yval], _kw, _ctx, ln) => {
        const y = toNumberArray(yval, ln);
        const pred = probs(Xval, ln).map((p) => (p >= 0.5 ? 1 : 0));
        const ok = y.filter((yi, i) => yi === pred[i]).length;
        return ok / Math.max(1, y.length);
      }));
      return inst;
    }));
    return { kind: 'module', name: 'sklearn.linear_model', attrs };
  };

  const buildNeighbors = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    const makeKNN = (isRegressor: boolean) =>
      makeBuiltin(isRegressor ? 'KNeighborsRegressor' : 'KNeighborsClassifier', (args, kw) => {
        const k = Math.max(1, Math.trunc(Number(kw.n_neighbors ?? args[0] ?? 3)));
        let trainX: number[][] = [];
        let trainY: PyVal[] = [];
        const inst: PyInstance = {
          kind: 'instance',
          cls: { kind: 'class', name: isRegressor ? 'KNeighborsRegressor' : 'KNeighborsClassifier', base: null, methods: new Map(), attrs: new Map() },
          attrs: new Map(),
        };
        const predictArr = (Xval: PyVal, ln: number): PyVal[] => {
          const X = toMatrix(Xval, ln);
          return X.map((row) => {
            const dists = trainX
              .map((tx, idx) => ({
                d: Math.hypot(...row.map((v, j) => v - (tx[j] ?? 0))),
                y: trainY[idx],
              }))
              .sort((a, b) => a.d - b.d)
              .slice(0, k);
            if (isRegressor) {
              return dists.reduce((a, item) => a + Number(item.y), 0) / dists.length;
            }
            const votes = new Map<string, { val: PyVal; count: number }>();
            for (const item of dists) {
              const key = String(item.y);
              const cur = votes.get(key);
              if (cur) cur.count++;
              else votes.set(key, { val: item.y, count: 1 });
            }
            let best: PyVal = dists[0]?.y ?? 0;
            let bestCount = -1;
            votes.forEach((v) => { if (v.count > bestCount) { bestCount = v.count; best = v.val; } });
            return best;
          });
        };
        inst.attrs.set('fit', makeBuiltin('KNN.fit', ([Xval, yval], _kw, _ctx, ln) => {
          trainX = toMatrix(Xval, ln);
          trainY = toIterable(yval, ln);
          return inst;
        }));
        inst.attrs.set('predict', makeBuiltin('KNN.predict', ([Xval], _kw, _ctx, ln) => {
          const out = predictArr(Xval, ln);
          return { kind: 'ndarray', data: out, shape: [out.length] };
        }));
        inst.attrs.set('score', makeBuiltin('KNN.score', ([Xval, yval], _kw, _ctx, ln) => {
          const y = toIterable(yval, ln);
          const pred = predictArr(Xval, ln);
          if (isRegressor) {
            const yn = y.map(Number);
            const pn = pred.map(Number);
            const meanY = yn.reduce((a, b) => a + b, 0) / Math.max(1, yn.length);
            const ssRes = yn.reduce((a, yi, i) => a + (yi - pn[i]) ** 2, 0);
            const ssTot = yn.reduce((a, yi) => a + (yi - meanY) ** 2, 0);
            return ssTot === 0 ? 1 : 1 - ssRes / ssTot;
          }
          const ok = y.filter((yi, i) => pyEqual(yi, pred[i])).length;
          return ok / Math.max(1, y.length);
        }));
        return inst;
      });
    attrs.set('KNeighborsClassifier', makeKNN(false));
    attrs.set('KNeighborsRegressor', makeKNN(true));
    return { kind: 'module', name: 'sklearn.neighbors', attrs };
  };

  const buildTree = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    attrs.set('DecisionTreeClassifier', makeBuiltin('DecisionTreeClassifier', (_args, kw) => {
      const maxDepth = Math.max(1, Math.trunc(Number(kw.max_depth ?? 4)));
      interface TreeNode {
        pred?: PyVal;
        feat?: number;
        thresh?: number;
        left?: TreeNode;
        right?: TreeNode;
      }
      let root: TreeNode = { pred: 0 };

      const gini = (ys: PyVal[]) => {
        const n = ys.length;
        if (n === 0) return 0;
        const counts = new Map<string, number>();
        ys.forEach((y) => { const k = String(y); counts.set(k, (counts.get(k) || 0) + 1); });
        let imp = 1;
        counts.forEach((c) => { imp -= (c / n) ** 2; });
        return imp;
      };
      const majority = (ys: PyVal[]): PyVal => {
        const counts = new Map<string, { val: PyVal; c: number }>();
        ys.forEach((y) => {
          const k = String(y);
          const cur = counts.get(k);
          if (cur) cur.c++;
          else counts.set(k, { val: y, c: 1 });
        });
        let best: PyVal = ys[0] ?? 0;
        let bestC = -1;
        counts.forEach((v) => { if (v.c > bestC) { bestC = v.c; best = v.val; } });
        return best;
      };
      const build = (X: number[][], y: PyVal[], depth: number): TreeNode => {
        if (depth >= maxDepth || y.length <= 2 || gini(y) === 0) return { pred: majority(y) };
        const nFeat = X[0]?.length ?? 0;
        let bestGain = 0;
        let bestFeat = 0;
        let bestThresh = 0;
        const parentGini = gini(y);

        for (let f = 0; f < nFeat; f++) {
          const vals = Array.from(new Set(X.map((r) => r[f]))).sort((a, b) => a - b);
          for (let i = 0; i < vals.length - 1; i++) {
            const thresh = (vals[i] + vals[i + 1]) / 2;
            const leftY: PyVal[] = [];
            const rightY: PyVal[] = [];
            X.forEach((r, idx) => (r[f] <= thresh ? leftY : rightY).push(y[idx]));
            if (!leftY.length || !rightY.length) continue;
            const weighted = (leftY.length / y.length) * gini(leftY) + (rightY.length / y.length) * gini(rightY);
            const gain = parentGini - weighted;
            if (gain > bestGain) { bestGain = gain; bestFeat = f; bestThresh = thresh; }
          }
        }
        if (bestGain <= 1e-7) return { pred: majority(y) };
        const lX: number[][] = []; const lY: PyVal[] = [];
        const rX: number[][] = []; const rY: PyVal[] = [];
        X.forEach((r, idx) => {
          if (r[bestFeat] <= bestThresh) { lX.push(r); lY.push(y[idx]); }
          else { rX.push(r); rY.push(y[idx]); }
        });
        return { feat: bestFeat, thresh: bestThresh, left: build(lX, lY, depth + 1), right: build(rX, rY, depth + 1) };
      };
      const predOne = (row: number[], node: TreeNode): PyVal => {
        if (node.pred !== undefined) return node.pred;
        return row[node.feat!] <= node.thresh! ? predOne(row, node.left!) : predOne(row, node.right!);
      };

      const inst: PyInstance = {
        kind: 'instance',
        cls: { kind: 'class', name: 'DecisionTreeClassifier', base: null, methods: new Map(), attrs: new Map() },
        attrs: new Map(),
      };
      inst.attrs.set('fit', makeBuiltin('DecisionTree.fit', ([Xval, yval], _kw, _ctx, ln) => {
        root = build(toMatrix(Xval, ln), toIterable(yval, ln), 0);
        return inst;
      }));
      inst.attrs.set('predict', makeBuiltin('DecisionTree.predict', ([Xval], _kw, _ctx, ln) => {
        const out = toMatrix(Xval, ln).map((row) => predOne(row, root));
        return { kind: 'ndarray', data: out, shape: [out.length] };
      }));
      inst.attrs.set('score', makeBuiltin('DecisionTree.score', ([Xval, yval], _kw, _ctx, ln) => {
        const y = toIterable(yval, ln);
        const out = toMatrix(Xval, ln).map((row) => predOne(row, root));
        return y.filter((yi, i) => pyEqual(yi, out[i])).length / Math.max(1, y.length);
      }));
      return inst;
    }));
    return { kind: 'module', name: 'sklearn.tree', attrs };
  };

  const buildCluster = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    attrs.set('KMeans', makeBuiltin('KMeans', (args, kw) => {
      const k = Math.max(1, Math.trunc(Number(kw.n_clusters ?? args[0] ?? 3)));
      let centers: number[][] = [];
      const inst: PyInstance = {
        kind: 'instance',
        cls: { kind: 'class', name: 'KMeans', base: null, methods: new Map(), attrs: new Map() },
        attrs: new Map(),
      };
      const assign = (X: number[][]) =>
        X.map((row) => {
          let best = 0; let bestD = Infinity;
          centers.forEach((c, idx) => {
            const d = row.reduce((a, v, j) => a + (v - (c[j] ?? 0)) ** 2, 0);
            if (d < bestD) { bestD = d; best = idx; }
          });
          return { cluster: best, distSq: bestD };
        });
      inst.attrs.set('fit', makeBuiltin('KMeans.fit', ([Xval], _kw, _ctx, ln) => {
        const X = toMatrix(Xval, ln);
        const actualK = Math.min(k, Math.max(1, X.length));
        const dims = X[0]?.length ?? 1;
        // Deterministic spread initialization so kids see stable results
        const step = Math.max(1, Math.floor(X.length / actualK));
        centers = Array.from({ length: actualK }, (_, i) => [...X[(i * step) % X.length]]);
        let labels = Array(X.length).fill(0);
        for (let iter = 0; iter < 30; iter++) {
          const next = assign(X);
          labels = next.map((x) => x.cluster);
          const sums: number[][] = Array.from({ length: actualK }, () => Array(dims).fill(0));
          const counts = Array(actualK).fill(0);
          X.forEach((row, i) => {
            const c = labels[i];
            counts[c]++;
            row.forEach((v, j) => { sums[c][j] += v; });
          });
          for (let c = 0; c < actualK; c++) {
            if (counts[c] > 0) centers[c] = sums[c].map((s) => s / counts[c]);
          }
        }
        const finalAssign = assign(X);
        const inertia = finalAssign.reduce((a, x) => a + x.distSq, 0);
        inst.attrs.set('labels_', { kind: 'ndarray', data: labels, shape: [labels.length] });
        inst.attrs.set('inertia_', inertia);
        inst.attrs.set('cluster_centers_', { kind: 'ndarray', data: centers.flat(), shape: [actualK, dims] });
        return inst;
      }));
      inst.attrs.set('predict', makeBuiltin('KMeans.predict', ([Xval], _kw, _ctx, ln) => {
        const labels = assign(toMatrix(Xval, ln)).map((x) => x.cluster);
        return { kind: 'ndarray', data: labels, shape: [labels.length] };
      }));
      inst.attrs.set('fit_predict', makeBuiltin('KMeans.fit_predict', ([Xval], kw, ctx, ln) => {
        const fitFn = inst.attrs.get('fit') as PyBuiltin;
        fitFn.fn([Xval], kw, ctx, ln);
        return inst.attrs.get('labels_')!;
      }));
      return inst;
    }));
    return { kind: 'module', name: 'sklearn.cluster', attrs };
  };

  const buildModelSelection = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    attrs.set('train_test_split', makeBuiltin('train_test_split', (args, kw, _ctx, ln) => {
      const X = toIterable(args[0], ln);
      const y = args[1] !== undefined ? toIterable(args[1], ln) : null;
      const testSize = Number(kw.test_size ?? 0.25);
      const n = X.length;
      const testCount = Math.max(1, Math.min(n - 1, Math.round(testSize < 1 ? n * testSize : testSize)));
      const idxs = Array.from({ length: n }, (_, i) => i);
      // Deterministic Fisher-Yates shuffle when random_state is given
      let seed = kw.random_state !== undefined ? Number(kw.random_state) : Math.floor(Math.random() * 10000);
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
      }
      const testIdx = idxs.slice(0, testCount);
      const trainIdx = idxs.slice(testCount);
      const sliceArr = (src: PyVal[], list: number[]): PyVal => {
        const items = list.map((i) => src[i]);
        return { kind: 'list', items };
      };
      if (y) {
        return {
          kind: 'tuple',
          items: [sliceArr(X, trainIdx), sliceArr(X, testIdx), sliceArr(y, trainIdx), sliceArr(y, testIdx)],
        };
      }
      return { kind: 'tuple', items: [sliceArr(X, trainIdx), sliceArr(X, testIdx)] };
    }));
    return { kind: 'module', name: 'sklearn.model_selection', attrs };
  };

  const buildMetrics = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    attrs.set('accuracy_score', makeBuiltin('accuracy_score', ([yt, yp], _kw, _ctx, ln) => {
      const a = toIterable(yt, ln); const b = toIterable(yp, ln);
      const ok = a.filter((v, i) => pyEqual(v, b[i])).length;
      return ok / Math.max(1, a.length);
    }));
    attrs.set('mean_squared_error', makeBuiltin('mean_squared_error', ([yt, yp], _kw, _ctx, ln) => {
      const a = toNumberArray(yt, ln); const b = toNumberArray(yp, ln);
      return a.reduce((acc, v, i) => acc + (v - (b[i] ?? 0)) ** 2, 0) / Math.max(1, a.length);
    }));
    attrs.set('r2_score', makeBuiltin('r2_score', ([yt, yp], _kw, _ctx, ln) => {
      const y = toNumberArray(yt, ln); const p = toNumberArray(yp, ln);
      const m = y.reduce((a, b) => a + b, 0) / Math.max(1, y.length);
      const ssRes = y.reduce((a, yi, i) => a + (yi - p[i]) ** 2, 0);
      const ssTot = y.reduce((a, yi) => a + (yi - m) ** 2, 0);
      return ssTot === 0 ? 1 : 1 - ssRes / ssTot;
    }));
    return { kind: 'module', name: 'sklearn.metrics', attrs };
  };

  const buildPreprocessing = (): PyModule => {
    const attrs = new Map<string, PyVal>();
    attrs.set('StandardScaler', makeBuiltin('StandardScaler', () => {
      let means: number[] = []; let stds: number[] = [];
      const inst: PyInstance = {
        kind: 'instance',
        cls: { kind: 'class', name: 'StandardScaler', base: null, methods: new Map(), attrs: new Map() },
        attrs: new Map(),
      };
      const transform = (Xval: PyVal, ln: number): PyArray => {
        const X = toMatrix(Xval, ln);
        const flat: number[] = [];
        X.forEach((row) => row.forEach((v, j) => flat.push((v - means[j]) / (stds[j] || 1))));
        return { kind: 'ndarray', data: flat, shape: [X.length, means.length] };
      };
      inst.attrs.set('fit', makeBuiltin('StandardScaler.fit', ([Xval], _kw, _ctx, ln) => {
        const X = toMatrix(Xval, ln);
        const m = X.length; const p = X[0]?.length ?? 1;
        means = Array.from({ length: p }, (_, j) => X.reduce((a, r) => a + r[j], 0) / Math.max(1, m));
        stds = Array.from({ length: p }, (_, j) => Math.sqrt(X.reduce((a, r) => a + (r[j] - means[j]) ** 2, 0) / Math.max(1, m)));
        return inst;
      }));
      inst.attrs.set('transform', makeBuiltin('StandardScaler.transform', ([Xval], _kw, _ctx, ln) => transform(Xval, ln)));
      inst.attrs.set('fit_transform', makeBuiltin('StandardScaler.fit_transform', ([Xval], _kw, _ctx, ln) => {
        const fitFn = inst.attrs.get('fit') as PyBuiltin;
        fitFn.fn([Xval], {}, {} as ExecCtx, ln);
        return transform(Xval, ln);
      }));
      return inst;
    }));
    attrs.set('MinMaxScaler', makeBuiltin('MinMaxScaler', () => {
      let mins: number[] = []; let maxs: number[] = [];
      const inst: PyInstance = {
        kind: 'instance',
        cls: { kind: 'class', name: 'MinMaxScaler', base: null, methods: new Map(), attrs: new Map() },
        attrs: new Map(),
      };
      const transform = (Xval: PyVal, ln: number): PyArray => {
        const X = toMatrix(Xval, ln);
        const flat: number[] = [];
        X.forEach((row) => row.forEach((v, j) => {
          const span = maxs[j] - mins[j];
          flat.push(span === 0 ? 0 : (v - mins[j]) / span);
        }));
        return { kind: 'ndarray', data: flat, shape: [X.length, mins.length] };
      };
      inst.attrs.set('fit', makeBuiltin('MinMaxScaler.fit', ([Xval], _kw, _ctx, ln) => {
        const X = toMatrix(Xval, ln);
        const p = X[0]?.length ?? 1;
        mins = Array.from({ length: p }, (_, j) => Math.min(...X.map((r) => r[j])));
        maxs = Array.from({ length: p }, (_, j) => Math.max(...X.map((r) => r[j])));
        return inst;
      }));
      inst.attrs.set('transform', makeBuiltin('MinMaxScaler.transform', ([Xval], _kw, _ctx, ln) => transform(Xval, ln)));
      inst.attrs.set('fit_transform', makeBuiltin('MinMaxScaler.fit_transform', ([Xval], _kw, _ctx, ln) => {
        const fitFn = inst.attrs.get('fit') as PyBuiltin;
        fitFn.fn([Xval], {}, {} as ExecCtx, ln);
        return transform(Xval, ln);
      }));
      return inst;
    }));
    return { kind: 'module', name: 'sklearn.preprocessing', attrs };
  };

  if (sub === 'linear_model') return buildLinearModel();
  if (sub === 'neighbors') return buildNeighbors();
  if (sub === 'tree') return buildTree();
  if (sub === 'cluster') return buildCluster();
  if (sub === 'model_selection') return buildModelSelection();
  if (sub === 'metrics') return buildMetrics();
  if (sub === 'preprocessing') return buildPreprocessing();

  const rootAttrs = new Map<string, PyVal>();
  rootAttrs.set('linear_model', buildLinearModel());
  rootAttrs.set('neighbors', buildNeighbors());
  rootAttrs.set('tree', buildTree());
  rootAttrs.set('cluster', buildCluster());
  rootAttrs.set('model_selection', buildModelSelection());
  rootAttrs.set('metrics', buildMetrics());
  rootAttrs.set('preprocessing', buildPreprocessing());
  return { kind: 'module', name: 'sklearn', attrs: rootAttrs };
}

const PLOT_PALETTE = ['#2b6c8f', '#d97706', '#15803d', '#b3402f', '#7c3aed', '#0d9488'];

function ensureActivePlot(ctx: ExecCtx): PyPlotFigure {
  if (!ctx.activePlot) {
    ctx.activePlot = {
      id: `fig-${ctx.plots.length + 1}`,
      title: '',
      xlabel: '',
      ylabel: '',
      grid: true,
      showLegend: false,
      series: [],
    };
  }
  return ctx.activePlot;
}

function createMatplotlibPyplot(): PyModule {
  const attrs = new Map<string, PyVal>();
  attrs.set('figure', makeBuiltin('plt.figure', (_args, _kw, ctx) => {
    if (ctx.activePlot && ctx.activePlot.series.length > 0) ctx.plots.push(ctx.activePlot);
    ctx.activePlot = null;
    ensureActivePlot(ctx);
    return null;
  }));
  attrs.set('clf', makeBuiltin('plt.clf', (_args, _kw, ctx) => {
    ctx.activePlot = null;
    return null;
  }));
  attrs.set('plot', makeBuiltin('plt.plot', (args, kw, ctx, ln) => {
    const fig = ensureActivePlot(ctx);
    let x: Array<number | string>;
    let y: number[];
    if (args.length >= 2 && typeof args[1] !== 'string') {
      x = toIterable(args[0], ln).map((v) => (typeof v === 'string' ? v : Number(v)));
      y = toNumberArray(args[1], ln);
    } else {
      y = toNumberArray(args[0], ln);
      x = y.map((_, i) => i);
    }
    const label = kw.label !== undefined ? String(kw.label) : undefined;
    if (label) fig.showLegend = true;
    fig.series.push({
      kind: 'line',
      x,
      y,
      label,
      color: kw.color ? String(kw.color) : PLOT_PALETTE[fig.series.length % PLOT_PALETTE.length],
    });
    return null;
  }));
  attrs.set('scatter', makeBuiltin('plt.scatter', (args, kw, ctx, ln) => {
    const fig = ensureActivePlot(ctx);
    const x = toNumberArray(args[0], ln);
    const y = toNumberArray(args[1], ln);
    const label = kw.label !== undefined ? String(kw.label) : undefined;
    if (label) fig.showLegend = true;
    fig.series.push({
      kind: 'scatter',
      x,
      y,
      label,
      color: kw.color ? String(kw.color) : PLOT_PALETTE[fig.series.length % PLOT_PALETTE.length],
    });
    return null;
  }));
  attrs.set('bar', makeBuiltin('plt.bar', (args, kw, ctx, ln) => {
    const fig = ensureActivePlot(ctx);
    const x = toIterable(args[0], ln).map((v) => (typeof v === 'number' ? v : String(v)));
    const y = toNumberArray(args[1], ln);
    const label = kw.label !== undefined ? String(kw.label) : undefined;
    if (label) fig.showLegend = true;
    fig.series.push({
      kind: 'bar',
      x,
      y,
      label,
      color: kw.color ? String(kw.color) : PLOT_PALETTE[fig.series.length % PLOT_PALETTE.length],
    });
    return null;
  }));
  attrs.set('hist', makeBuiltin('plt.hist', (args, kw, ctx, ln) => {
    const fig = ensureActivePlot(ctx);
    const vals = toNumberArray(args[0], ln);
    const bins = Math.max(2, Math.min(24, Math.trunc(Number(kw.bins ?? args[1] ?? 8))));
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = maxV - minV || 1;
    const step = span / bins;
    const counts = Array(bins).fill(0);
    for (const v of vals) {
      const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - minV) / step)));
      counts[idx]++;
    }
    const labels = counts.map((_, i) => `${(minV + i * step).toFixed(1)}`);
    const label = kw.label !== undefined ? String(kw.label) : undefined;
    if (label) fig.showLegend = true;
    fig.series.push({
      kind: 'hist',
      x: labels,
      y: counts,
      label,
      color: kw.color ? String(kw.color) : PLOT_PALETTE[fig.series.length % PLOT_PALETTE.length],
    });
    return null;
  }));
  attrs.set('title', makeBuiltin('plt.title', ([t], _kw, ctx) => { ensureActivePlot(ctx).title = String(t ?? ''); return null; }));
  attrs.set('xlabel', makeBuiltin('plt.xlabel', ([t], _kw, ctx) => { ensureActivePlot(ctx).xlabel = String(t ?? ''); return null; }));
  attrs.set('ylabel', makeBuiltin('plt.ylabel', ([t], _kw, ctx) => { ensureActivePlot(ctx).ylabel = String(t ?? ''); return null; }));
  attrs.set('legend', makeBuiltin('plt.legend', (_a, _k, ctx) => { ensureActivePlot(ctx).showLegend = true; return null; }));
  attrs.set('grid', makeBuiltin('plt.grid', ([flag = true], _k, ctx) => { ensureActivePlot(ctx).grid = Boolean(flag); return null; }));
  attrs.set('show', makeBuiltin('plt.show', (_a, _k, ctx) => {
    if (ctx.activePlot && ctx.activePlot.series.length > 0) {
      ctx.plots.push(ctx.activePlot);
      ctx.activePlot = null;
    }
    return null;
  }));
  return { kind: 'module', name: 'matplotlib.pyplot', attrs };
}

function createNumpyModule(): PyModule {
  const attrs = new Map<string, PyVal>();
  attrs.set('pi', Math.PI);
  attrs.set('e', Math.E);
  attrs.set('array', makeBuiltin('np.array', ([seq], _kw, _ctx, ln) => makeArray(toIterable(seq, ln))));
  attrs.set('zeros', makeBuiltin('np.zeros', ([shape]) => {
    const dims = typeof shape === 'number' ? [Math.trunc(shape)] : toNumberArray(shape, 1);
    const total = dims.reduce((a, b) => a * b, 1);
    return { kind: 'ndarray', data: Array(total).fill(0), shape: dims };
  }));
  attrs.set('ones', makeBuiltin('np.ones', ([shape]) => {
    const dims = typeof shape === 'number' ? [Math.trunc(shape)] : toNumberArray(shape, 1);
    const total = dims.reduce((a, b) => a * b, 1);
    return { kind: 'ndarray', data: Array(total).fill(1), shape: dims };
  }));
  attrs.set('arange', makeBuiltin('np.arange', (args) => {
    const start = args.length === 1 ? 0 : Number(args[0]);
    const stop = args.length === 1 ? Number(args[0]) : Number(args[1]);
    const step = Number(args[2] ?? 1);
    const out: number[] = [];
    if (step > 0) for (let v = start; v < stop && out.length < 10000; v += step) out.push(Number(v.toFixed(10)));
    else if (step < 0) for (let v = start; v > stop && out.length < 10000; v += step) out.push(Number(v.toFixed(10)));
    return { kind: 'ndarray', data: out, shape: [out.length] };
  }));
  attrs.set('linspace', makeBuiltin('np.linspace', ([start, stop, num = 50]) => {
    const n = Math.max(1, Math.trunc(Number(num)));
    const a = Number(start); const b = Number(stop);
    if (n === 1) return { kind: 'ndarray', data: [a], shape: [1] };
    const out = Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
    return { kind: 'ndarray', data: out, shape: [n] };
  }));
  attrs.set('eye', makeBuiltin('np.eye', ([n]) => {
    const k = Math.max(1, Math.trunc(Number(n)));
    const flat: number[] = [];
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) flat.push(i === j ? 1 : 0);
    return { kind: 'ndarray', data: flat, shape: [k, k] };
  }));

  const mapUnary = (name: string, fn: (x: number) => number) =>
    attrs.set(name, makeBuiltin(`np.${name}`, ([x], _kw, _ctx, ln) => {
      if (typeof x === 'number') return fn(x);
      if (x && typeof x === 'object' && x.kind === 'ndarray') {
        return { kind: 'ndarray', data: x.data.map((v) => fn(Number(v))), shape: [...x.shape] };
      }
      const arr = toNumberArray(x, ln);
      return { kind: 'ndarray', data: arr.map(fn), shape: [arr.length] };
    }));
  mapUnary('sqrt', Math.sqrt);
  mapUnary('abs', Math.abs);
  mapUnary('sin', Math.sin);
  mapUnary('cos', Math.cos);
  mapUnary('tan', Math.tan);
  mapUnary('exp', Math.exp);
  mapUnary('log', Math.log);

  attrs.set('sum', makeBuiltin('np.sum', ([x], _kw, _ctx, ln) => toNumberArray(x, ln).reduce((a, b) => a + b, 0)));
  attrs.set('mean', makeBuiltin('np.mean', ([x], _kw, _ctx, ln) => {
    const arr = toNumberArray(x, ln);
    return arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
  }));
  attrs.set('median', makeBuiltin('np.median', ([x], _kw, _ctx, ln) => {
    const arr = toNumberArray(x, ln).sort((a, b) => a - b);
    const mid = Math.floor(arr.length / 2);
    return arr.length % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
  }));
  attrs.set('std', makeBuiltin('np.std', ([x], _kw, _ctx, ln) => {
    const arr = toNumberArray(x, ln);
    const m = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
    return Math.sqrt(arr.reduce((a, v) => a + (v - m) ** 2, 0) / Math.max(1, arr.length));
  }));
  attrs.set('var', makeBuiltin('np.var', ([x], _kw, _ctx, ln) => {
    const arr = toNumberArray(x, ln);
    const m = arr.reduce((a, b) => a + b, 0) / Math.max(1, arr.length);
    return arr.reduce((a, v) => a + (v - m) ** 2, 0) / Math.max(1, arr.length);
  }));
  attrs.set('min', makeBuiltin('np.min', ([x], _kw, _ctx, ln) => Math.min(...toNumberArray(x, ln))));
  attrs.set('max', makeBuiltin('np.max', ([x], _kw, _ctx, ln) => Math.max(...toNumberArray(x, ln))));
  attrs.set('sort', makeBuiltin('np.sort', ([x], _kw, _ctx, ln) => {
    const arr = toNumberArray(x, ln).sort((a, b) => a - b);
    return { kind: 'ndarray', data: arr, shape: [arr.length] };
  }));
  attrs.set('unique', makeBuiltin('np.unique', ([x], _kw, _ctx, ln) => {
    const arr = Array.from(new Set(toIterable(x, ln)));
    return { kind: 'ndarray', data: arr, shape: [arr.length] };
  }));
  attrs.set('dot', makeBuiltin('np.dot', ([a, b], _kw, _ctx, ln) => npDot(a, b, ln)));
  attrs.set('round', makeBuiltin('np.round', ([x, d = 0], _kw, _ctx, ln) => {
    const f = Math.pow(10, Math.trunc(Number(d)));
    if (typeof x === 'number') return Math.round(x * f) / f;
    const arr = toNumberArray(x, ln).map((n) => Math.round(n * f) / f);
    return { kind: 'ndarray', data: arr, shape: [arr.length] };
  }));

  const npRandAttrs = new Map<string, PyVal>();
  npRandAttrs.set('rand', makeBuiltin('np.random.rand', ([n = 1]) => {
    const k = Math.max(1, Math.trunc(Number(n)));
    return { kind: 'ndarray', data: Array.from({ length: k }, () => Math.random()), shape: [k] };
  }));
  npRandAttrs.set('randint', makeBuiltin('np.random.randint', ([lo, hi, size]) => {
    const min = hi === undefined ? 0 : Math.ceil(Number(lo));
    const max = hi === undefined ? Math.floor(Number(lo)) : Math.floor(Number(hi));
    const sample = () => Math.floor(Math.random() * (max - min)) + min;
    if (size === undefined) return sample();
    const k = Math.trunc(Number(size));
    return { kind: 'ndarray', data: Array.from({ length: k }, sample), shape: [k] };
  }));
  attrs.set('random', { kind: 'module', name: 'numpy.random', attrs: npRandAttrs });

  return { kind: 'module', name: 'numpy', attrs };
}

function createPandasModule(): PyModule {
  const attrs = new Map<string, PyVal>();
  attrs.set('Series', makeBuiltin('pd.Series', ([data, ...rest], kw, _ctx, ln) => {
    const vals = toIterable(data, ln);
    const idx = kw.index
      ? toIterable(kw.index, ln)
      : rest[0] && kw.name === undefined
        ? toIterable(rest[0], ln)
        : Array.from({ length: vals.length }, (_, i) => i);
    return { kind: 'series', name: kw.name ? String(kw.name) : '', index: idx, values: vals };
  }));
  attrs.set('DataFrame', makeBuiltin('pd.DataFrame', ([input], _kw, _ctx, ln) => {
    if (input && typeof input === 'object' && input.kind === 'dict') {
      const columns: string[] = [];
      const data: Record<string, PyVal[]> = {};
      input.entries.forEach((ent) => {
        const col = String(ent.key);
        columns.push(col);
        data[col] = toIterable(ent.value, ln);
      });
      return { kind: 'dataframe', columns, data };
    }
    if (input && typeof input === 'object' && input.kind === 'list') {
      const rows = input.items.filter((r) => r && typeof r === 'object' && r.kind === 'dict') as PyDict[];
      const columns: string[] = [];
      rows.forEach((r) => r.entries.forEach((ent) => {
        const k = String(ent.key);
        if (!columns.includes(k)) columns.push(k);
      }));
      const data: Record<string, PyVal[]> = {};
      columns.forEach((c) => { data[c] = []; });
      rows.forEach((r) => columns.forEach((c) => {
        data[c].push(r.entries.get(`S:${c}`)?.value ?? null);
      }));
      return { kind: 'dataframe', columns, data };
    }
    return { kind: 'dataframe', columns: [], data: {} };
  }));
  return { kind: 'module', name: 'pandas', attrs };
}

function loadStdModule(name: string, line: number): PyModule {
  if (name === 'numpy' || name === 'np') return createNumpyModule();
  if (name === 'pandas' || name === 'pd') return createPandasModule();
  if (name === 'matplotlib.pyplot') return createMatplotlibPyplot();
  if (name === 'matplotlib') {
    const attrs = new Map<string, PyVal>();
    attrs.set('pyplot', createMatplotlibPyplot());
    return { kind: 'module', name: 'matplotlib', attrs };
  }
  if (name === 'sklearn') return createSklearnModule();
  if (name.startsWith('sklearn.')) return createSklearnModule(name.slice('sklearn.'.length));

  const attrs = new Map<string, PyVal>();
  if (name === 'math') {
    attrs.set('pi', Math.PI);
    attrs.set('e', Math.E);
    attrs.set('tau', Math.PI * 2);
    attrs.set('inf', Infinity);
    attrs.set('nan', NaN);
    const unaryMath: Record<string, (n: number) => number> = {
      sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan,
      asin: Math.asin, acos: Math.acos, atan: Math.atan,
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
      exp: Math.exp, log: Math.log, log10: Math.log10, log2: Math.log2,
      floor: Math.floor, ceil: Math.ceil, trunc: Math.trunc, fabs: Math.abs,
      degrees: (x) => (x * 180) / Math.PI,
      radians: (x) => (x * Math.PI) / 180,
      isqrt: (x) => Math.floor(Math.sqrt(Math.max(0, Math.trunc(x)))),
    };
    for (const [k, f] of Object.entries(unaryMath)) {
      attrs.set(k, makeBuiltin(`math.${k}`, ([x]) => f(Number(x))));
    }
    attrs.set('atan2', makeBuiltin('math.atan2', ([y, x]) => Math.atan2(Number(y), Number(x))));
    attrs.set('pow', makeBuiltin('math.pow', ([x, y]) => Math.pow(Number(x), Number(y))));
    attrs.set('hypot', makeBuiltin('math.hypot', (args) => Math.hypot(...args.map(Number))));
    attrs.set('factorial', makeBuiltin('math.factorial', ([n], _kw, _ctx, ln) => {
      const k = Math.trunc(Number(n));
      if (k < 0) throw new PyError('ValueError', 'factorial() not defined for negative values', ln);
      let r = 1;
      for (let i = 2; i <= k; i++) r *= i;
      return r;
    }));
    const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
    attrs.set('gcd', makeBuiltin('math.gcd', ([a, b]) => gcd(Math.trunc(Number(a)), Math.trunc(Number(b)))));
    attrs.set('lcm', makeBuiltin('math.lcm', ([a, b]) => {
      const ia = Math.trunc(Number(a)); const ib = Math.trunc(Number(b));
      return ia === 0 || ib === 0 ? 0 : Math.abs((ia * ib) / gcd(ia, ib));
    }));
    return { kind: 'module', name, attrs };
  }

  if (name === 'random') {
    attrs.set('random', makeBuiltin('random.random', () => Math.random()));
    attrs.set('uniform', makeBuiltin('random.uniform', ([a, b]) => Number(a) + Math.random() * (Number(b) - Number(a))));
    attrs.set('randint', makeBuiltin('random.randint', ([a, b]) => {
      const lo = Math.ceil(Number(a)); const hi = Math.floor(Number(b));
      return Math.floor(Math.random() * (hi - lo + 1)) + lo;
    }));
    attrs.set('randrange', makeBuiltin('random.randrange', ([a, b, step = 1]) => {
      const start = b === undefined ? 0 : Number(a);
      const stop = b === undefined ? Number(a) : Number(b);
      const st = Number(step);
      const count = Math.max(1, Math.ceil((stop - start) / st));
      return start + Math.floor(Math.random() * count) * st;
    }));
    attrs.set('choice', makeBuiltin('random.choice', ([seq], _kw, _ctx, ln) => {
      const arr = toIterable(seq, ln);
      if (arr.length === 0) throw new PyError('IndexError', 'Cannot choose from an empty sequence', ln);
      return arr[Math.floor(Math.random() * arr.length)];
    }));
    attrs.set('shuffle', makeBuiltin('random.shuffle', ([seq], _kw, _ctx, ln) => {
      if (!seq || typeof seq !== 'object' || seq.kind !== 'list') throw new PyError('TypeError', 'shuffle expects a list', ln);
      for (let i = seq.items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [seq.items[i], seq.items[j]] = [seq.items[j], seq.items[i]];
      }
      return null;
    }));
    attrs.set('sample', makeBuiltin('random.sample', ([seq, k], _kw, _ctx, ln) => {
      const copy = [...toIterable(seq, ln)];
      const n = Math.trunc(Number(k));
      if (n > copy.length || n < 0) throw new PyError('ValueError', 'Sample larger than population or negative', ln);
      const out: PyVal[] = [];
      for (let i = 0; i < n; i++) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
      return { kind: 'list', items: out };
    }));
    return { kind: 'module', name, attrs };
  }

  if (name === 'statistics') {
    const nums = (seq: PyVal, ln: number) => toIterable(seq, ln).map(Number);
    attrs.set('mean', makeBuiltin('statistics.mean', ([seq], _kw, _ctx, ln) => {
      const arr = nums(seq, ln);
      if (arr.length === 0) throw new PyError('StatisticsError', 'mean requires at least one data point', ln);
      return arr.reduce((a, b) => a + b, 0) / arr.length;
    }));
    attrs.set('median', makeBuiltin('statistics.median', ([seq], _kw, _ctx, ln) => {
      const arr = nums(seq, ln).sort((a, b) => a - b);
      if (arr.length === 0) throw new PyError('StatisticsError', 'no median for empty data', ln);
      const mid = Math.floor(arr.length / 2);
      return arr.length % 2 === 1 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
    }));
    attrs.set('mode', makeBuiltin('statistics.mode', ([seq], _kw, _ctx, ln) => {
      const arr = toIterable(seq, ln);
      if (arr.length === 0) throw new PyError('StatisticsError', 'no mode for empty data', ln);
      const counts = new Map<string, { val: PyVal; c: number }>();
      arr.forEach((v) => {
        const k = String(v);
        const cur = counts.get(k);
        if (cur) cur.c++;
        else counts.set(k, { val: v, c: 1 });
      });
      let best = arr[0]; let bestC = -1;
      counts.forEach((v) => { if (v.c > bestC) { bestC = v.c; best = v.val; } });
      return best;
    }));
    attrs.set('variance', makeBuiltin('statistics.variance', ([seq], _kw, _ctx, ln) => {
      const arr = nums(seq, ln);
      if (arr.length < 2) throw new PyError('StatisticsError', 'variance requires at least two data points', ln);
      const m = arr.reduce((a, b) => a + b, 0) / arr.length;
      return arr.reduce((a, x) => a + (x - m) ** 2, 0) / (arr.length - 1);
    }));
    attrs.set('stdev', makeBuiltin('statistics.stdev', ([seq], _kw, _ctx, ln) => {
      const arr = nums(seq, ln);
      if (arr.length < 2) throw new PyError('StatisticsError', 'stdev requires at least two data points', ln);
      const m = arr.reduce((a, b) => a + b, 0) / arr.length;
      return Math.sqrt(arr.reduce((a, x) => a + (x - m) ** 2, 0) / (arr.length - 1));
    }));
    attrs.set('harmonic_mean', makeBuiltin('statistics.harmonic_mean', ([seq], _kw, _ctx, ln) => {
      const arr = nums(seq, ln);
      return arr.length / arr.reduce((a, x) => a + 1 / x, 0);
    }));
    attrs.set('geometric_mean', makeBuiltin('statistics.geometric_mean', ([seq], _kw, _ctx, ln) => {
      const arr = nums(seq, ln);
      return Math.pow(arr.reduce((a, x) => a * x, 1), 1 / arr.length);
    }));
    return { kind: 'module', name, attrs };
  }

  if (name === 'string') {
    attrs.set('ascii_lowercase', 'abcdefghijklmnopqrstuvwxyz');
    attrs.set('ascii_uppercase', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    attrs.set('ascii_letters', 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ');
    attrs.set('digits', '0123456789');
    return { kind: 'module', name, attrs };
  }

  throw new PyError(
    'ModuleNotFoundError',
    `No module named '${name}' (available offline: math, random, statistics, numpy, pandas, matplotlib.pyplot, sklearn, string)`,
    line
  );
}

// ---------- Builtins Population ----------

function createGlobalEnv(): Env {
  const env = new Env(null);
  const reg = (name: string, fn: PyBuiltin['fn']) => env.vars.set(name, makeBuiltin(name, fn));

  reg('print', (args, kw, ctx, ln) => {
    const sep = kw.sep !== undefined ? pyStr(kw.sep, ctx, ln) : ' ';
    const end = kw.end !== undefined ? pyStr(kw.end, ctx, ln) : '\n';
    ctx.stdout.push(args.map((a) => pyStr(a, ctx, ln)).join(sep) + end);
    return null;
  });

  reg('input', ([prompt], _kw, ctx, ln) => {
    if (prompt !== undefined) ctx.stdout.push(pyStr(prompt, ctx, ln));
    if (ctx.stdinIdx < ctx.stdinLines.length) {
      const val = ctx.stdinLines[ctx.stdinIdx++];
      ctx.stdout.push(val + '\n');
      return val;
    }
    return '';
  });

  reg('len', ([x], _kw, _ctx, ln) => {
    if (typeof x === 'string') return x.length;
    if (x && typeof x === 'object') {
      if (x.kind === 'list' || x.kind === 'tuple') return x.items.length;
      if (x.kind === 'ndarray') return x.shape[0];
      if (x.kind === 'series') return x.values.length;
      if (x.kind === 'dataframe') return x.columns.length > 0 ? (x.data[x.columns[0]]?.length ?? 0) : 0;
      if (x.kind === 'dict' || x.kind === 'set') return x.entries.size;
    }
    throw new PyError('TypeError', 'object has no len()', ln);
  });

  reg('range', (args, _kw, _ctx, ln) => {
    let start = 0; let stop = 0; let step = 1;
    if (args.length === 1) stop = Math.trunc(Number(args[0]));
    else if (args.length === 2) { start = Math.trunc(Number(args[0])); stop = Math.trunc(Number(args[1])); }
    else if (args.length === 3) { start = Math.trunc(Number(args[0])); stop = Math.trunc(Number(args[1])); step = Math.trunc(Number(args[2])); }
    else throw new PyError('TypeError', 'range expected 1 to 3 arguments', ln);
    if (step === 0) throw new PyError('ValueError', 'range() arg 3 must not be zero', ln);
    const items: number[] = [];
    if (step > 0) for (let i = start; i < stop && items.length < 50000; i += step) items.push(i);
    else for (let i = start; i > stop && items.length < 50000; i += step) items.push(i);
    return { kind: 'list', items };
  });

  reg('enumerate', ([seq, start = 0], _kw, _ctx, ln) => {
    let idx = Math.trunc(Number(start));
    return { kind: 'list', items: toIterable(seq, ln).map((v) => ({ kind: 'tuple', items: [idx++, v] })) };
  });

  reg('zip', (seqs, _kw, _ctx, ln) => {
    if (seqs.length === 0) return { kind: 'list', items: [] };
    const arrs = seqs.map((s) => toIterable(s, ln));
    const n = Math.min(...arrs.map((a) => a.length));
    const items: PyVal[] = [];
    for (let i = 0; i < n; i++) items.push({ kind: 'tuple', items: arrs.map((a) => a[i]) });
    return { kind: 'list', items };
  });

  reg('map', ([fn, seq], _kw, ctx, ln) => ({
    kind: 'list',
    items: toIterable(seq, ln).map((v) => callCallable(fn, [v], {}, ctx, ln)),
  }));

  reg('filter', ([fn, seq], _kw, ctx, ln) => ({
    kind: 'list',
    items: toIterable(seq, ln).filter((v) => (fn === null ? isTruthy(v) : isTruthy(callCallable(fn, [v], {}, ctx, ln)))),
  }));

  reg('sorted', ([seq], kw, ctx, ln) => {
    const arr = [...toIterable(seq, ln)];
    const rev = Boolean(kw.reverse);
    const keyFn = kw.key;
    const dec = arr.map((item) => ({ item, k: keyFn ? callCallable(keyFn, [item], {}, ctx, ln) : item }));
    dec.sort((a, b) => compareValues(a.k, b.k, ln) * (rev ? -1 : 1));
    return { kind: 'list', items: dec.map((d) => d.item) };
  });

  reg('reversed', ([seq], _kw, _ctx, ln) => ({ kind: 'list', items: [...toIterable(seq, ln)].reverse() }));
  reg('sum', ([seq, start = 0], _kw, _ctx, ln) => toIterable(seq, ln).reduce((a: number, b) => a + Number(b), Number(start)));

  reg('min', (args, kw, ctx, ln) => {
    const arr = args.length === 1 ? toIterable(args[0], ln) : args;
    if (arr.length === 0) throw new PyError('ValueError', 'min() arg is an empty sequence', ln);
    const keyFn = kw.key;
    let best = arr[0]; let bestK = keyFn ? callCallable(keyFn, [best], {}, ctx, ln) : best;
    for (let i = 1; i < arr.length; i++) {
      const k = keyFn ? callCallable(keyFn, [arr[i]], {}, ctx, ln) : arr[i];
      if (compareValues(k, bestK, ln) < 0) { best = arr[i]; bestK = k; }
    }
    return best;
  });

  reg('max', (args, kw, ctx, ln) => {
    const arr = args.length === 1 ? toIterable(args[0], ln) : args;
    if (arr.length === 0) throw new PyError('ValueError', 'max() arg is an empty sequence', ln);
    const keyFn = kw.key;
    let best = arr[0]; let bestK = keyFn ? callCallable(keyFn, [best], {}, ctx, ln) : best;
    for (let i = 1; i < arr.length; i++) {
      const k = keyFn ? callCallable(keyFn, [arr[i]], {}, ctx, ln) : arr[i];
      if (compareValues(k, bestK, ln) > 0) { best = arr[i]; bestK = k; }
    }
    return best;
  });

  reg('abs', ([x]) => Math.abs(Number(x)));
  reg('round', ([x, nd]) => {
    const n = Number(x);
    if (nd === undefined) return Math.round(n);
    const f = Math.pow(10, Math.trunc(Number(nd)));
    return Math.round(n * f) / f;
  });
  reg('pow', ([a, b, mod]) => {
    const r = Math.pow(Number(a), Number(b));
    return mod !== undefined ? ((r % Number(mod)) + Number(mod)) % Number(mod) : r;
  });
  reg('divmod', ([a, b], _kw, _ctx, ln) => {
    const x = Number(a); const y = Number(b);
    if (y === 0) throw new PyError('ZeroDivisionError', 'division or modulo by zero', ln);
    return { kind: 'tuple', items: [Math.floor(x / y), ((x % y) + y) % y] };
  });

  reg('int', ([x = 0, base], _kw, _ctx, ln) => {
    if (typeof x === 'boolean') return x ? 1 : 0;
    if (typeof x === 'number') return Math.trunc(x);
    if (typeof x === 'string') {
      const parsed = base !== undefined ? parseInt(x.trim(), Number(base)) : parseInt(x.trim(), 10);
      if (Number.isNaN(parsed)) throw new PyError('ValueError', `invalid literal for int(): '${x}'`, ln);
      return parsed;
    }
    throw new PyError('TypeError', 'int() argument must be a string or number', ln);
  });

  reg('float', ([x = 0], _kw, _ctx, ln) => {
    const n = Number(x);
    if (Number.isNaN(n)) throw new PyError('ValueError', `could not convert string to float: '${x}'`, ln);
    return n;
  });

  reg('str', ([x = ''], _kw, ctx, ln) => pyStr(x, ctx, ln));
  reg('repr', ([x], _kw, ctx, ln) => pyRepr(x, ctx, ln));
  reg('bool', ([x = false]) => isTruthy(x));
  reg('list', ([seq], _kw, _ctx, ln) => ({ kind: 'list', items: seq === undefined ? [] : [...toIterable(seq, ln)] }));
  reg('tuple', ([seq], _kw, _ctx, ln) => ({ kind: 'tuple', items: seq === undefined ? [] : [...toIterable(seq, ln)] }));
  reg('set', ([seq], _kw, _ctx, ln) => {
    const entries = new Map<string, PyVal>();
    if (seq !== undefined) for (const x of toIterable(seq, ln)) entries.set(pyKey(x, ln), x);
    return { kind: 'set', entries };
  });
  reg('dict', ([seq], kw, _ctx, ln) => {
    const entries = new Map<string, { key: PyVal; value: PyVal }>();
    if (seq !== undefined) {
      if (seq && typeof seq === 'object' && seq.kind === 'dict') {
        seq.entries.forEach((v, k) => entries.set(k, { ...v }));
      } else {
        for (const pair of toIterable(seq, ln)) {
          const arr = toIterable(pair, ln);
          if (arr.length !== 2) throw new PyError('ValueError', 'dictionary update sequence element has length != 2', ln);
          entries.set(pyKey(arr[0], ln), { key: arr[0], value: arr[1] });
        }
      }
    }
    for (const [k, v] of Object.entries(kw)) entries.set(`S:${k}`, { key: k, value: v });
    return { kind: 'dict', entries };
  });

  reg('all', ([seq], _kw, _ctx, ln) => toIterable(seq, ln).every(isTruthy));
  reg('any', ([seq], _kw, _ctx, ln) => toIterable(seq, ln).some(isTruthy));
  reg('chr', ([n]) => String.fromCodePoint(Math.trunc(Number(n))));
  reg('ord', ([s], _kw, _ctx, ln) => {
    const str = String(s);
    if (str.length !== 1) throw new PyError('TypeError', 'ord() expected a character', ln);
    return str.codePointAt(0)!;
  });
  reg('bin', ([n]) => (Math.trunc(Number(n)) < 0 ? '-' : '') + '0b' + Math.abs(Math.trunc(Number(n))).toString(2));
  reg('hex', ([n]) => (Math.trunc(Number(n)) < 0 ? '-' : '') + '0x' + Math.abs(Math.trunc(Number(n))).toString(16));
  reg('oct', ([n]) => (Math.trunc(Number(n)) < 0 ? '-' : '') + '0o' + Math.abs(Math.trunc(Number(n))).toString(8));
  reg('type', ([x]) => {
    if (x === null) return "<class 'NoneType'>";
    if (typeof x === 'boolean') return "<class 'bool'>";
    if (typeof x === 'number') return Number.isInteger(x) ? "<class 'int'>" : "<class 'float'>";
    if (typeof x === 'string') return "<class 'str'>";
    if (typeof x === 'object') {
      if (x.kind === 'instance') return `<class '${x.cls.name}'>`;
      return `<class '${x.kind}'>`;
    }
    return '<class object>';
  });

  return env;
}

export function runPythonOffline(code: string, stdinText = ''): PythonRunResult {
  const startMs = Date.now();
  const ctx: ExecCtx = {
    stdout: [],
    stdinLines: stdinText ? stdinText.replace(/\r\n/g, '\n').split('\n') : [],
    stdinIdx: 0,
    plots: [],
    activePlot: null,
    steps: 0,
    maxSteps: 120000,
    startMs,
    maxMs: 1800,
    tick: (line: number) => {
      ctx.steps++;
      if (ctx.steps > ctx.maxSteps || (ctx.steps % 500 === 0 && Date.now() - ctx.startMs > ctx.maxMs)) {
        throw new PyError(
          'TimeoutError',
          'Execution stopped: loop exceeded safety limit (check for infinite loops)',
          line
        );
      }
    },
  };

  try {
    const tokens = tokenize(code);
    const ast = new Parser(tokens).parseModule();
    const env = createGlobalEnv();
    execBlock(ast, env, ctx);
    if (ctx.activePlot && ctx.activePlot.series.length > 0) {
      ctx.plots.push(ctx.activePlot);
      ctx.activePlot = null;
    }
    return {
      output: ctx.stdout.join(''),
      error: null,
      plots: ctx.plots,
      durationMs: Math.max(1, Date.now() - startMs),
    };
  } catch (err) {
    if (ctx.activePlot && ctx.activePlot.series.length > 0) {
      ctx.plots.push(ctx.activePlot);
    }
    if (err instanceof PyError) {
      return {
        output: ctx.stdout.join(''),
        error: `Line ${err.line} · ${err.pyType}: ${err.message}`,
        plots: ctx.plots,
        durationMs: Math.max(1, Date.now() - startMs),
      };
    }
    return {
      output: ctx.stdout.join(''),
      error: err instanceof Error ? err.message : 'Python execution failed',
      plots: ctx.plots,
      durationMs: Math.max(1, Date.now() - startMs),
    };
  }
}
