// Lightweight Arduino C++ Interpreter & Hardware Simulator (< 1 MB RAM, zero eval).
// Supports setup()/loop(), functions, arrays, for/while/if/else, Serial, Tone, Servo,
// analog/digital I/O, map/constrain, and PCD8544 84x48 LCD commands from Alan G. Smith's book.

const PITCH_MAP = {
  NOTE_C4: 262, NOTE_CS4: 277, NOTE_D4: 294, NOTE_DS4: 311, NOTE_E4: 330,
  NOTE_F4: 349, NOTE_FS4: 370, NOTE_G4: 392, NOTE_GS4: 415, NOTE_A4: 440,
  NOTE_AS4: 466, NOTE_B4: 494, NOTE_C5: 523, NOTE_CS5: 554, NOTE_D5: 587,
  NOTE_DS5: 622, NOTE_E5: 659, NOTE_F5: 698, NOTE_FS5: 740, NOTE_G5: 784,
  NOTE_A5: 880, NOTE_B5: 988, NOTE_C6: 1047,
};

const CONSTANTS = {
  HIGH: 1, LOW: 0,
  INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2,
  true: 1, false: 0, TRUE: 1, FALSE: 0,
  LED_BUILTIN: 13,
  A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19,
  ...PITCH_MAP,
};

function stripComments(src) {
  let out = '', i = 0, n = src.length;
  while (i < n) {
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i];
      out += src[i++];
      while (i < n && src[i] !== q) {
        if (src[i] === '\\' && i + 1 < n) out += src[i++];
        out += src[i++];
      }
      if (i < n) out += src[i++];
    } else if (src[i] === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++;
    } else if (src[i] === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
    } else {
      out += src[i++];
    }
  }
  return out;
}

function tokenize(src) {
  const clean = stripComments(src);
  const tokens = [];
  let i = 0, line = 1, n = clean.length;
  const isId0 = (c) => /[A-Za-z_]/.test(c);
  const isId = (c) => /[A-Za-z0-9_]/.test(c);
  const isDigit = (c) => /[0-9]/.test(c);

  while (i < n) {
    const c = clean[i];
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '\n') { line++; i++; continue; }

    // Preprocessor lines (#define, #include)
    if (c === '#') {
      let s = '';
      while (i < n && clean[i] !== '\n') s += clean[i++];
      tokens.push({ t: 'pre', v: s.trim(), line });
      continue;
    }

    // String / char literal
    if (c === '"' || c === "'") {
      const q = c; i++;
      let val = '';
      while (i < n && clean[i] !== q) {
        if (clean[i] === '\\' && i + 1 < n) {
          const nxt = clean[++i];
          val += nxt === 'n' ? '\n' : nxt === 't' ? '\t' : nxt;
          i++;
        } else {
          if (clean[i] === '\n') line++;
          val += clean[i++];
        }
      }
      i++;
      tokens.push({ t: q === '"' ? 'str' : 'num', v: q === '"' ? val : (val.charCodeAt(0) || 0), line });
      continue;
    }

    // Numbers: hex, binary, float, int
    if (isDigit(c) || (c === '.' && isDigit(clean[i + 1] || ''))) {
      let raw = '';
      if (c === '0' && (clean[i + 1] === 'x' || clean[i + 1] === 'X')) {
        raw = '0x'; i += 2;
        while (i < n && /[0-9a-fA-F]/.test(clean[i])) raw += clean[i++];
        tokens.push({ t: 'num', v: parseInt(raw, 16) || 0, line });
        continue;
      }
      if (c === '0' && (clean[i + 1] === 'b' || clean[i + 1] === 'B')) {
        raw = ''; i += 2;
        while (i < n && /[01]/.test(clean[i])) raw += clean[i++];
        tokens.push({ t: 'num', v: parseInt(raw || '0', 2) || 0, line });
        continue;
      }
      while (i < n && /[0-9.]/.test(clean[i])) raw += clean[i++];
      if (/[uUlLfF]/.test(clean[i] || '')) while (i < n && /[uUlLfF]/.test(clean[i])) i++;
      tokens.push({ t: 'num', v: Number(raw) || 0, line });
      continue;
    }

    // Identifiers
    if (isId0(c)) {
      let id = '';
      while (i < n && isId(clean[i])) id += clean[i++];
      tokens.push({ t: 'id', v: id, line });
      continue;
    }

    // Multi-char operators
    const two = clean.slice(i, i + 2);
    if (['++', '--', '==', '!=', '<=', '>=', '&&', '||', '<<', '>>', '+=', '-=', '*=', '/='].includes(two)) {
      tokens.push({ t: 'op', v: two, line });
      i += 2;
      continue;
    }

    tokens.push({ t: 'op', v: c, line });
    i++;
  }
  return tokens;
}

