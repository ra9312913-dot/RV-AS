// Robotics Lab — Slate Editorial Hardware Suite (top-button page navigation, green workbench mat, Learn Arduino book + C++ studio, <500 MB RAM budget, zero price table).
import { Viewer } from './core/viewer.js';
import { BOARDS as RAW_BOARDS } from './boards/index.js';
import { hydrateThumbCache, setCachedThumb, SHARED_THUMBS } from './core/thumbCache.js';
import { isLowRamDevice } from '../utils/deviceMemory';
import { initLab } from './lab/lab.js';
import { initLearnArduino } from './arduinoCourse.js';
import { initBotArena } from './botArena.ts';

const BOARDS = (Array.isArray(RAW_BOARDS) ? RAW_BOARDS : []).filter((d) => d && d.id);
const SITE = 'Robotics Lab';

const TEMPLATE_HTML = `
<svg class="sprite" aria-hidden="true" focusable="false" width="0" height="0">
  <defs>
    <symbol id="i-chip" viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/></symbol>
    <symbol id="i-rotate" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/></symbol>
    <symbol id="i-labels" viewBox="0 0 24 24"><path d="M4 6.5h9.2l6.8 5.5-6.8 5.5H4z"/><circle cx="8.2" cy="12" r="1.3" fill="currentColor" stroke="none"/></symbol>
    <symbol id="i-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></symbol>
    <symbol id="i-assemble" viewBox="0 0 24 24"><rect x="7" y="3.2" width="10" height="6.6" rx="1.4"/><path d="M12 12.4v4.4M9.7 14.7l2.3 2.3 2.3-2.3"/><path d="M3.5 20.6h17"/><path d="M7.5 20.6v-1.8M16.5 20.6v-1.8"/></symbol>
    <symbol id="i-lab" viewBox="0 0 24 24"><path d="M9.5 3.5h5M10.5 3.5v5.3l-4.9 8.8a1.9 1.9 0 0 0 1.7 2.9h9.4a1.9 1.9 0 0 0 1.7-2.9l-4.9-8.8V3.5"/><path d="M8.1 15h7.8"/></symbol>
    <symbol id="i-wire" viewBox="0 0 24 24"><circle cx="5" cy="6.5" r="2"/><circle cx="19" cy="17.5" r="2"/><path d="M7 6.5h5.5a3.5 3.5 0 0 1 3.5 3.5v0a3.5 3.5 0 0 1-3.5 3.5h-1a3.5 3.5 0 0 0-3.5 3.5v.5H17"/></symbol>
    <symbol id="i-play" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5L8 5.5z"/></symbol>
    <symbol id="i-expand" viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></symbol>
    <symbol id="i-flag" viewBox="0 0 24 24"><path d="M6 21V4M6 4.5h11l-2.2 4 2.2 4H6"/></symbol>
    <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
    <symbol id="i-left" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></symbol>
    <symbol id="i-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
    <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></symbol>
    <symbol id="i-copy" viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></symbol>
    <symbol id="i-warn" viewBox="0 0 24 24"><path d="M12 4 2.8 19.5h18.4L12 4z"/><path d="M12 10v4.5M12 17.1v.4"/></symbol>
    <symbol id="i-bulb" viewBox="0 0 24 24"><path d="M9.3 17.5h5.4M10.3 20.5h3.4"/><path d="M12 3.5a6 6 0 0 0-3.6 10.8c.5.4.8 1 .9 1.7h5.4c.1-.7.4-1.3.9-1.7A6 6 0 0 0 12 3.5z"/></symbol>
    <symbol id="i-cursor" viewBox="0 0 24 24"><path d="M6 4l12 7.2-5.2 1.4L10.4 18 6 4z"/></symbol>
    <symbol id="i-board" viewBox="0 0 64 44"><rect x="6" y="8" width="52" height="28" rx="3"/><rect x="26" y="15" width="14" height="14" rx="1.5"/><path d="M12 13h8M12 31h8M46 13h6M46 31h6M12 22h6"/><circle cx="50" cy="22" r="2"/></symbol>
  </defs>
</svg>

<header class="top" id="top">
  <button type="button" class="brand" data-page="boards">
    <svg class="ico brand__mark" aria-hidden="true"><use href="#i-chip"/></svg>
    <span class="brand__name">Robotics Lab</span>
  </button>

  <nav class="nav" aria-label="Lab pages">
    <button type="button" class="nav__link is-active" data-page="boards" aria-pressed="true">Boards</button>
    <button type="button" class="nav__link" data-page="workbench" aria-pressed="false">Workbench</button>
    <button type="button" class="nav__link" data-page="datasheet" aria-pressed="false">Datasheet</button>
    <button type="button" class="nav__link" data-page="compare" aria-pressed="false">Compare</button>
    <button type="button" class="nav__link" data-page="learn" aria-pressed="false">Learn Arduino</button>
    <button type="button" class="nav__link" data-page="arena" aria-pressed="false">Bot Arena</button>
  </nav>
</header>

<section class="stage" id="sec-stage" aria-label="Interactive 3D board inspector">
  <div class="stage__view" id="view">
    <div class="viewer" id="viewer"></div>
    <div class="markers" id="markers" hidden></div>
    <div class="tip" id="tip" role="tooltip" aria-hidden="true"></div>
    <div class="loader" id="loader" role="status" aria-live="polite">
      <span class="loader__ring" aria-hidden="true"></span>
      <span class="loader__text">Building board…</span>
    </div>
    <p class="toast" id="zoomhint" aria-hidden="true">Pinch or tap + / − to zoom · Drag with finger or stylus</p>
    <p class="toast toast--low" id="toast" role="status" aria-live="polite"></p>
    <p class="scene__error" id="scene-error" hidden></p>
  </div>

  <div class="info" id="info">
    <div class="head frost" id="head">
      <p class="head__meta"><span class="kicker" id="head-meta">&nbsp;</span><span class="head__count" id="head-count" aria-hidden="true"></span></p>
      <h1 class="head__name" id="head-name">Robotics Lab</h1>
      <p class="head__tagline" id="head-tagline"></p>
      <div class="head__actions">
        <button type="button" class="btn btn--sm btn--accent" id="btn-lab" data-action="open-lab">
          <svg class="ico" aria-hidden="true"><use href="#i-lab"/></svg><span>Wire in Lab</span>
        </button>
        <p class="level" id="head-level" title="Difficulty level" hidden></p>
      </div>
      <p class="head__intro" id="head-intro">Drag with finger or stylus to turn the board, tap pins to inspect signals, or pick a controller below.</p>
    </div>
    <aside class="sub frost legend" id="legend" aria-label="Part labels" hidden></aside>
    <aside class="sub frost partcard" id="partcard" aria-label="Board part" tabindex="-1" hidden></aside>
    <div class="sub frost quiz" id="quizpanel" role="group" aria-label="Find the part quiz" tabindex="-1" hidden></div>
  </div>

  <div class="dock" id="dock">
    <div class="toolbar frost" id="toolbar" role="toolbar" aria-label="View controls">
      <div class="seg" role="group" aria-label="Camera view">
        <button type="button" class="seg__btn" data-view="iso" aria-pressed="true">3/4</button>
        <button type="button" class="seg__btn" data-view="top" aria-pressed="false">Top</button>
        <button type="button" class="seg__btn" data-view="bottom" aria-pressed="false">Bottom</button>
        <button type="button" class="seg__btn" data-view="front" aria-pressed="false">Front</button>
      </div>
      <span class="toolbar__sep" aria-hidden="true"></span>
      <div class="seg toolbar__zoom" role="group" aria-label="Zoom">
        <button type="button" class="seg__btn" data-action="zoom-in" aria-label="Zoom in">+</button>
        <button type="button" class="seg__btn" data-action="zoom-out" aria-label="Zoom out">−</button>
        <button type="button" class="seg__btn" data-action="view-fit" aria-label="Fit board">Fit</button>
      </div>
      <span class="toolbar__sep" aria-hidden="true"></span>
      <div class="toolbar__group">
        <button type="button" class="tgl" id="btn-rotate" data-action="toggle-rotate" aria-pressed="false">
          <svg class="ico" aria-hidden="true"><use href="#i-rotate"/></svg><span>Rotate</span>
        </button>
        <button type="button" class="tgl" id="btn-labels" data-action="toggle-labels" aria-pressed="false">
          <svg class="ico" aria-hidden="true"><use href="#i-labels"/></svg><span>Parts</span>
        </button>
      </div>
      <span class="toolbar__sep" aria-hidden="true"></span>
      <div class="toolbar__cta">
        <button type="button" class="btn btn--sm btn--ghost" id="btn-quiz" data-action="quiz-toggle" aria-pressed="false">
          <svg class="ico" aria-hidden="true"><use href="#i-target"/></svg><span>Quiz</span>
        </button>
        <button type="button" class="btn btn--sm btn--accent" id="btn-asm" data-action="asm-toggle" aria-pressed="false">
          <svg class="ico" aria-hidden="true"><use href="#i-assemble"/></svg><span id="btn-asm-label">Disassemble</span>
        </button>
      </div>
    </div>

    <nav class="rail frost" id="rail" aria-label="Select hardware board">
      <ul class="rail__list" id="rail-list"></ul>
    </nav>
  </div>
</section>

<section class="labsec rl-page" id="lab" aria-labelledby="lab-sec-title" hidden>
  <div class="wrap wrap--page">
    <header class="sec-head">
      <p class="kicker"><span class="kicker__n">01</span>Circuit Workbench · Green Engineer’s Mat</p>
      <h2 id="lab-sec-title">Wire components &amp; simulate circuits</h2>
      <p class="lead">Place development boards and electronic modules on the green engineer’s cutting mat, connect pins point-to-point, check wiring rules, and run interactive missions or free builds.</p>
    </header>
    <div class="lab__frame">
      <div id="lab-root"></div>
      <p class="lab__note" id="lab-note" hidden>Workbench could not initialize in this browser.</p>
    </div>
  </div>
</section>

<section class="lesson rl-page" id="lesson" aria-labelledby="lesson-title" hidden>
  <div class="wrap wrap--page">
    <header class="sec-head lesson__head">
      <div>
        <p class="kicker"><span class="kicker__n">02</span>Datasheet &amp; Pinout</p>
        <h2 id="lesson-title">Meet the board</h2>
      </div>
      <div class="lesson__actions">
        <div class="lesson__scores">
          <p class="pcard__info" id="quiz-info"></p>
          <p class="pcard__info" id="asm-info"></p>
        </div>
        <div class="lesson__btns">
          <button type="button" class="btn btn--sm btn--ghost" id="quiz-start" data-action="quiz-start">
            <svg class="ico" aria-hidden="true"><use href="#i-target"/></svg><span id="quiz-start-label">Part Quiz</span>
          </button>
          <button type="button" class="btn btn--sm btn--accent" id="asm-start" data-action="asm-start">
            <svg class="ico" aria-hidden="true"><use href="#i-assemble"/></svg><span id="asm-start-label">Disassemble</span>
          </button>
        </div>
      </div>
    </header>
    <div id="lesson-body" class="lesson__body">
      <p class="muted">Select a board on the Boards tab to inspect its electrical specifications and pin layout.</p>
    </div>
  </div>
</section>

<section class="compare rl-page" id="compare" aria-labelledby="compare-title" hidden>
  <div class="wrap wrap--page">
    <header class="sec-head">
      <p class="kicker"><span class="kicker__n">03</span>Compare</p>
      <h2 id="compare-title">All eight boards side by side</h2>
      <p class="lead">Select any board row to open its 3D model or jump directly to its datasheet.</p>
    </header>
    <div class="table-wrap" id="compare-wrap" role="region" aria-labelledby="compare-title" tabindex="0">
      <table class="ctable" id="compare-table"></table>
    </div>
    <p class="table-note">Logic levels reflect native GPIO voltage tolerance — use a logic level shifter before wiring 5 V signals into 3.3 V inputs.</p>
  </div>
</section>

<section class="learn rl-page" id="learn" aria-label="Learn Arduino interactive book and coding studio" hidden>
  <div class="wrap wrap--page">
    <div id="learn-root"></div>
  </div>
</section>

<section class="arena rl-page" id="arena" aria-labelledby="arena-sec-title" hidden>
  <div class="wrap wrap--page">
    <header class="sec-head">
      <p class="kicker"><span class="kicker__n">04</span>Bot Arena · Autonomous Physics &amp; Kinematics</p>
      <h2 id="arena-sec-title">Drive rovers, tune sensors &amp; solve arm kinematics</h2>
      <p class="lead">Simulate differential-drive rovers with ultrasonic sonar and 3-channel IR tracking, or control a 2-DOF servo gripper arm on the cutting mat.</p>
    </header>
    <div id="arena-root"></div>
  </div>
</section>
`;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const icon = (name, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const list = (v) => (Array.isArray(v) ? v.filter((x) => x != null && x !== '') : []);

const PAPER_RGB = [249, 249, 247];
function parseHex(hex) {
  let h = String(hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, '$&$&');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const relLum = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const la = relLum(a), lb = relLum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const rgbStr = (rgb, a) => (a == null ? `rgb(${rgb.map(Math.round).join(',')})` : `rgba(${rgb.map(Math.round).join(',')},${a})`);
const safeColor = (hex) => { const c = parseHex(hex); return c ? rgbStr(c) : '#ff6b1a'; };
function accentOnLight(rgb) {
  let c = rgb.slice(), n = 0;
  while (contrast(c, PAPER_RGB) < 4.6 && n++ < 28) {
    c = c.map((v) => v * 0.84);
  }
  return c;
}

const KIND = {
  pwr: 'power', gnd: 'ground', dig: 'digital', ana: 'analog', com: 'bus', ctl: 'control', nc: 'not connected',
};
const KIND_LEGEND = [
  ['pwr', 'Power'], ['gnd', 'Ground'], ['dig', 'Digital'], ['ana', 'Analog'],
  ['com', 'Buses: UART, I²C, SPI'], ['ctl', 'Control: RESET, EN, BOOT'], ['nc', 'Not connected'],
];
const LEVELS = { beginner: 1, intermediate: 2, advanced: 3 };

// Price table and columns intentionally omitted
const COMPARE_COLS = [
  ['mcu', 'MCU'], ['clock', 'Clock'], ['flash', 'Flash'], ['ram', 'RAM'],
  ['gpio', 'GPIO'], ['analog', 'Analog in'], ['wireless', 'Wireless'], ['logic', 'Logic'],
];
const KEY_NUMBERS = [
  ['clock', 'Clock'], ['flash', 'Flash'], ['ram', 'RAM'], ['gpio', 'GPIO pins'], ['logic', 'Logic'],
];
const VIEW_NAMES = ['iso', 'top', 'bottom', 'front', 'back', 'left', 'right'];

const words = (s) => new Set(s.trim().split(/\s+/));
const KW_CPP = words(`void int long short char bool boolean byte word float double unsigned signed const static volatile extern inline
  if else for while do switch case default break continue return goto struct class enum union typedef public private protected
  new delete sizeof true false nullptr NULL auto namespace using template typename this String
  uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t size_t`);
const KW_PY = words(`def class import from as if elif else for while in not and or return pass break continue True False None
  try except finally with lambda global nonlocal yield raise del is async await assert`);
const CONSTS = words('HIGH LOW INPUT OUTPUT INPUT_PULLUP INPUT_PULLDOWN LED_BUILTIN A0 A1 A2 A3 A4 A5 A6 A7');
const NUM = String.raw`\b(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[uUlLfF]*)\b`;
const RE_CPP = new RegExp(String.raw`(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(${NUM})|(#[ \t]*[A-Za-z_]\w*|[A-Za-z_]\w*)`, 'g');
const RE_PY = new RegExp(String.raw`(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(${NUM})|([A-Za-z_]\w*)`, 'g');

function highlightCode(src, lang) {
  const py = /^(py|python|micropython|circuitpython)/i.test(lang || '');
  const re = py ? RE_PY : RE_CPP, kw = py ? KW_PY : KW_CPP;
  const wrap = (cls, s) => s.split('\n').map((p) => (p ? `<span class="t-${cls}">${esc(p)}</span>` : '')).join('\n');
  src = src.replace(/\r\n?/g, '\n').replace(/\t/g, '  ').replace(/^\n+|\s+$/g, '');
  let out = '', last = 0, m;
  re.lastIndex = 0;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    const tok = m[0];
    if (m[1] !== undefined) out += wrap('com', tok);
    else if (m[2] !== undefined) out += wrap('str', tok);
    else if (m[3] !== undefined) out += wrap('num', tok);
    else if (tok[0] === '#') out += wrap('pre', tok);
    else if (kw.has(tok)) out += wrap('kw', tok);
    else if (!py && CONSTS.has(tok)) out += wrap('num', tok);
    else if (/^[ \t]*\($/.test(src.slice(re.lastIndex).match(/^[ \t]*.?/)[0])) out += wrap('fn', tok);
    else out += esc(tok);
    last = re.lastIndex;
  }
  out += esc(src.slice(last));
  return out.split('\n').map((l) => `<span class="ln">${l}</span>`).join('');
}

const pad2 = (n) => String(n).padStart(2, '0');
const clockStr = (sec) => { sec = Math.max(0, Math.round(Number(sec) || 0)); return `${Math.floor(sec / 60)}:${pad2(sec % 60)}`; };
const metaLine = (def) => [def.maker, def.year].filter((v) => v != null && v !== '').join(' · ');

function readStore(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export function mountRoboticsLab(rootEl, opts = {}) {
  if (!rootEl) return { destroy() {} };

  rootEl.classList.add('rl-root');
  rootEl.innerHTML = TEMPLATE_HTML;

  const $ = (sel, root = rootEl) => root.querySelector(sel);
  const $$ = (sel, root = rootEl) => Array.from(root.querySelectorAll(sel));
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqNarrow = window.matchMedia('(max-width: 860px)');
  const motion = () => !mqReduce.matches;

  let destroyed = false;
  const cleanups = [];
  const timers = new Set();
  const trackTimer = (id) => { timers.add(id); return id; };

  const el = {
    top: $('#top'),
    stage: $('#sec-stage'), view: $('#view'), viewer: $('#viewer'), markers: $('#markers'), tip: $('#tip'),
    loader: $('#loader'), error: $('#scene-error'), zoomhint: $('#zoomhint'), toast: $('#toast'),
    info: $('#info'), head: $('#head'), meta: $('#head-meta'), count: $('#head-count'), name: $('#head-name'),
    tagline: $('#head-tagline'), level: $('#head-level'),
    partcard: $('#partcard'), legend: $('#legend'), quiz: $('#quizpanel'),
    dock: $('#dock'), toolbar: $('#toolbar'), rail: $('#rail'), railList: $('#rail-list'),
    lesson: $('#lesson'), lessonTitle: $('#lesson-title'), lessonBody: $('#lesson-body'),
    quizStart: $('#quiz-start'), quizStartLabel: $('#quiz-start-label'), quizInfo: $('#quiz-info'),
    asmStart: $('#asm-start'), asmStartLabel: $('#asm-start-label'), asmInfo: $('#asm-info'),
    compare: $('#compare-table'),
    btnRotate: $('#btn-rotate'), btnLabels: $('#btn-labels'), btnQuiz: $('#btn-quiz'),
    btnAsm: $('#btn-asm'), btnAsmLabel: $('#btn-asm-label'),
    lab: $('#lab'), labRoot: $('#lab-root'), labNote: $('#lab-note'),
    compareSec: $('#compare'),
    learnSec: $('#learn'), learnRoot: $('#learn-root'),
    arenaSec: $('#arena'), arenaRoot: $('#arena-root'),
  };

  const state = {
    page: 'boards',
    index: -1, def: null,
    ready: null,
    part: null,
    labels: false,
    rotate: !mqReduce.matches,
    view: 'iso',
    quiz: null,
    assembling: false,
  };

  let viewer = null;
  let viewerInView = true;
  let labInView = false;
  let markers = [];
  let legendRowMap = new Map();
  const best = readStore('boards.quiz.best');
  const bestTime = readStore('boards.asm.best');
  let labHandle = null;
  let learnHandle = null;
  let arenaHandle = null;
  let thumbsStarted = false;
  let tipKey = '';
  let toastTimer = 0;
  let asm = null, asmModule = null, asmBusy = false;
  let chain = Promise.resolve();
  const enqueue = (fn) => { const p = chain.then(fn); chain = p.catch(() => {}); return p; };

  function partOrder(def) {
    const parts = (def && def.parts) || {};
    const out = [];
    for (const id of list(def && def.partOrder)) if (parts[id] && !out.includes(id)) out.push(id);
    for (const id of Object.keys(parts)) if (!out.includes(id)) out.push(id);
    return out;
  }
  const partName = (def, id) => (def && def.parts && def.parts[id] && def.parts[id].name) || String(id);
  const quizTargets = (q) => [].concat(q && q.part != null ? q.part : []).map(String);
  function quizQuestions(def) {
    const parts = (def && def.parts) || {};
    return list(def && def.quiz).filter((q) => q && q.q && quizTargets(q).some((id) => parts[id]));
  }

  function applyAccent(def) {
    const rgb = parseHex(def.accent) || [255, 107, 26];
    const lit = accentOnLight(rgb);
    rootEl.style.setProperty('--accent', rgbStr(rgb));
    rootEl.style.setProperty('--accent-ink', rgbStr(lit));
    rootEl.style.setProperty('--accent-soft', rgbStr(lit, 0.14));
  }

  function renderHead(def) {
    if (el.count) el.count.textContent = BOARDS.length > 1 ? `${pad2(state.index + 1)} / ${pad2(BOARDS.length)}` : '';
    el.meta.textContent = metaLine(def) || '\u00a0';
    el.name.textContent = def.name || def.id;
    el.tagline.textContent = def.tagline || '';
    el.tagline.hidden = !def.tagline;
    if (def.level) {
      const n = LEVELS[String(def.level).toLowerCase()] || 0;
      el.level.innerHTML = `<span class="level__bars" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span><span>${esc(def.level)}</span>`;
      el.level.hidden = false;
    } else el.level.hidden = true;
  }

  function applyThumbToDom(id, url) {
    if (!url) return;
    for (const host of [
      el.railList && el.railList.querySelector(`.rcard[data-board="${id}"] .rcard__thumb`),
      el.compare && el.compare.querySelector(`.rowbtn[data-board="${id}"] .rowbtn__thumb`),
    ]) {
      if (!host) continue;
      let img = host.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        img.decoding = 'async';
        host.innerHTML = '';
        host.appendChild(img);
      }
      img.src = url;
      host.classList.remove('is-skel');
      host.classList.add('has-thumb');
    }
  }

  function renderRail() {
    el.railList.innerHTML = BOARDS.map((d) => {
      const cached = SHARED_THUMBS.get('board:' + d.id);
      return `
        <li class="rail__item">
          <button type="button" class="rcard" data-board="${esc(d.id)}" aria-current="false" style="--card-accent:${safeColor(d.accent)}">
            <span class="rcard__thumb ${cached ? 'has-thumb' : 'is-skel'}" aria-hidden="true">${cached ? `<img src="${cached}" alt="">` : '<svg class="ico" viewBox="0 0 64 44"><use href="#i-board"/></svg>'}</span>
            <span class="rcard__name">${esc(d.name || d.id)}</span>
          </button>
        </li>`;
    }).join('');
  }

  function updateRail(scrollBehavior = 'smooth') {
    const id = state.def && state.def.id;
    let active = null;
    for (const card of $$('.rcard', el.railList)) {
      const on = card.dataset.board === id;
      card.setAttribute('aria-current', on ? 'true' : 'false');
      if (on) active = card;
    }
    if (active && el.rail.scrollWidth > el.rail.clientWidth + 2) {
      const left = active.offsetLeft - (el.rail.clientWidth - active.offsetWidth) / 2;
      el.rail.scrollTo({ left, behavior: mqReduce.matches ? 'auto' : scrollBehavior });
    }
  }

  const block = (title, note, body, cls = '') => `
    <section class="block ${cls}">
      <div class="block__side"><h3>${title}</h3>${note ? `<p>${note}</p>` : ''}</div>
      <div class="block__main">${body}</div>
    </section>`;

  function renderLesson(def) {
    el.lessonTitle.textContent = def.name ? `${def.name} — Hardware Datasheet` : 'Hardware Datasheet';
    const out = [];
    const cmp = def.compare || {};
    const tiles = KEY_NUMBERS.filter(([k]) => cmp[k] != null && cmp[k] !== '' && cmp[k] !== '—');
    const keyNumbers = tiles.length
      ? `<dl class="tiles">${tiles.map(([k, t]) => `<div class="tile"><dt>${esc(t)}</dt><dd>${esc(cmp[k])}</dd></div>`).join('')}</dl>` : '';
    if (def.summary || keyNumbers) {
      out.push(block('Summary', esc(metaLine(def)), `${def.summary ? `<p class="summary">${esc(def.summary)}</p>` : ''}${keyNumbers}`));
    }
    const specs = list(def.specs).filter((r) => Array.isArray(r) && r.length >= 2);
    if (specs.length) {
      out.push(block('Specifications', 'Full electrical and peripheral capabilities.',
        `<dl class="specs">${specs.map(([k, v]) => `<div class="specs__row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`));
    }
    const order = partOrder(def);
    if (order.length) {
      out.push(block('Board Layout', `${order.length} parts mapped in 3D. Select any item to highlight it on the stage.`,
        `<ol class="parts">${order.map((id, i) => `
          <li><button type="button" class="part" data-part="${esc(id)}" data-from="lesson">
            <span class="chip">${i + 1}</span>
            <span class="part__body"><span class="part__name">${esc(partName(def, id))}</span>${def.parts[id].text ? `<span class="part__text">${esc(def.parts[id].text)}</span>` : ''}</span>
            <span class="part__go" aria-hidden="true">${icon('up')}</span>
          </button></li>`).join('')}</ol>`));
    }
    const good = list(def.highlights), bad = list(def.cautions);
    if (good.length || bad.length) {
      out.push(block('Strengths & Cautions', 'Design trade-offs and common wiring hazards.',
        `<div class="duo">
          ${good.length ? `<div><h4>Strengths</h4><ul class="ticks ticks--good">${good.map((t) => `<li>${icon('check')}${esc(t)}</li>`).join('')}</ul></div>` : ''}
          ${bad.length ? `<div><h4>Watch out</h4><ul class="ticks ticks--warn">${bad.map((t) => `<li>${icon('warn')}${esc(t)}</li>`).join('')}</ul></div>` : ''}
        </div>`));
    }
    const notes = list(def.pinNotes).filter((n) => n && (n.title || n.text));
    out.push(block('Pin Architecture', 'Header functions and voltage domains.',
      `${notes.length ? `<div class="notes">${notes.map((n) => `<div class="note">${n.title ? `<h4>${esc(n.title)}</h4>` : ''}${n.text ? `<p>${esc(n.text)}</p>` : ''}</div>`).join('')}</div>` : ''}
       <div class="pinbox"><p class="pinhint">${icon('cursor')}<span>Hover or tap pins in the 3D viewport above to read live pin names and buses.</span></p>
       <ul class="kinds" aria-label="Pin category colors">${KIND_LEGEND.map(([k, t]) => `<li><span class="dot" data-kind="${k}"></span>${esc(t)}</li>`).join('')}</ul></div>`));
    if (def.code && def.code.src) {
      const lang = String(def.code.lang || '');
      const langName = /^(micropython|upy)/i.test(lang) ? 'MicroPython' : /^py/i.test(lang) ? 'Python' : /^(cpp|c\+\+|c|ino|arduino)$/i.test(lang) ? 'Arduino C++' : lang;
      out.push(block('Starter Code', 'Minimal blink/diagnostic test sketch.',
        `<figure class="code">
          <figcaption class="code__bar">
            <span class="code__title">${esc(def.code.title || 'Starter program')}</span>
            ${langName ? `<span class="code__lang">${esc(langName)}</span>` : ''}
            <button type="button" class="code__copy" data-action="copy-code">${icon('copy')}<span>Copy</span></button>
          </figcaption>
          <pre tabindex="0" aria-label="Source code"><code>${highlightCode(String(def.code.src), lang)}</code></pre>
        </figure>`));
    }
    const uses = list(def.uses);
    if (uses.length) out.push(block('Best Applications', 'Common robotics and embedded builds.', `<ol class="uses">${uses.map((t) => `<li><span>${esc(t)}</span></li>`).join('')}</ol>`));
    const facts = list(def.facts);
    if (facts.length) out.push(block('Engineering Notes', '', `<div class="facts">${facts.map((t) => `<p class="fact">${esc(t)}</p>`).join('')}</div>`));
    el.lessonBody.innerHTML = out.join('');
  }

  async function copyCode(btn) {
    const src = state.def && state.def.code && state.def.code.src;
    if (!src) return;
    let ok = false;
    try { await navigator.clipboard.writeText(String(src)); ok = true; } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = String(src); ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove();
      } catch { ok = false; }
    }
    btn.innerHTML = ok ? `${icon('check')}<span>Copied</span>` : `${icon('x')}<span>Manual copy needed</span>`;
    clearTimeout(btn._t);
    btn._t = trackTimer(setTimeout(() => { if (!destroyed) btn.innerHTML = `${icon('copy')}<span>Copy</span>`; }, 1800));
  }

  function renderCompare() {
    if (!BOARDS.length) { el.compare.innerHTML = ''; return; }
    el.compare.innerHTML = `
      <thead><tr><th scope="col">Board</th>${COMPARE_COLS.map(([, t]) => `<th scope="col">${esc(t)}</th>`).join('')}</tr></thead>
      <tbody>${BOARDS.map((d) => {
        const c = d.compare || {};
        const cached = SHARED_THUMBS.get('board:' + d.id);
        return `<tr data-board="${esc(d.id)}" data-from="compare">
          <th scope="row"><button type="button" class="rowbtn" data-board="${esc(d.id)}" data-from="compare">
            <span class="rowbtn__thumb ${cached ? 'has-thumb' : 'is-skel'}" style="--card-accent:${safeColor(d.accent)}">${cached ? `<img src="${cached}" alt="">` : '<svg class="ico" viewBox="0 0 64 44"><use href="#i-board"/></svg>'}</span>
            <span class="rowbtn__text"><b>${esc(d.name || d.id)}</b>${d.maker ? `<span>${esc(d.maker)}</span>` : ''}</span>
          </button></th>
          ${COMPARE_COLS.map(([k]) => `<td${k === 'mcu' || k === 'wireless' || k === 'analog' ? ' class="is-wide"' : ''}>${esc(c[k] != null && c[k] !== '' ? c[k] : '—')}</td>`).join('')}
        </tr>`;
      }).join('')}</tbody>`;
  }

  function updateCompare() {
    const id = state.def && state.def.id;
    for (const tr of $$('tbody tr', el.compare)) {
      const on = tr.dataset.board === id;
      tr.classList.toggle('is-active', on);
      const btn = $('.rowbtn', tr);
      if (btn) { if (on) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current'); }
    }
  }

  function renderQuizInfo() {
    const def = state.def; if (!def) return;
    const name = def.name || def.id;
    const n = quizQuestions(def).length;
    el.quizStart.disabled = !n;
    el.btnQuiz.disabled = !n;
    el.quizStartLabel.textContent = n ? `Part Quiz (${n} Qs)` : 'Quiz unavailable';
    const b = best[def.id];
    el.quizInfo.innerHTML = n
      ? `Quiz: ${n} questions${b && b.total ? ` · best <b>${Number(b.score) || 0}/${Number(b.total) || 0}</b>` : ''}`
      : 'No quiz items for this board.';

    if (el.asmStart) {
      const parts = partOrder(def).length;
      el.asmStart.disabled = false;
      el.btnAsm.disabled = false;
      el.asmStartLabel.textContent = `Disassemble · ${name}`;
      const t = Number(bestTime[def.id]);
      el.asmInfo.innerHTML = `Assembly: ${parts} parts${t > 0 ? ` · best <b>${clockStr(t)}</b>` : ''}`;
    }
  }

  function renderPartCard() {
    const def = state.def, id = state.part;
    if (!def || !id || !def.parts || !def.parts[id]) { el.partcard.innerHTML = ''; return; }
    const order = partOrder(def), i = order.indexOf(id), p = def.parts[id];
    const many = order.length > 1;
    el.partcard.innerHTML = `
      <div class="panel__top">
        <span class="kicker">Component</span>
        <span class="panel__count">${i >= 0 ? `${pad2(i + 1)} / ${pad2(order.length)}` : ''}</span>
        <button type="button" class="iconbtn" data-action="part-close" aria-label="Close component sheet">${icon('x')}</button>
      </div>
      <h3 class="partcard__name">${esc(p.name || id)}</h3>
      ${p.text ? `<p class="partcard__text">${esc(p.text)}</p>` : ''}
      <div class="partcard__nav">
        <button type="button" class="iconbtn iconbtn--line" data-action="part-prev" aria-label="Previous part" ${many ? '' : 'disabled'}>${icon('left')}</button>
        <button type="button" class="iconbtn iconbtn--line" data-action="part-next" aria-label="Next part" ${many ? '' : 'disabled'}>${icon('right')}</button>
        <span class="hint">Drag to orbit,<br>pinch to zoom</span>
      </div>`;
  }

  function renderLegend() {
    const def = state.def; if (!def) { el.legend.innerHTML = ''; legendRowMap = new Map(); return; }
    const order = partOrder(def);
    el.legend.innerHTML = `
      <div class="panel__top">
        <span class="kicker">Parts · ${order.length}</span>
        <button type="button" class="iconbtn" data-action="toggle-labels" aria-label="Hide labels">${icon('x')}</button>
      </div>
      <ol class="legend__list">${order.map((id, i) => `
        <li><button type="button" class="legend__item" data-part="${esc(id)}" data-from="legend"><span class="chip chip--sm">${i + 1}</span><span>${esc(partName(def, id))}</span></button></li>`).join('')}</ol>`;
    legendRowMap = new Map();
    for (const btn of $$('.legend__item', el.legend)) {
      if (btn.dataset.part) legendRowMap.set(btn.dataset.part, btn);
    }
  }

  function renderQuiz() {
    const qz = state.quiz, def = state.def;
    if (!qz || !def) { el.quiz.innerHTML = ''; return; }
    const total = qz.qs.length;
    const progress = `<div class="quiz__progress" aria-hidden="true">${qz.qs.map((_, i) => `<i class="${qz.results[i] ? 'is-' + qz.results[i] : (i === qz.i && !qz.done ? 'is-cur' : '')}"></i>`).join('')}</div>`;
    const close = `<button type="button" class="iconbtn" data-action="quiz-exit" aria-label="End quiz">${icon('x')}</button>`;
    if (qz.done) {
      const ratio = total ? qz.score / total : 0;
      const verdict = ratio === 1 ? '100% accuracy — board mastered.'
        : ratio >= 0.6 ? 'Solid identification score. One more pass locks it in.'
        : 'Review the Parts list in Datasheet below and retry.';
      el.quiz.innerHTML = `
        <div class="panel__top"><span class="kicker">Quiz Result · ${esc(def.name || def.id)}</span>${close}</div>
        <p class="quiz__big" role="status">${qz.score}<span>/ ${total}</span></p>
        <p class="quiz__verdict">${verdict}</p>
        ${progress}
        <p class="quiz__legend"><span><i style="background:var(--ok)"></i>first try</span><span><i style="background:#eab308"></i>retried</span><span><i style="background:var(--bad)"></i>skipped</span></p>
        <div class="quiz__foot">
          <button type="button" class="btn btn--sm btn--accent" data-action="quiz-restart">Retry Quiz</button>
          <button type="button" class="btn btn--sm btn--ghost" data-action="quiz-to-lesson">Scroll to Parts</button>
        </div>`;
      return;
    }
    const q = qz.qs[qz.i];
    const last = qz.i === total - 1;
    const fb = qz.fb ? `<p class="quiz__fb ${qz.fb.ok ? 'is-ok' : 'is-bad'}">${icon(qz.fb.ok ? 'check' : 'x')}<span>${esc(qz.fb.text)}</span></p>` : '';
    const hint = qz.hinted && !qz.locked ? `<p class="quiz__hint">${icon('bulb')}<span>${esc(q.hint || 'Inspect silkscreen markings near the headers.')}</span></p>` : '';
    const idle = !qz.fb && !qz.hinted ? '<p class="quiz__idle">Tap the matching part on the 3D board.</p>' : '';
    const buttons = qz.locked
      ? `<button type="button" class="btn btn--sm btn--accent" data-action="quiz-next">${last ? 'Finish' : 'Next'}${icon('right')}</button>`
      : `<button type="button" class="btn btn--sm btn--ghost" data-action="quiz-hint" ${qz.hinted ? 'disabled' : ''}>${icon('bulb')}Hint</button>
         <button type="button" class="btn btn--sm btn--ghost" data-action="quiz-skip">Skip</button>`;
    el.quiz.innerHTML = `
      <div class="panel__top">
        <span class="kicker">Identify Part</span>
        <span class="panel__count">${qz.i + 1} / ${total}</span>
        ${close}
      </div>
      ${progress}
      <p class="quiz__q">${esc(q.q)}</p>
      <div role="status" aria-live="polite">${fb}${hint}${idle}</div>
      <div class="quiz__foot">${buttons}<span class="quiz__score">Score: <b>${qz.score}</b></span></div>`;
  }

  function syncUI() {
    const asmOn = state.assembling;
    const inQuiz = !!state.quiz && !asmOn;
    const hasPart = !!state.part && !inQuiz && !asmOn;
    const labelsOn = state.labels && !inQuiz && !asmOn;
    const legendOn = labelsOn && !hasPart;

    el.partcard.hidden = !hasPart;
    el.quiz.hidden = !inQuiz;
    el.legend.hidden = !legendOn;
    el.markers.hidden = !labelsOn;
    el.stage.classList.toggle('has-sheet', hasPart || inQuiz);
    el.stage.classList.toggle('is-compact', hasPart || inQuiz || legendOn);
    el.stage.classList.toggle('has-part', hasPart);
    el.stage.classList.toggle('is-quiz', inQuiz);
    el.stage.classList.toggle('is-asm', asmOn);

    el.btnAsm.setAttribute('aria-pressed', String(asmOn));
    el.btnAsmLabel.textContent = asmOn ? 'Exit Assembly' : 'Disassemble';
    el.btnRotate.setAttribute('aria-pressed', String(state.rotate));
    el.btnLabels.setAttribute('aria-pressed', String(state.labels));
    el.btnLabels.disabled = inQuiz;
    el.btnQuiz.setAttribute('aria-pressed', String(inQuiz));
    for (const b of $$('[data-view]', el.toolbar)) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
    for (const b of $$('.part', el.lesson)) b.classList.toggle('is-active', hasPart && b.dataset.part === state.part);
    for (const m of markers) m.el.classList.toggle('is-active', hasPart && m.id === state.part);

    if (viewer) viewer.autoRotate = state.rotate && !inQuiz && !state.part && !asmOn;
    if (labelsOn) updateMarkers();
    if (!labelsOn || inQuiz) hideTip();
  }

  function buildMarkers() {
    const def = state.def;
    markers = [];
    if (!def) { el.markers.innerHTML = ''; return; }
    const have = viewer && state.ready === def ? new Set(viewer.partIds()) : null;
    const order = partOrder(def);
    el.markers.innerHTML = order.map((id, i) => (have && !have.has(id) ? '' : `
      <div class="marker is-off" data-marker="${esc(id)}">
        <button type="button" class="marker__btn" data-part="${esc(id)}" data-from="marker" aria-label="${esc(`${i + 1}. ${partName(def, id)}`)}">${i + 1}</button>
        <span class="marker__name" aria-hidden="true">${esc(partName(def, id))}</span>
      </div>`)).join('');
    markers = $$('.marker', el.markers).map((n) => ({ id: n.dataset.marker, el: n, vis: null, tx: NaN, ty: NaN }));
    for (const b of legendRowMap.values()) { b.classList.remove('is-far'); b.title = ''; }
  }

  const legendRow = (id) => legendRowMap.get(id) || null;
  function updateMarkers() {
    if (!viewer || !state.labels || state.quiz || state.assembling || state.ready !== state.def) return;
    for (const m of markers) {
      let p = null;
      try { p = viewer.project(m.id); } catch { p = null; }
      const vis = !!(p && p.visible && Number.isFinite(p.x) && Number.isFinite(p.y));
      if (vis && (Math.abs(p.x - m.tx) >= 0.4 || Math.abs(p.y - m.ty) >= 0.4 || Number.isNaN(m.tx))) {
        m.tx = p.x; m.ty = p.y;
        m.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      }
      if (vis !== m.vis) {
        m.vis = vis; m.el.classList.toggle('is-off', !vis);
        const row = legendRow(m.id);
        if (row) { row.classList.toggle('is-far', !vis); row.title = vis ? '' : 'Flip board to see this part'; }
      }
    }
  }
  function hotPart(id, named = false) {
    for (const m of markers) { const on = !!id && m.id === id; m.el.classList.toggle('is-hot', on); m.el.classList.toggle('is-named', on && named); }
    for (const b of legendRowMap.values()) b.classList.toggle('is-hot', !!id && b.dataset.part === id);
  }

  function hideTip() { tipKey = ''; el.tip.classList.remove('is-on'); el.tip.setAttribute('aria-hidden', 'true'); }
  function showTip(key, html, x, y) {
    if (key !== tipKey) { tipKey = key; el.tip.innerHTML = html; }
    const W = el.view.clientWidth, H = el.view.clientHeight, w = el.tip.offsetWidth, h = el.tip.offsetHeight;
    let tx = x + 16, ty = y + 18;
    if (tx + w > W - 8) tx = x - w - 14;
    if (ty + h > H - 8) ty = y - h - 14;
    tx = Math.max(8, Math.min(tx, W - w - 8)); ty = Math.max(8, Math.min(ty, H - h - 8));
    el.tip.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;
    el.tip.classList.add('is-on'); el.tip.setAttribute('aria-hidden', 'false');
  }
  function onHover(e) {
    const def = state.def;
    if (!e || !def || state.ready !== def || state.assembling) { hideTip(); hotPart(null); return; }
    if (e.type === 'pin' && e.pin) {
      const p = e.pin, kind = KIND[p.kind] ? p.kind : 'nc';
      const owner = !state.quiz && e.id && def.parts && def.parts[e.id] ? def.parts[e.id].name : '';
      showTip(`pin:${p.name}:${p.fn}:${e.id || ''}`,
        `<div class="tip__pin"><span class="dot" data-kind="${kind}"></span><b>${esc(p.name)}</b><span class="tip__kind">${esc(KIND[kind])}</span></div>
         ${p.fn ? `<div class="tip__fn">${esc(p.fn)}</div>` : ''}${owner ? `<div class="tip__more">${esc(owner)}</div>` : ''}`, e.x, e.y);
      hotPart(null);
      return;
    }
    if (e.type === 'part' && e.id && def.parts && def.parts[e.id] && !state.quiz) {
      showTip(`part:${e.id}`, `<div>${esc(def.parts[e.id].name || e.id)}</div>${state.part === e.id ? '' : '<div class="tip__more">click for details</div>'}`, e.x, e.y);
      hotPart(e.id);
      return;
    }
    hideTip(); hotPart(null);
  }

  const boardReady = () => !!viewer && state.ready === state.def;

  function ensureLearnMounted() {
    if (learnHandle || !el.learnRoot || destroyed) return;
    try {
      learnHandle = initLearnArduino(el.learnRoot, {
        onOpenWorkbench: () => {
          setPage('workbench');
          ensureLabMounted('uno');
          window.dispatchEvent(new CustomEvent('lab:add-board', { detail: { id: 'uno' } }));
        },
      });
    } catch (err) {
      console.warn(`[${SITE}] learn course failed to mount`, err);
    }
  }

  function ensureArenaMounted(initialBoardId) {
    if (arenaHandle || !el.arenaRoot || destroyed) return;
    try {
      arenaHandle = initBotArena(el.arenaRoot, { initialBoardId });
    } catch (err) {
      console.warn(`[${SITE}] bot arena failed to mount`, err);
    }
  }

  function setPage(page) {
    if (destroyed) return;
    if (!['boards', 'workbench', 'datasheet', 'compare', 'learn', 'arena'].includes(page)) page = 'boards';
    state.page = page;

    if (page !== 'boards') {
      stopAssembly();
      hideTip();
    }

    el.stage.hidden = page !== 'boards';
    el.lab.hidden = page !== 'workbench';
    el.lesson.hidden = page !== 'datasheet';
    el.compareSec.hidden = page !== 'compare';
    el.learnSec.hidden = page !== 'learn';
    el.arenaSec.hidden = page !== 'arena';

    for (const btn of $$('.nav__link', el.top)) {
      const on = btn.dataset.page === page;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    }

    viewerInView = page === 'boards';
    labInView = page === 'workbench';

    if (viewer) viewer.setPaused(page !== 'boards');
    if (page === 'boards') {
      requestAnimationFrame(() => {
        if (!destroyed && viewer) {
          viewer.resize();
          frameKey = '';
          applyFrame();
          updateMarkers();
        }
      });
    }

    if (page === 'workbench') {
      ensureLabMounted(state.def && state.def.id);
      const inst = labHandle && labHandle.getLab && labHandle.getLab();
      if (inst) {
        inst.setPaused(false);
        requestAnimationFrame(() => {
          if (!destroyed) {
            inst._resize?.();
            inst._frameAll?.(false);
          }
        });
      }
    } else if (labHandle) {
      const inst = labHandle.getLab && labHandle.getLab();
      if (inst) inst.setPaused(true);
    }

    if (page === 'learn') ensureLearnMounted();
    if (learnHandle && typeof learnHandle.setPaused === 'function') {
      learnHandle.setPaused(page !== 'learn');
    }

    if (page === 'arena') {
      ensureArenaMounted(state.def && state.def.id);
      if (arenaHandle && state.def && typeof arenaHandle.setBoard === 'function') {
        arenaHandle.setBoard(state.def.id);
      }
    }
    if (arenaHandle && typeof arenaHandle.setPaused === 'function') {
      arenaHandle.setPaused(page !== 'arena');
    }

    rootEl.scrollTop = 0;
    const scroller = rootEl.closest('.rl-scroll-host') || rootEl.parentElement;
    if (scroller && typeof scroller.scrollTop === 'number') scroller.scrollTop = 0;
  }

  function scrollToSection(sel) {
    if (sel === el.stage || sel === '#sec-stage') setPage('boards');
    else if (sel === el.lab || sel === '#lab') setPage('workbench');
    else if (sel === el.lesson || sel === '#lesson') setPage('datasheet');
    else if (sel === el.compareSec || sel === '#compare') setPage('compare');
    else if (sel === el.learnSec || sel === '#learn') setPage('learn');
    else if (sel === el.arenaSec || sel === '#arena') setPage('arena');
  }

  function selectPart(id, { focusCard = false, scroll = false } = {}) {
    const def = state.def;
    if (!def || !def.parts || !def.parts[id]) return;
    if (scroll) scrollToSection(el.stage);
    stopAssembly();
    if (state.quiz) exitQuiz();
    state.part = id;
    renderPartCard(); syncUI(); hideTip();
    if (boardReady()) viewer.focus(id, motion());
    if (focusCard) el.partcard.focus({ preventScroll: true });
  }
  function closePart({ refocus = true } = {}) {
    if (!state.part) return;
    state.part = null;
    renderPartCard(); syncUI();
    if (refocus && boardReady()) viewer.focus(null, motion());
  }
  function stepPart(dir) {
    const order = partOrder(state.def); if (!order.length) return;
    const i = order.indexOf(state.part);
    const next = order[((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir + order.length) % order.length];
    selectPart(next);
    const btn = $(`[data-action="${dir > 0 ? 'part-next' : 'part-prev'}"]`, el.partcard);
    if (btn) btn.focus({ preventScroll: true });
  }

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function startQuiz({ scroll = false } = {}) {
    if (scroll) scrollToSection(el.stage);
    const def = state.def; if (!def) return;
    const qs = quizQuestions(def); if (!qs.length) return;
    stopAssembly();
    if (state.quiz) clearTimeout(state.quiz.timer);
    const hadPart = !!state.part;
    state.part = null; renderPartCard();
    state.quiz = { qs: shuffle(qs), i: 0, score: 0, tries: 0, hinted: false, locked: false, done: false, results: [], fb: null, timer: 0, focused: false };
    renderQuiz(); syncUI();
    if (boardReady()) { viewer.highlight(null); if (hadPart) viewer.focus(null, motion()); }
    el.quiz.focus({ preventScroll: true });
  }
  function exitQuiz() {
    const qz = state.quiz; if (!qz) return;
    clearTimeout(qz.timer);
    state.quiz = null;
    renderQuiz(); syncUI();
    if (boardReady()) { if (qz.focused) viewer.focus(null, motion()); else viewer.highlight(null); }
  }
  function focusQuizButton(action) {
    const t = action ? $(`[data-action="${action}"]`, el.quiz) : null;
    (t || el.quiz).focus({ preventScroll: true });
  }
  function nextQuestion() {
    const qz = state.quiz; if (!qz || qz.done || destroyed) return;
    clearTimeout(qz.timer);
    if (!qz.locked) return;
    if (boardReady()) { if (qz.focused) viewer.focus(null, motion()); else viewer.highlight(null); }
    qz.focused = false; qz.locked = false; qz.fb = null; qz.hinted = false; qz.tries = 0;
    qz.i++;
    if (qz.i >= qz.qs.length) {
      qz.done = true;
      const id = state.def.id, prev = best[id];
      if (!prev || prev.total !== qz.qs.length || qz.score > prev.score) {
        best[id] = { score: qz.score, total: qz.qs.length };
        writeStore('boards.quiz.best', best);
      }
      renderQuizInfo();
    }
    const hadFocus = el.quiz.contains(document.activeElement);
    renderQuiz();
    if (hadFocus) focusQuizButton(qz.done ? 'quiz-restart' : null);
  }
  function quizAnswer(id) {
    const qz = state.quiz, def = state.def;
    if (!qz || qz.done || qz.locked) return;
    const q = qz.qs[qz.i];
    if (quizTargets(q).includes(id)) {
      const clean = qz.tries === 0 && !qz.hinted;
      if (clean) qz.score++;
      qz.results[qz.i] = clean ? 'ok' : 'late';
      qz.locked = true;
      qz.fb = { ok: true, text: `Correct — ${partName(def, id)}.` };
      if (boardReady()) viewer.highlight(id);
      renderQuiz();
      qz.timer = trackTimer(setTimeout(nextQuestion, 2000));
    } else {
      qz.tries++;
      qz.fb = { ok: false, text: def.parts && def.parts[id] ? `That is “${partName(def, id)}”. Try again.` : 'Not quite. Try again.' };
      renderQuiz();
    }
  }
  function quizHint() { const qz = state.quiz; if (!qz || qz.done || qz.locked) return; qz.hinted = true; renderQuiz(); focusQuizButton('quiz-skip'); }
  function quizSkip() {
    const qz = state.quiz, def = state.def; if (!qz || qz.done || qz.locked) return;
    const q = qz.qs[qz.i], id = quizTargets(q).find((t) => def.parts && def.parts[t]);
    qz.results[qz.i] = 'skip'; qz.locked = true;
    qz.fb = { ok: false, text: `Answer: ${partName(def, id)}. Highlighted in 3D.` };
    if (boardReady() && id) { viewer.focus(id, motion()); qz.focused = true; }
    renderQuiz(); focusQuizButton('quiz-next');
  }

  function setLoading(on) { el.loader.classList.toggle('is-on', !!on); }
  function sceneError(msg) {
    el.error.hidden = !msg;
    el.error.textContent = msg || '';
    el.viewer.style.visibility = msg ? 'hidden' : '';
    el.stage.classList.toggle('no-3d', !!msg);
    if (msg) setLoading(false);
  }

  if (/Mac|iPhone|iPad/.test(navigator.platform || '')) { const k = $('kbd', el.zoomhint); if (k) k.textContent = '⌘'; }
  let wheelHints = 0, wheelHintAt = 0, wheelHintTimer = 0;
  function wheelHint() {
    const now = Date.now();
    if (el.zoomhint.classList.contains('is-on')) {
      clearTimeout(wheelHintTimer);
      wheelHintTimer = trackTimer(setTimeout(() => { if (!destroyed) el.zoomhint.classList.remove('is-on'); }, 1400));
      return;
    }
    if (wheelHints >= 3 || now - wheelHintAt < 6000) return;
    wheelHints++; wheelHintAt = now;
    el.zoomhint.classList.add('is-on');
    wheelHintTimer = trackTimer(setTimeout(() => { if (!destroyed) el.zoomhint.classList.remove('is-on'); }, 1800));
  }

  function relaxZoomLimit() {
    const c = viewer && viewer.controls;
    if (!c || !viewer.radius || typeof viewer._fitDistance !== 'function') return;
    const need = viewer._fitDistance(viewer.radius) * 1.35;
    if (Number.isFinite(need) && c.maxDistance < need) c.maxDistance = need;
  }

  let frameKey = '';
  function applyFrame() {
    if (destroyed || !viewer || typeof viewer.setFrame !== 'function') return;
    el.stage.style.setProperty('--dock-h', `${el.dock.offsetHeight}px`);
    const W = el.view.clientWidth, H = el.view.clientHeight;
    if (!W || !H) return;
    const box = el.view.getBoundingClientRect();
    if (state.assembling) return;
    const bottom = Math.max(0, Math.round(H - (el.dock.getBoundingClientRect().top - box.top) + 8));
    let f;
    if (mqNarrow.matches) f = { top: Math.round(el.head.getBoundingClientRect().bottom - box.top + 8), right: Math.round(W * 0.05), bottom, left: Math.round(W * 0.05) };
    else f = { top: 14, right: 14, bottom, left: Math.round(Math.min(el.info.getBoundingClientRect().right - box.left + 12, W * 0.4)) };
    const key = JSON.stringify(f);
    if (key === frameKey) return;
    frameKey = key;
    if (viewer.frame) { Object.assign(viewer.frame, f); relaxZoomLimit(); }
    viewer.setFrame(f);
    if (state.part && boardReady() && !state.quiz && !state.assembling) viewer.focus(state.part, false);
  }

  // Sequential zero-spike 3D board thumbnails (reused across Rail, Compare & Workbench palette, persisted in IndexedDB)
  async function startBoardThumbs() {
    if (thumbsStarted || destroyed || !viewer) return;
    thumbsStarted = true;
    await hydrateThumbCache();
    if (destroyed || !viewer) return;
    for (const d of BOARDS) {
      const cached = SHARED_THUMBS.get('board:' + d.id);
      if (cached) applyThumbToDom(d.id, cached);
    }
    const q = BOARDS.filter((d) => !SHARED_THUMBS.has('board:' + d.id));
    if (!q.length) return;
    const gapMs = isLowRamDevice() ? 300 : 160;
    const next = () => {
      if (destroyed || !viewer || !q.length) return;
      if (!viewerInView || state.assembling || viewer.dragging) {
        trackTimer(setTimeout(next, 600));
        return;
      }
      const d = q.shift();
      enqueue(async () => {
        if (destroyed || !viewer) return;
        try {
          const url = await viewer.thumbnail(d, { w: 180, h: 117, view: 'iso' });
          if (url && !destroyed) {
            setCachedThumb('board:' + d.id, url);
            applyThumbToDom(d.id, url);
          }
        } catch {}
      }).finally(() => {
        if (!destroyed && q.length) trackTimer(setTimeout(next, gapMs));
      });
    };
    trackTimer(setTimeout(next, 500));
  }

  function onBoardReady(def) {
    if (destroyed || !viewer) return;
    if (viewer.viewName && viewer.viewName !== state.view) {
      if (!VIEW_NAMES.includes(state.view)) state.view = 'iso';
      viewer.setView(state.view, false);
    }
    frameKey = '';
    applyFrame();
    buildMarkers();
    if (state.part) viewer.focus(state.part, motion());
    syncUI();
    startBoardThumbs();
  }

  function loadBoard(def) {
    if (!viewer || destroyed) return;
    setLoading(true);
    enqueue(async () => {
      if (destroyed || !viewer || def !== state.def) return;
      try {
        await viewer.show(def);
      } catch (err) {
        console.error(`[${SITE}] failed to build board "${def.id}"`, err);
        if (def === state.def && !destroyed) {
          state.ready = null; buildMarkers();
          sceneError(`Couldn’t build 3D model for ${def.name || def.id}. Datasheet & Compare below remain active.`);
        }
        return;
      }
      if (destroyed || !viewer) return;
      state.ready = def;
      if (def !== state.def) return;
      sceneError(null); setLoading(false);
      onBoardReady(def);
    });
  }

  function showBoard(index) {
    if (!BOARDS.length || destroyed) return;
    index = ((index % BOARDS.length) + BOARDS.length) % BOARDS.length;
    if (index === state.index) return;
    stopAssembly();
    if (state.quiz) exitQuiz();
    state.part = null;
    state.index = index;
    const def = state.def = BOARDS[index];
    state.view = 'iso';

    writeStore('rl.lastBoard', { id: def.id });
    applyAccent(def);
    renderHead(def);
    renderLesson(def);
    renderPartCard(); renderLegend(); renderQuizInfo();
    markers = []; el.markers.innerHTML = '';
    hideTip();
    updateRail(); updateCompare(); syncUI();
    if (viewer) loadBoard(def);
  }
  const stepBoard = (dir) => showBoard(state.index + dir);

  function toast(msg, ms = 2600) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = trackTimer(setTimeout(() => { if (!destroyed) el.toast.classList.remove('is-on'); }, ms));
  }

  function setAssembling(on) {
    on = !!on;
    if (state.assembling === on) return;
    state.assembling = on;
    hideTip(); hotPart(null);
    syncUI();
    if (!on) applyFrame();
  }

  async function startAssembly({ scroll = false } = {}) {
    if (scroll) scrollToSection(el.stage);
    const def = state.def;
    if (!def || state.assembling || asmBusy || !viewer || destroyed) return;
    asmBusy = true;
    try {
      if (!boardReady()) {
        await enqueue(() => viewer ? viewer.show(def) : Promise.resolve());
        if (destroyed || !viewer) return;
        state.ready = def;
        onBoardReady(def);
      }
      if (!asmModule) asmModule = await import('./core/assembly.js');
      if (destroyed || def !== state.def || !boardReady()) return;
      if (!asm) {
        asm = new asmModule.Assembly(viewer);
        asm.on('start', () => setAssembling(true));
        asm.on('stop', () => setAssembling(false));
        asm.on('done', (e) => {
          const id = state.def && state.def.id, sec = Number(e && e.seconds);
          if (id && sec > 0 && !(bestTime[id] > 0 && bestTime[id] <= sec)) {
            bestTime[id] = Math.round(sec); writeStore('boards.asm.best', bestTime);
          }
          renderQuizInfo();
        });
      }
      if (state.quiz) exitQuiz();
      if (state.part) closePart({ refocus: false });
      if (!VIEW_NAMES.includes(state.view)) state.view = 'iso';
      setAssembling(true);
      await asm.start(def);
      if (destroyed) { try { asm.stop(); } catch {} return; }
      if (!asm.active) setAssembling(false);
    } catch (err) {
      console.error(`[${SITE}] assembly failed to start`, err);
      try { if (asm && asm.active) asm.stop(); } catch {}
      setAssembling(false);
      toast('Assembly mode could not start.');
    } finally {
      asmBusy = false;
    }
  }

  function stopAssembly() {
    if (asm && asm.active) { try { asm.stop(); } catch {} }
    if (state.assembling) setAssembling(false);
  }

  function ensureLabMounted(initialBoardId) {
    if (labHandle || !el.labRoot || destroyed) return;
    try {
      labHandle = initLab(el.labRoot, { boards: BOARDS, initialBoardId });
      if (el.labNote) el.labNote.hidden = true;
    } catch (err) {
      console.warn(`[${SITE}] workbench failed to mount`, err);
      if (el.labNote && !el.labRoot.childElementCount) el.labNote.hidden = false;
    }
  }

  function openInLab() {
    const id = state.def && state.def.id;
    stopAssembly();
    setPage('workbench');
    if (id && labHandle) {
      window.dispatchEvent(new CustomEvent('lab:add-board', { detail: { id } }));
    }
  }

  function onClick(e) {
    const t = e.target instanceof Element ? e.target : null;
    if (!t || !rootEl.contains(t)) return;
    if (t.closest('#lab-root') || t.closest('#learn-root') || t.closest('#arena-root')) return;

    const pageBtn = t.closest('[data-page]');
    if (pageBtn) {
      e.preventDefault();
      setPage(pageBtn.dataset.page);
      return;
    }

    const viewBtn = t.closest('[data-view]');
    if (viewBtn && viewer) {
      if (state.assembling) return;
      if (state.part) closePart({ refocus: false });
      state.view = viewBtn.dataset.view;
      if (boardReady()) viewer.setView(state.view, motion());
      syncUI();
      return;
    }

    const act = t.closest('[data-action]');
    if (act) {
      if (act.disabled) return;
      switch (act.dataset.action) {
        case 'toggle-rotate': state.rotate = !state.rotate; syncUI(); break;
        case 'toggle-labels': state.labels = !state.labels; syncUI(); if (!state.labels && act.closest('#legend')) el.btnLabels.focus({ preventScroll: true }); break;
        case 'zoom-in': if (boardReady()) viewer.zoomStep(0.76); break;
        case 'zoom-out': if (boardReady()) viewer.zoomStep(1.3); break;
        case 'view-fit': if (boardReady()) viewer.resetView(); break;
        case 'quiz-toggle': if (state.quiz) exitQuiz(); else startQuiz(); break;
        case 'quiz-start': startQuiz({ scroll: true }); break;
        case 'quiz-restart': startQuiz(); break;
        case 'quiz-exit': exitQuiz(); el.btnQuiz.focus({ preventScroll: true }); break;
        case 'quiz-to-lesson': exitQuiz(); setPage('datasheet'); break;
        case 'quiz-hint': quizHint(); break;
        case 'quiz-skip': quizSkip(); break;
        case 'quiz-next': nextQuestion(); break;
        case 'part-prev': stepPart(-1); break;
        case 'part-next': stepPart(1); break;
        case 'part-close': closePart(); break;
        case 'copy-code': copyCode(act); break;
        case 'open-lab': openInLab(); break;
        case 'asm-toggle': if (state.assembling) stopAssembly(); else startAssembly(); break;
        case 'asm-start': startAssembly({ scroll: true }); break;
      }
      return;
    }

    const partBtn = t.closest('[data-part]');
    if (partBtn) {
      const from = partBtn.dataset.from;
      if (from !== 'lesson' && state.part === partBtn.dataset.part) { closePart(); return; }
      selectPart(partBtn.dataset.part, { focusCard: from === 'lesson', scroll: from === 'lesson' });
      return;
    }

    const boardBtn = t.closest('[data-board]');
    if (boardBtn) {
      const i = BOARDS.findIndex((b) => b.id === boardBtn.dataset.board);
      if (i >= 0) {
        showBoard(i);
        if (boardBtn.dataset.from === 'compare') setPage('boards');
      }
    }
  }

  function onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t && !rootEl.contains(t) && t !== document.body) return;
    if (t && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], pre, .table-wrap, #lab-root, #arena-root')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (BOARDS.length < 2 || state.assembling) return;
      const inRail = t && t.closest('#rail');
      e.preventDefault();
      stepBoard(e.key === 'ArrowRight' ? 1 : -1);
      if (inRail) { const card = $('.rcard[aria-current="true"]', el.railList); if (card) card.focus({ preventScroll: true }); }
    } else if (e.key === 'Escape') {
      if (state.assembling) return;
      if (state.quiz) exitQuiz(); else if (state.part) closePart();
    }
  }

  function initLegendHover() {
    const over = (e) => {
      const b = e.target instanceof Element ? e.target.closest('.legend__item, .marker__btn') : null;
      if (!b || state.part || state.quiz) return;
      hotPart(b.dataset.part, true);
      if (boardReady()) viewer.highlight(b.dataset.part);
    };
    const out = (e) => {
      const b = e.target instanceof Element ? e.target.closest('.legend__item, .marker__btn') : null;
      if (!b || state.part || state.quiz) return;
      hotPart(null);
      if (boardReady()) viewer.highlight(null);
    };
    for (const host of [el.legend, el.markers]) {
      host.addEventListener('pointerover', over); host.addEventListener('pointerout', out);
      host.addEventListener('focusin', over); host.addEventListener('focusout', out);
    }
    cleanups.push(() => {
      for (const host of [el.legend, el.markers]) {
        host.removeEventListener('pointerover', over); host.removeEventListener('pointerout', out);
        host.removeEventListener('focusin', over); host.removeEventListener('focusout', out);
      }
    });
  }

  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  cleanups.push(() => {
    document.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
  });

  if (!BOARDS.length) {
    setLoading(false);
    el.toolbar.hidden = true; el.rail.hidden = true;
    sceneError('No boards loaded.');
  } else {
    renderRail();
    renderCompare();
    initLegendHover();
    try {
      const lowMem = isLowRamDevice();
      viewer = new Viewer(el.viewer, { maxPixelRatio: lowMem ? 1.0 : 1.25, shadowSize: 512 });
    } catch (err) {
      console.error(`[${SITE}] 3D failed to start`, err);
      viewer = null;
      sceneError('3D WebGL could not start on this device. Datasheet and Spec Matrix remain active.');
      el.toolbar.hidden = true;
    }

    if (viewer) {
      viewer.on('loading', (on) => setLoading(on));
      viewer.on('hover', onHover);
      viewer.on('frame', updateMarkers);
      viewer.on('select', (e) => {
        if (!boardReady() || state.assembling) return;
        if (state.quiz) { if (e && e.id) quizAnswer(e.id); return; }
        if (e && e.id && state.def.parts && state.def.parts[e.id]) selectPart(e.id);
        else if (!e) closePart();
      });
      viewer.on('contextlost', () => {
        toast('Graphics memory busy — resetting 3D view…', 3200);
      });
      viewer.on('contextrestored', () => {
        if (state.def && !destroyed) loadBoard(state.def);
      });

      let down = null;
      const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
      const onMove = (e) => {
        if (!down) return;
        if (e.pointerType === 'mouse' && !e.buttons) { down = null; return; }
        if (state.view && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { state.view = null; syncUI(); }
      };
      const onUp = () => { down = null; };
      const onWheel = (e) => {
        hideTip();
        if (e.ctrlKey || e.metaKey) return;
        e.stopPropagation();
        wheelHint();
      };
      el.viewer.addEventListener('pointerdown', onDown);
      el.viewer.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      el.viewer.addEventListener('wheel', onWheel, { capture: true, passive: true });
      cleanups.push(() => {
        el.viewer.removeEventListener('pointerdown', onDown);
        el.viewer.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        el.viewer.removeEventListener('wheel', onWheel, true);
      });

      const onResized = () => { applyFrame(); updateMarkers(); };
      if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(onResized);
        ro.observe(el.view);
        cleanups.push(() => ro.disconnect());
      } else {
        window.addEventListener('resize', onResized);
        cleanups.push(() => window.removeEventListener('resize', onResized));
      }
    }

    setPage('boards');

    const saved = readStore('rl.lastBoard');
    let start = opts.initialBoardId ? BOARDS.findIndex((b) => b.id === opts.initialBoardId) : -1;
    if (start < 0 && saved && saved.id) start = BOARDS.findIndex((b) => b.id === saved.id);
    showBoard(start < 0 ? 0 : start);
    updateRail('auto');

    const onReduce = () => { if (mqReduce.matches && state.rotate) { state.rotate = false; syncUI(); } };
    const onNarrow = () => { applyFrame(); };
    if (mqReduce.addEventListener) {
      mqReduce.addEventListener('change', onReduce);
      cleanups.push(() => mqReduce.removeEventListener('change', onReduce));
    }
    if (mqNarrow.addEventListener) {
      mqNarrow.addEventListener('change', onNarrow);
      cleanups.push(() => mqNarrow.removeEventListener('change', onNarrow));
    }
  }

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const id of timers) clearTimeout(id);
      timers.clear();
      try { if (state.quiz && state.quiz.timer) clearTimeout(state.quiz.timer); } catch {}
      stopAssembly();
      if (asm && typeof asm.dispose === 'function') { try { asm.dispose(); } catch {} }
      asm = null;
      if (learnHandle && typeof learnHandle.dispose === 'function') { try { learnHandle.dispose(); } catch {} }
      learnHandle = null;
      if (arenaHandle && typeof arenaHandle.dispose === 'function') { try { arenaHandle.dispose(); } catch {} }
      arenaHandle = null;
      if (labHandle && typeof labHandle.dispose === 'function') { try { labHandle.dispose(); } catch {} }
      labHandle = null;
      for (const fn of cleanups) { try { fn(); } catch {} }
      cleanups.length = 0;
      if (viewer && typeof viewer.dispose === 'function') { try { viewer.dispose(); } catch {} }
      viewer = null;
      rootEl.innerHTML = '';
      rootEl.classList.remove('rl-root');
    },
  };
}