const TYPES = new Set(['void', 'int', 'long', 'short', 'byte', 'char', 'bool', 'boolean', 'float', 'double', 'word', 'unsigned', 'const', 'static', 'Servo', 'PCD8544', 'String', 'PROGMEM']);

export function validateSketchSyntax(src) {
  const tokens = tokenize(src);
  const stack = [];
  const pairs = { '(': ')', '{': '}', '[': ']' };
  for (const tk of tokens) {
    if (tk.t === 'op' && pairs[tk.v]) stack.push(tk);
    else if (tk.t === 'op' && (tk.v === ')' || tk.v === '}' || tk.v === ']')) {
      const top = stack.pop();
      if (!top || pairs[top.v] !== tk.v) {
        return { ok: false, error: `Line ${tk.line}: Unmatched '${tk.v}'. Check your braces and parentheses.` };
      }
    }
  }
  if (stack.length) {
    const un = stack[stack.length - 1];
    return { ok: false, error: `Line ${un.line}: Missing closing '${pairs[un.v]}' before end of sketch.` };
  }
  const hasSetup = tokens.some((t, i) => t.t === 'id' && t.v === 'setup' && tokens[i + 1]?.v === '(');
  const hasLoop = tokens.some((t, i) => t.t === 'id' && t.v === 'loop' && tokens[i + 1]?.v === '(');
  if (!hasSetup || !hasLoop) {
    return { ok: false, error: 'Every Arduino sketch needs both void setup() { ... } and void loop() { ... }.' };
  }
  return { ok: true, tokens };
}

class ReturnSignal {
  constructor(val) { this.val = val; }
}

export class ArduinoRunner {
  constructor(src) {
    this.src = src;
    this.defines = { ...CONSTANTS };
    this.globals = new Map();
    this.funcs = new Map();
    this.pinModes = new Uint8Array(20);
    this.digitalOut = new Uint8Array(20);
    this.pwmOut = new Uint8Array(20); // 0..255 (default 0 or 255 if digital HIGH)
    this.isPwmPin = new Uint8Array(20);
    this.analogIn = new Int32Array(6); // A0..A5 (0..1023)
    this.digitalIn = new Uint8Array(20); // default HIGH if pullup else LOW
    this.digitalIn.fill(1); // default unpressed for active-LOW pullup unless driven
    this.analogIn[0] = 512;
    this.analogIn[1] = 280;
    this.analogIn[2] = 740;
    this.analogIn[3] = 512;
    this.analogIn[4] = 512;
    this.analogIn[5] = 150; // ~24C TMP36 default (~0.75V -> 153)
    this.servoPins = new Map(); // pin -> angle
    this.servoVars = new Map(); // varName -> { pin, angle }
    this.toneState = { pin: -1, freq: 0, untilMs: 0 };
    this.lcd = {
      ready: false,
      col: 0,
      row: 0,
      cols: 14,
      rows: 6,
      grid: Array.from({ length: 6 }, () => ' '.repeat(14)),
      pixels: new Uint8Array(84 * 48), // 1-bit pixel overlay for bitmaps/charts
    };
    this.serial = [];
    this.simMs = 0;
    this.waitUntilMs = 0;
    this.stepGen = null;
    this.error = null;
    this._parse();
  }

  _log(text, newline = true) {
    const s = String(text);
    if (!this.serial.length || this.serial[this.serial.length - 1].done) {
      this.serial.push({ t: this.simMs / 1000, text: s, done: newline });
    } else {
      this.serial[this.serial.length - 1].text += s;
      this.serial[this.serial.length - 1].done = newline;
    }
    if (this.serial.length > 100) this.serial.shift();
  }

  _lcdClear() {
    this.lcd.grid = Array.from({ length: 6 }, () => ' '.repeat(14));
    this.lcd.pixels.fill(0);
    this.lcd.col = 0;
    this.lcd.row = 0;
  }

  _lcdPrint(txt) {
    const s = String(txt);
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\n') {
        this.lcd.row = (this.lcd.row + 1) % 6;
        this.lcd.col = 0;
        continue;
      }
      if (this.lcd.row >= 0 && this.lcd.row < 6 && this.lcd.col >= 0 && this.lcd.col < 14) {
        const line = this.lcd.grid[this.lcd.row];
        this.lcd.grid[this.lcd.row] = line.slice(0, this.lcd.col) + s[i] + line.slice(this.lcd.col + 1);
      }
      this.lcd.col++;
      if (this.lcd.col >= 14) {
        this.lcd.col = 0;
        this.lcd.row = (this.lcd.row + 1) % 6;
      }
    }
  }

  _lcdDrawColumn(valueByte) {
    const b = Math.max(0, Math.min(255, Number(valueByte) || 0));
    const baseRow = Math.max(0, Math.min(5, this.lcd.row)) * 8;
    const x = Math.max(0, Math.min(83, this.lcd.col));
    for (let bit = 0; bit < 8; bit++) {
      const on = (b >> bit) & 1;
      const y = baseRow + bit;
      if (y < 48) this.lcd.pixels[y * 84 + x] = on;
    }
    this.lcd.col = (this.lcd.col + 1) % 84;
  }

  _lcdDrawBitmap(arr, w, h) {
    if (!Array.isArray(arr)) return;
    const startX = Math.max(0, Math.min(83, this.lcd.col));
    const startRow = Math.max(0, Math.min(5, this.lcd.row));
    const rows = Math.ceil((h || 8) / 8);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < w; c++) {
        const byteVal = Number(arr[idx++] || 0);
        const px = startX + c;
        if (px >= 84) continue;
        for (let bit = 0; bit < 8; bit++) {
          const py = (startRow + r) * 8 + bit;
          if (py >= 48) continue;
          this.lcd.pixels[py * 84 + px] = (byteVal >> bit) & 1;
        }
      }
    }
  }

  _parse() {
    const check = validateSketchSyntax(this.src);
    if (!check.ok) { this.error = check.error; return; }
    const tokens = check.tokens;
    let i = 0;
    const peek = (off = 0) => tokens[i + off];
    const eat = (v) => {
      if (v && peek()?.v !== v) throw new Error(`Line ${peek()?.line || '?'}: Expected '${v}', found '${peek()?.v || 'EOF'}'`);
      return tokens[i++];
    };
    const skipType = () => {
      let seen = false;
      while (peek() && (peek().t === 'id' && TYPES.has(peek().v))) {
        seen = true;
        i++;
        while (peek()?.v === '*') i++;
      }
      return seen;
    };

    const parseBlock = () => {
      eat('{');
      const stmts = [];
      while (peek() && peek().v !== '}') stmts.push(parseStmt());
      eat('}');
      return { k: 'block', stmts };
    };

    const parseStmt = () => {
      const t = peek();
      if (!t) return { k: 'empty' };
      if (t.v === '{') return parseBlock();
      if (t.v === ';') { i++; return { k: 'empty' }; }
      if (t.t === 'pre') { i++; return { k: 'empty' }; }
      if (t.t === 'id' && t.v === 'if') {
        i++; eat('('); const cond = parseExpr(); eat(')');
        const thenB = parseStmt();
        let elseB = null;
        if (peek()?.t === 'id' && peek().v === 'else') { i++; elseB = parseStmt(); }
        return { k: 'if', cond, thenB, elseB };
      }
      if (t.t === 'id' && t.v === 'while') {
        i++; eat('('); const cond = parseExpr(); eat(')');
        const body = parseStmt();
        return { k: 'while', cond, body, line: t.line };
      }
      if (t.t === 'id' && t.v === 'for') {
        i++; eat('(');
        const init = peek()?.v === ';' ? (i++, null) : parseForInitOrStep();
        if (init && init.k !== 'decl') { if (peek()?.v === ';') i++; }
        else if (peek()?.v === ';') i++;
        const cond = peek()?.v === ';' ? null : parseExpr();
        eat(';');
        const step = peek()?.v === ')' ? null : parseExpr();
        eat(')');
        const body = parseStmt();
        return { k: 'for', init, cond, step, body, line: t.line };
      }
      if (t.t === 'id' && t.v === 'return') {
        i++;
        const expr = peek()?.v === ';' ? null : parseExpr();
        if (peek()?.v === ';') i++;
        return { k: 'return', expr };
      }
      if (t.t === 'id' && t.v === 'break') { i++; if (peek()?.v === ';') i++; return { k: 'break' }; }
      if (t.t === 'id' && t.v === 'continue') { i++; if (peek()?.v === ';') i++; return { k: 'continue' }; }

      if (t.t === 'id' && TYPES.has(t.v)) return parseDecl(false);

      const expr = parseExpr();
      if (peek()?.v === ';') i++;
      return { k: 'expr', expr };
    };

    const parseForInitOrStep = () => {
      if (peek()?.t === 'id' && TYPES.has(peek().v)) return parseDecl(true);
      return { k: 'expr', expr: parseExpr() };
    };

    const parseDecl = (inFor) => {
      const startTok = peek();
      let isFloat = false, isServo = false, isLcd = false;
      while (peek() && peek().t === 'id' && TYPES.has(peek().v)) {
        const w = eat().v;
        if (w === 'float' || w === 'double') isFloat = true;
        if (w === 'Servo') isServo = true;
        if (w === 'PCD8544') isLcd = true;
      }
      const items = [];
      while (peek()) {
        const nameTok = eat();
        const name = nameTok.v;
        let isArr = false;
        if (peek()?.v === '[') {
          isArr = true;
          eat('[');
          while (peek() && peek().v !== ']') i++;
          eat(']');
        }
        let init = null;
        if (peek()?.v === '(') {
          // constructor like PCD8544 lcd(5, 6, 7, 8) or Servo tiltServo
          eat('(');
          while (peek() && peek().v !== ')') i++;
          eat(')');
        }
        if (peek()?.v === '=') {
          eat('=');
          if (peek()?.v === '{') {
            eat('{');
            const arr = [];
            while (peek() && peek().v !== '}') {
              arr.push(parseExpr());
              if (peek()?.v === ',') i++;
            }
            eat('}');
            init = { k: 'arrayLit', items: arr };
          } else {
            init = parseExpr();
          }
        }
        items.push({ name, isArr, isFloat, isServo, isLcd, init });
        if (peek()?.v === ',') { i++; continue; }
        break;
      }
      if (!inFor && peek()?.v === ';') i++;
      return { k: 'decl', items, line: startTok.line };
    };

    const parseExpr = () => parseAssign();
    const parseAssign = () => {
      const left = parseTernary();
      const op = peek();
      if (op && ['=', '+=', '-=', '*=', '/='].includes(op.v)) {
        i++;
        return { k: 'assign', op: op.v, left, right: parseAssign() };
      }
      return left;
    };
    const parseTernary = () => {
      const c = parseOr();
      if (peek()?.v === '?') {
        i++;
        const a = parseExpr();
        eat(':');
        const b = parseTernary();
        return { k: 'ternary', c, a, b };
      }
      return c;
    };
    const parseOr = () => { let l = parseAnd(); while (peek()?.v === '||') { i++; l = { k: 'bin', op: '||', l, r: parseAnd() }; } return l; };
    const parseAnd = () => { let l = parseBitOr(); while (peek()?.v === '&&') { i++; l = { k: 'bin', op: '&&', l, r: parseBitOr() }; } return l; };
    const parseBitOr = () => { let l = parseBitAnd(); while (peek()?.v === '|') { i++; l = { k: 'bin', op: '|', l, r: parseBitAnd() }; } return l; };
    const parseBitAnd = () => { let l = parseEq(); while (peek()?.v === '&') { i++; l = { k: 'bin', op: '&', l, r: parseEq() }; } return l; };
    const parseEq = () => { let l = parseRel(); while (['==', '!='].includes(peek()?.v)) { const op = eat().v; l = { k: 'bin', op, l, r: parseRel() }; } return l; };
    const parseRel = () => { let l = parseShift(); while (['<', '<=', '>', '>='].includes(peek()?.v)) { const op = eat().v; l = { k: 'bin', op, l, r: parseShift() }; } return l; };
    const parseShift = () => { let l = parseAdd(); while (['<<', '>>'].includes(peek()?.v)) { const op = eat().v; l = { k: 'bin', op, l, r: parseAdd() }; } return l; };
    const parseAdd = () => { let l = parseMul(); while (['+', '-'].includes(peek()?.v)) { const op = eat().v; l = { k: 'bin', op, l, r: parseMul() }; } return l; };
    const parseMul = () => { let l = parseUnary(); while (['*', '/', '%'].includes(peek()?.v)) { const op = eat().v; l = { k: 'bin', op, l, r: parseUnary() }; } return l; };
    const parseUnary = () => {
      const p = peek();
      if (p && ['!', '-', '+', '~', '++', '--'].includes(p.v)) {
        i++;
        return { k: 'unary', op: p.v, arg: parseUnary() };
      }
      // C cast like (float)x or (int)x
      if (p?.v === '(' && TYPES.has(peek(1)?.v) && peek(2)?.v === ')') {
        const typeName = peek(1).v;
        i += 3;
        return { k: 'cast', typeName, arg: parseUnary() };
      }
      return parsePostfix();
    };
    const parsePostfix = () => {
      let node = parsePrimary();
      while (peek()) {
        if (peek().v === '(') {
          i++;
          const args = [];
          while (peek() && peek().v !== ')') {
            args.push(parseExpr());
            if (peek()?.v === ',') i++;
          }
          eat(')');
          node = { k: 'call', callee: node, args };
        } else if (peek().v === '[') {
          i++;
          const idx = parseExpr();
          eat(']');
          node = { k: 'index', obj: node, idx };
        } else if (peek().v === '.') {
          i++;
          const prop = eat().v;
          node = { k: 'member', obj: node, prop };
        } else if (peek().v === '++' || peek().v === '--') {
          const op = eat().v;
          node = { k: 'post', op, arg: node };
        } else break;
      }
      return node;
    };
    const parsePrimary = () => {
      const t = peek();
      if (!t) throw new Error('Unexpected end of sketch');
      if (t.v === '(') { i++; const e = parseExpr(); eat(')'); return e; }
      if (t.t === 'num') { i++; return { k: 'lit', v: t.v }; }
      if (t.t === 'str') { i++; return { k: 'lit', v: t.v }; }
      if (t.t === 'id') { i++; return { k: 'id', name: t.v }; }
      throw new Error(`Line ${t.line}: Unexpected token '${t.v}'`);
    };

    try {
      // Top-level pass
      const globalStmts = [];
      while (i < tokens.length) {
        const t = peek();
        if (t.t === 'pre') {
          i++;
          const m = t.v.match(/^#\s*define\s+([A-Za-z_]\w*)\s+(.+)$/);
          if (m) {
            const rawVal = m[2].trim();
            const num = rawVal.startsWith('0x') ? parseInt(rawVal, 16) : rawVal.startsWith('0b') ? parseInt(rawVal.slice(2), 2) : Number(rawVal);
            this.defines[m[1]] = Number.isFinite(num) ? num : (this.defines[rawVal] ?? rawVal);
          }
          continue;
        }
        // Check function definition vs global declaration
        let j = i;
        while (tokens[j] && tokens[j].t === 'id' && TYPES.has(tokens[j].v)) j++;
        if (tokens[j]?.t === 'id' && tokens[j + 1]?.v === '(') {
          // If followed eventually by '{' after matching ')', it's a function def!
          let d = 0, k = j + 1;
          while (k < tokens.length) {
            if (tokens[k].v === '(') d++;
            else if (tokens[k].v === ')') { d--; if (d === 0) break; }
            k++;
          }
          if (tokens[k + 1]?.v === '{') {
            skipType();
            const fnName = eat().v;
            eat('(');
            const params = [];
            while (peek() && peek().v !== ')') {
              let pFloat = false;
              while (peek() && peek().t === 'id' && TYPES.has(peek().v)) {
                if (peek().v === 'float' || peek().v === 'double') pFloat = true;
                i++;
              }
              if (peek()?.t === 'id') {
                const pname = eat().v;
                if (peek()?.v === '[') { eat('['); while (peek() && peek().v !== ']') i++; eat(']'); }
                params.push({ name: pname, isFloat: pFloat });
              }
              if (peek()?.v === ',') i++;
            }
            eat(')');
            const body = parseBlock();
            this.funcs.set(fnName, { name: fnName, params, body });
            continue;
          }
        }
        globalStmts.push(parseStmt());
      }

      // Initialize globals
      const globalEnv = this.globals;
      for (const st of globalStmts) {
        if (st.k === 'decl') this._execDecl(st, globalEnv);
      }
    } catch (err) {
      this.error = err.message || 'Parse error in sketch.';
    }
  }

  _eval(node, env) {
    if (!node) return 0;
    switch (node.k) {
      case 'lit': return node.v;
      case 'id': {
        for (let s = env; s; s = s._parent) {
          if (s.has(node.name)) return s.get(node.name).val;
        }
        if (node.name in this.defines) return this.defines[node.name];
        return 0;
      }
      case 'arrayLit': return node.items.map((x) => this._eval(x, env));
      case 'index': {
        const arr = this._eval(node.obj, env);
        const idx = Math.trunc(this._eval(node.idx, env));
        return Array.isArray(arr) ? (arr[idx] ?? 0) : 0;
      }
      case 'unary': {
        if (node.op === '!' ) return this._eval(node.arg, env) ? 0 : 1;
        if (node.op === '-') return -this._eval(node.arg, env);
        if (node.op === '+') return +this._eval(node.arg, env);
        if (node.op === '~') return ~Math.trunc(this._eval(node.arg, env));
        if (node.op === '++' || node.op === '--') {
          const slot = this._resolveSlot(node.arg, env);
          if (!slot) return 0;
          const nv = Number(slot.get()) + (node.op === '++' ? 1 : -1);
          slot.set(nv);
          return nv;
        }
        return 0;
      }
      case 'post': {
        const slot = this._resolveSlot(node.arg, env);
        if (!slot) return 0;
        const old = Number(slot.get());
        slot.set(old + (node.op === '++' ? 1 : -1));
        return old;
      }
      case 'cast': {
        const v = this._eval(node.arg, env);
        if (node.typeName === 'int' || node.typeName === 'byte' || node.typeName === 'long') return Math.trunc(v);
        return Number(v);
      }
      case 'assign': {
        const slot = this._resolveSlot(node.left, env);
        const rhs = this._eval(node.right, env);
        if (!slot) return rhs;
        let cur = slot.get();
        let next = rhs;
        if (node.op === '+=') next = cur + rhs;
        else if (node.op === '-=') next = cur - rhs;
        else if (node.op === '*=') next = cur * rhs;
        else if (node.op === '/=') next = rhs === 0 ? 0 : cur / rhs;
        slot.set(next);
        return slot.get();
      }
      case 'ternary': return this._eval(node.c, env) ? this._eval(node.a, env) : this._eval(node.b, env);
      case 'bin': {
        if (node.op === '&&') return (this._eval(node.l, env) && this._eval(node.r, env)) ? 1 : 0;
        if (node.op === '||') return (this._eval(node.l, env) || this._eval(node.r, env)) ? 1 : 0;
        const l = this._eval(node.l, env), r = this._eval(node.r, env);
        switch (node.op) {
          case '+': return l + r;
          case '-': return l - r;
          case '*': return l * r;
          case '/': {
            if (r === 0) return 0;
            return Number.isInteger(l) && Number.isInteger(r) ? Math.trunc(l / r) : l / r;
          }
          case '%': return r === 0 ? 0 : l % r;
          case '==': return l == r ? 1 : 0;
          case '!=': return l != r ? 1 : 0;
          case '<': return l < r ? 1 : 0;
          case '<=': return l <= r ? 1 : 0;
          case '>': return l > r ? 1 : 0;
          case '>=': return l >= r ? 1 : 0;
          case '&': return Math.trunc(l) & Math.trunc(r);
          case '|': return Math.trunc(l) | Math.trunc(r);
          case '<<': return Math.trunc(l) << Math.trunc(r);
          case '>>': return Math.trunc(l) >> Math.trunc(r);
        }
        return 0;
      }
      case 'member': return 0;
      case 'call': return this._evalCall(node, env);
    }
    return 0;
  }

  _resolveSlot(node, env) {
    if (!node) return null;
    if (node.k === 'id') {
      for (let s = env; s; s = s._parent) {
        if (s.has(node.name)) {
          const entry = s.get(node.name);
          return {
            get: () => entry.val,
            set: (v) => {
              entry.val = entry.isFloat || typeof v === 'string' || Array.isArray(v) ? v : (Number.isInteger(v) ? v : Math.trunc(v));
            },
          };
        }
      }
      // implicit creation fallback
      const entry = { val: 0, isFloat: false };
      env.set(node.name, entry);
      return { get: () => entry.val, set: (v) => { entry.val = v; } };
    }
    if (node.k === 'index') {
      const arr = this._eval(node.obj, env);
      const idx = Math.trunc(this._eval(node.idx, env));
      if (Array.isArray(arr)) {
        return {
          get: () => arr[idx] ?? 0,
          set: (v) => { if (idx >= 0 && idx < 256) arr[idx] = v; },
        };
      }
    }
    return null;
  }

  _pinNum(v) {
    const n = Math.trunc(Number(v) || 0);
    return Math.max(0, Math.min(19, n));
  }

  _evalCall(node, env) {
    if (node.callee.k === 'member') {
      const obj = node.callee.obj.name;
      const prop = node.callee.prop;
      const args = node.args.map((a) => this._eval(a, env));
      if (obj === 'Serial') {
        if (prop === 'begin') this._log(`[Serial Monitor @ ${args[0] || 9600} baud ready]`, true);
        else if (prop === 'print') this._log(args[0] ?? '', false);
        else if (prop === 'println') this._log(args[0] ?? '', true);
        return 0;
      }
      if (obj === 'lcd') {
        this.lcd.ready = true;
        if (prop === 'begin' || prop === 'init') this._lcdClear();
        else if (prop === 'clear') this._lcdClear();
        else if (prop === 'setCursor') {
          this.lcd.col = Math.max(0, Math.trunc(args[0] || 0));
          this.lcd.row = Math.max(0, Math.trunc(args[1] || 0));
        } else if (prop === 'print') {
          let txt = args[0] ?? '';
          if (typeof txt === 'number' && typeof args[1] === 'number' && !Number.isInteger(txt)) {
            txt = txt.toFixed(args[1]);
          }
          this._lcdPrint(txt);
        } else if (prop === 'drawBitmap') {
          this._lcdDrawBitmap(args[0], Math.trunc(args[1] || 8), Math.trunc(args[2] || 8));
        } else if (prop === 'drawColumn') {
          this._lcdDrawColumn(args[0]);
        }
        return 0;
      }
      // Servo object methods
      const sv = this.servoVars.get(obj) || { pin: 9, angle: 90 };
      if (prop === 'attach') {
        sv.pin = this._pinNum(args[0] || 9);
        this.servoVars.set(obj, sv);
        this.servoPins.set(sv.pin, sv.angle);
      } else if (prop === 'write') {
        sv.angle = Math.max(0, Math.min(180, Math.round(Number(args[0]) || 0)));
        this.servoVars.set(obj, sv);
        this.servoPins.set(sv.pin, sv.angle);
      } else if (prop === 'detach') {
        this.servoPins.delete(sv.pin);
      }
      return 0;
    }

    const fnName = node.callee.name;
    const args = node.args.map((a) => this._eval(a, env));
    switch (fnName) {
      case 'pinMode': {
        const p = this._pinNum(args[0]), m = Math.trunc(args[1]);
        this.pinModes[p] = m;
        if (m === 2) this.digitalIn[p] = 1; // INPUT_PULLUP
        return 0;
      }
      case 'digitalWrite': {
        const p = this._pinNum(args[0]), v = args[1] ? 1 : 0;
        if (this.pinModes[p] === 0 && v === 1) {
          // Book Ch 3 style internal pull-up: pinMode(pin, INPUT); digitalWrite(pin, HIGH);
          this.pinModes[p] = 2;
        }
        this.digitalOut[p] = v;
        this.isPwmPin[p] = 0;
        this.pwmOut[p] = v ? 255 : 0;
        return 0;
      }
      case 'digitalRead': {
        const p = this._pinNum(args[0]);
        return this.digitalIn[p] ? 1 : 0;
      }
      case 'analogWrite': {
        const p = this._pinNum(args[0]);
        const v = Math.max(0, Math.min(255, Math.round(Number(args[1]) || 0)));
        this.isPwmPin[p] = 1;
        this.pwmOut[p] = v;
        this.digitalOut[p] = v > 127 ? 1 : 0;
        return 0;
      }
      case 'analogRead': {
        let p = Math.trunc(args[0]);
        if (p >= 14) p -= 14;
        if (p < 0 || p > 5) p = 0;
        return this.analogIn[p] || 0;
      }
      case 'delay': {
        const ms = Math.max(0, Number(args[0]) || 0);
        this.waitUntilMs = Math.max(this.waitUntilMs, this.simMs) + ms;
        return 0;
      }
      case 'delayMicroseconds': {
        const us = Math.max(0, Number(args[0]) || 0);
        this.waitUntilMs = Math.max(this.waitUntilMs, this.simMs) + us / 1000;
        return 0;
      }
      case 'millis': return Math.floor(this.simMs);
      case 'micros': return Math.floor(this.simMs * 1000);
      case 'tone': {
        const p = this._pinNum(args[0]), freq = Math.max(0, Math.round(Number(args[1]) || 0));
        const dur = args[2] != null ? Number(args[2]) : 0;
        this.toneState = { pin: p, freq, untilMs: dur > 0 ? this.simMs + dur : Infinity };
        return 0;
      }
      case 'noTone': {
        this.toneState = { pin: -1, freq: 0, untilMs: 0 };
        return 0;
      }
      case 'constrain': return Math.max(args[1], Math.min(args[2], args[0]));
      case 'map': {
        const [x, inMin, inMax, outMin, outMax] = args;
        if (inMax === inMin) return outMin;
        return Math.trunc((x - inMin) * (outMax - outMin) / (inMax - inMin) + outMin);
      }
      case 'min': return Math.min(args[0], args[1]);
      case 'max': return Math.max(args[0], args[1]);
      case 'abs': return Math.abs(args[0]);
      case 'pow': return Math.pow(args[0], args[1]);
      case 'sqrt': return Math.sqrt(Math.max(0, args[0]));
      case 'sin': return Math.sin(args[0]);
      case 'cos': return Math.cos(args[0]);
      case 'random': return args.length >= 2 ? Math.floor(args[0] + Math.random() * (args[1] - args[0])) : Math.floor(Math.random() * (args[0] || 1));
      case 'sizeof': return Array.isArray(args[0]) ? args[0].length * 2 : 2;
    }

    const fn = this.funcs.get(fnName);
    if (!fn) return 0;
    const local = new Map();
    local._parent = this.globals;
    fn.params.forEach((p, idx) => {
      const v = args[idx] ?? 0;
      local.set(p.name, { val: v, isFloat: p.isFloat });
    });
    try {
      this._execSyncBlock(fn.body, local, 0);
    } catch (sig) {
      if (sig instanceof ReturnSignal) return sig.val;
      throw sig;
    }
    return 0;
  }

  _execDecl(stmt, env) {
    for (const item of stmt.items) {
      const val = item.init ? this._eval(item.init, env) : (item.isArr ? [] : 0);
      env.set(item.name, { val: Array.isArray(val) ? val.slice() : val, isFloat: item.isFloat });
      if (item.isServo) this.servoVars.set(item.name, { pin: 9, angle: 90 });
    }
  }

  _execSyncBlock(node, env, depth = 0) {
    if (depth > 8000) throw new Error('Loop limit exceeded (check for tight infinite loops without delay).');
    if (!node) return depth;
    switch (node.k) {
      case 'empty': return depth;
      case 'decl': this._execDecl(node, env); return depth;
      case 'expr': this._eval(node.expr, env); return depth;
      case 'return': throw new ReturnSignal(node.expr ? this._eval(node.expr, env) : 0);
      case 'block': {
        const sub = new Map(); sub._parent = env;
        for (const s of node.stmts) depth = this._execSyncBlock(s, sub, depth + 1);
        return depth;
      }
      case 'if': {
        if (this._eval(node.cond, env)) return this._execSyncBlock(node.thenB, env, depth + 1);
        if (node.elseB) return this._execSyncBlock(node.elseB, env, depth + 1);
        return depth;
      }
      case 'while': {
        let guard = 0;
        while (this._eval(node.cond, env)) {
          if (++guard > 2000) break;
          depth = this._execSyncBlock(node.body, env, depth + 1);
        }
        return depth;
      }
      case 'for': {
        const sub = new Map(); sub._parent = env;
        if (node.init) {
          if (node.init.k === 'decl') this._execDecl(node.init, sub);
          else this._eval(node.init.expr, sub);
        }
        let guard = 0;
        while (!node.cond || this._eval(node.cond, sub)) {
          if (++guard > 2000) break;
          depth = this._execSyncBlock(node.body, sub, depth + 1);
          if (node.step) this._eval(node.step, sub);
        }
        return depth;
      }
    }
    return depth;
  }

  // Generator-based cooperative stepper so delay() advances nicely with real animation frames
  *_execGen(node, env) {
    if (!node) return;
    switch (node.k) {
      case 'empty': return;
      case 'decl': this._execDecl(node, env); return;
      case 'expr': {
        this._eval(node.expr, env);
        if (this.waitUntilMs > this.simMs) yield;
        return;
      }
      case 'return': throw new ReturnSignal(node.expr ? this._eval(node.expr, env) : 0);
      case 'block': {
        const sub = new Map(); sub._parent = env;
        for (const s of node.stmts) {
          yield* this._execGen(s, sub);
        }
        return;
      }
      case 'if': {
        if (this._eval(node.cond, env)) yield* this._execGen(node.thenB, env);
        else if (node.elseB) yield* this._execGen(node.elseB, env);
        return;
      }
      case 'while': {
        let guard = 0;
        while (this._eval(node.cond, env)) {
          if (++guard > 500) {
            this.waitUntilMs = Math.max(this.waitUntilMs, this.simMs + 8);
            yield;
            guard = 0;
          }
          yield* this._execGen(node.body, env);
        }
        return;
      }
      case 'for': {
        const sub = new Map(); sub._parent = env;
        if (node.init) {
          if (node.init.k === 'decl') this._execDecl(node.init, sub);
          else this._eval(node.init.expr, sub);
        }
        let guard = 0;
        while (!node.cond || this._eval(node.cond, sub)) {
          if (++guard > 500) {
            this.waitUntilMs = Math.max(this.waitUntilMs, this.simMs + 8);
            yield;
            guard = 0;
          }
          yield* this._execGen(node.body, sub);
          if (node.step) this._eval(node.step, sub);
        }
        return;
      }
    }
  }

  * _programGenerator() {
    const setupFn = this.funcs.get('setup');
    const loopFn = this.funcs.get('loop');
    if (setupFn) {
      try { yield* this._execGen(setupFn.body, this.globals); } catch (e) { if (!(e instanceof ReturnSignal)) throw e; }
    }
    while (true) {
      if (loopFn) {
        try { yield* this._execGen(loopFn.body, this.globals); } catch (e) { if (!(e instanceof ReturnSignal)) throw e; }
      }
      // Ensure non-blocking loops without delay yield once per loop iteration (~16 ms frame)
      if (this.waitUntilMs <= this.simMs) {
        this.waitUntilMs = this.simMs + 16;
      }
      yield;
    }
  }

  start() {
    if (this.error) return false;
    this.simMs = 0;
    this.waitUntilMs = 0;
    this.stepGen = this._programGenerator();
    try {
      this.stepGen.next();
      return true;
    } catch (e) {
      this.error = e.message || 'Runtime error';
      return false;
    }
  }

  tick(dtMs) {
    if (this.error || !this.stepGen) return;
    this.simMs += Math.min(80, Math.max(0, dtMs));
    if (this.toneState.freq > 0 && this.simMs >= this.toneState.untilMs) {
      this.toneState = { pin: -1, freq: 0, untilMs: 0 };
    }
    let ops = 0;
    try {
      while (this.simMs >= this.waitUntilMs && ops++ < 24) {
        const res = this.stepGen.next();
        if (res.done) break;
      }
    } catch (e) {
      this.error = e.message || 'Runtime error';
    }
  }
}
