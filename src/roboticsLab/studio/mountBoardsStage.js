// Interactive 2D Boards Stage (Split Workbench Layout: Controller Rail + 2D PCB Canvas + Inspector / Quiz / Kit Disassemble).
// Uses zero WebGL contexts and renders crisp 2D PCB models + 2D miniatures directly via Canvas.
import { Board2DViewer, renderBoard2DThumb } from '../core/board2d.js';
import { BOARDS as RAW_BOARDS } from '../boards/index.js';
import { hydrateThumbCache, setCachedThumb, SHARED_THUMBS } from '../core/thumbCache.js';

const BOARDS = (Array.isArray(RAW_BOARDS) ? RAW_BOARDS : []).filter((d) => d && d.id);
const SITE = 'Robotics Lab';

const STAGE_HTML = `
<svg class="sprite" aria-hidden="true" focusable="false" width="0" height="0">
  <defs>
    <symbol id="i-chip" viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="2"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/></symbol>
    <symbol id="i-rotate" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.5h-4.5"/></symbol>
    <symbol id="i-labels" viewBox="0 0 24 24"><path d="M4 6.5h9.2l6.8 5.5-6.8 5.5H4z"/><circle cx="8.2" cy="12" r="1.3" fill="currentColor" stroke="none"/></symbol>
    <symbol id="i-target" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></symbol>
    <symbol id="i-assemble" viewBox="0 0 24 24"><rect x="7" y="3.2" width="10" height="6.6" rx="1.4"/><path d="M12 12.4v4.4M9.7 14.7l2.3 2.3 2.3-2.3"/><path d="M3.5 20.6h17"/><path d="M7.5 20.6v-1.8M16.5 20.6v-1.8"/></symbol>
    <symbol id="i-lab" viewBox="0 0 24 24"><path d="M9.5 3.5h5M10.5 3.5v5.3l-4.9 8.8a1.9 1.9 0 0 0 1.7 2.9h9.4a1.9 1.9 0 0 0 1.7-2.9l-4.9-8.8V3.5"/><path d="M8.1 15h7.8"/></symbol>
    <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
    <symbol id="i-left" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></symbol>
    <symbol id="i-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
    <symbol id="i-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></symbol>
    <symbol id="i-bulb" viewBox="0 0 24 24"><path d="M9.3 17.5h5.4M10.3 20.5h3.4"/><path d="M12 3.5a6 6 0 0 0-3.6 10.8c.5.4.8 1 .9 1.7h5.4c.1-.7.4-1.3.9-1.7A6 6 0 0 0 12 3.5z"/></symbol>
    <symbol id="i-board" viewBox="0 0 64 44"><rect x="6" y="8" width="52" height="28" rx="3"/><rect x="26" y="15" width="14" height="14" rx="1.5"/><path d="M12 13h8M12 31h8M46 13h6M46 31h6M12 22h6"/><circle cx="50" cy="22" r="2"/></symbol>
  </defs>
</svg>

<section class="stage stage--split" id="sec-stage" aria-label="Interactive 2D board inspector">
  <!-- LEFT: Controller Board Selector Rail -->
  <aside class="boards-rail-pane" aria-label="Controller options">
    <div class="boards-rail-pane__head">
      <span class="kicker">Controllers</span>
      <span class="boards-rail-pane__count" id="rail-count">08</span>
    </div>
    <nav class="rail" id="rail" aria-label="Select hardware board">
      <ul class="rail__list" id="rail-list"></ul>
    </nav>
  </aside>

  <!-- CENTER: Top Toolbar + Uncluttered 2D PCB Viewport -->
  <div class="boards-canvas-pane">
    <div class="toolbar boards-toolbar" id="toolbar" role="toolbar" aria-label="2D Board Controls">
      <div class="seg" role="group" aria-label="Board side">
        <button type="button" class="seg__btn" data-view="top" aria-pressed="true">Top</button>
        <button type="button" class="seg__btn" data-view="bottom" aria-pressed="false">Bottom</button>
        <button type="button" class="seg__btn" data-view="both" aria-pressed="false">Both</button>
      </div>
      <span class="toolbar__sep" aria-hidden="true"></span>
      <div class="seg toolbar__zoom" role="group" aria-label="Zoom">
        <button type="button" class="seg__btn" data-action="zoom-in" aria-label="Zoom in">+</button>
        <button type="button" class="seg__btn" data-action="zoom-out" aria-label="Zoom out">−</button>
        <button type="button" class="seg__btn" data-action="view-fit" aria-label="Fit board">Fit</button>
      </div>
      <span class="toolbar__sep" aria-hidden="true"></span>
      <div class="toolbar__group">
        <button type="button" class="tgl" id="btn-rotate" data-action="rotate-90" aria-pressed="false" title="Rotate 90 degrees">
          <svg class="ico" aria-hidden="true"><use href="#i-rotate"/></svg><span>90°</span>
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

    <div class="stage__view" id="view">
      <div class="viewer" id="viewer"></div>
      <div class="markers" id="markers" hidden></div>
      <div class="tip" id="tip" role="tooltip" aria-hidden="true"></div>
      <div class="loader" id="loader" role="status" aria-live="polite">
        <span class="loader__ring" aria-hidden="true"></span>
        <span class="loader__text">Drawing 2D PCB…</span>
      </div>
      <p class="toast" id="zoomhint" aria-hidden="true">Pinch or tap + / − to zoom · Drag to pan</p>
      <p class="toast toast--low" id="toast" role="status" aria-live="polite"></p>
      <p class="scene__error" id="scene-error" hidden></p>
    </div>
  </div>

  <!-- RIGHT: Dedicated Board Inspector, Part Detail, Parts List, Quiz, and 2D Assembly Checklist -->
  <div class="info boards-info-pane" id="info">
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
      <p class="head__intro" id="head-intro">Hover or tap pins for signal specs, tap any component on the 2D PCB, or flip Top / Bottom copper layers.</p>
    </div>

    <aside class="sub frost legend" id="legend" aria-label="Part labels" hidden></aside>
    <aside class="sub frost partcard" id="partcard" aria-label="Board part" tabindex="-1" hidden></aside>
    <div class="sub frost quiz" id="quizpanel" role="group" aria-label="Find the part quiz" tabindex="-1" hidden></div>
    <aside class="sub frost asm2d" id="asmpanel" aria-label="2D Kit Assembly" tabindex="-1" hidden></aside>
  </div>
</section>
`;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const icon = (name, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const list = (v) => (Array.isArray(v) ? v.filter((x) => x != null && x !== '') : []);
const safeColor = (hex) => {
  const clean = String(hex || '').trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean) ? clean : '#e84422';
};
const KIND = {
  pwr: 'power', gnd: 'ground', dig: 'digital', ana: 'analog', com: 'bus', ctl: 'control', nc: 'not connected',
};
const LEVELS = { beginner: 1, intermediate: 2, advanced: 3 };
const VIEW_NAMES = ['top', 'bottom', 'both'];
const pad2 = (n) => String(n).padStart(2, '0');
const metaLine = (def) => [def.maker, def.year].filter((v) => v != null && v !== '').join(' · ');
const mmss = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function readStore(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { return {}; }
}
function writeStore(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export function mountBoardsStage(rootEl, opts = {}) {
  if (!rootEl) {
    return {
      setBoardId() {},
      selectPart() {},
      startQuiz() {},
      startAssembly() {},
      destroy() {},
    };
  }

  rootEl.classList.add('rl-root');
  rootEl.innerHTML = STAGE_HTML;

  const $ = (sel, root = rootEl) => root.querySelector(sel);
  const $$ = (sel, root = rootEl) => Array.from(root.querySelectorAll(sel));
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  let destroyed = false;
  const cleanups = [];
  const timers = new Set();
  const trackTimer = (id) => { timers.add(id); return id; };

  const el = {
    stage: $('#sec-stage'), view: $('#view'), viewer: $('#viewer'), markers: $('#markers'), tip: $('#tip'),
    loader: $('#loader'), error: $('#scene-error'), zoomhint: $('#zoomhint'), toast: $('#toast'),
    info: $('#info'), head: $('#head'), meta: $('#head-meta'), count: $('#head-count'), name: $('#head-name'),
    tagline: $('#head-tagline'), level: $('#head-level'), intro: $('#head-intro'),
    partcard: $('#partcard'), legend: $('#legend'), quiz: $('#quizpanel'), asmpanel: $('#asmpanel'),
    toolbar: $('#toolbar'), rail: $('#rail'), railList: $('#rail-list'), railCount: $('#rail-count'),
    btnRotate: $('#btn-rotate'), btnLabels: $('#btn-labels'), btnQuiz: $('#btn-quiz'),
    btnAsm: $('#btn-asm'), btnAsmLabel: $('#btn-asm-label'),
  };

  const state = {
    index: -1,
    def: null,
    ready: null,
    part: null,
    pendingPart: opts.initialPartId || null,
    pendingAction: opts.initialAction || null,
    labels: false,
    view: 'top',
    quiz: null,
    assembling: false,
  };

  let viewer = null;
  let markers = [];
  let legendRowMap = new Map();
  const best = readStore('boards.quiz.best');
  const bestTime = readStore('boards.asm.best');
  let tipKey = '';
  let toastTimer = 0;
  let asmClockTimer = 0;
  let asmSnap = null;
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

  function applyBoardMeta(def) {
    rootEl.style.setProperty('--board-accent', safeColor(def.accent));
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
    if (!url || !el.railList) return;
    const host = el.railList.querySelector(`.rcard[data-board="${id}"] .rcard__thumb`);
    if (!host) return;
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

  function renderRail() {
    if (el.railCount) el.railCount.textContent = pad2(BOARDS.length);
    el.railList.innerHTML = BOARDS.map((d) => {
      const cached = SHARED_THUMBS.get('board2d:' + d.id);
      const logicBadge = d.compare?.logic || '';
      const mcuShort = d.compare?.mcu ? String(d.compare.mcu).split(' ')[0] : '';
      const metaText = [logicBadge, mcuShort].filter(Boolean).join(' · ');
      return `
        <li class="rail__item">
          <button type="button" class="rcard" data-board="${esc(d.id)}" aria-current="false" style="--card-accent:${safeColor(d.accent)}">
            <span class="rcard__thumb ${cached ? 'has-thumb' : 'is-skel'}" aria-hidden="true">${cached ? `<img src="${cached}" alt="">` : '<svg class="ico" viewBox="0 0 64 44"><use href="#i-board"/></svg>'}</span>
            <span class="rcard__meta">
              <span class="rcard__name">${esc(d.name || d.id)}</span>
              ${metaText ? `<span class="rcard__sub">${esc(metaText)}</span>` : ''}
            </span>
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
        <span class="hint">Drag to pan,<br>pinch to zoom</span>
      </div>`;
  }

  function renderLegend() {
    const def = state.def; if (!def) { el.legend.innerHTML = ''; legendRowMap = new Map(); return; }
    const order = partOrder(def);
    el.legend.innerHTML = `
      <div class="panel__top">
        <span class="kicker">2D Parts · ${order.length}</span>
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
        : 'Review the Parts list in Datasheet and retry.';
      el.quiz.innerHTML = `
        <div class="panel__top"><span class="kicker">Quiz Result · ${esc(def.name || def.id)}</span>${close}</div>
        <p class="quiz__big" role="status">${qz.score}<span>/ ${total}</span></p>
        <p class="quiz__verdict">${verdict}</p>
        ${progress}
        <p class="quiz__legend"><span><i style="background:var(--ok)"></i>first try</span><span><i style="background:#eab308"></i>retried</span><span><i style="background:var(--bad)"></i>skipped</span></p>
        <div class="quiz__foot">
          <button type="button" class="btn btn--sm btn--accent" data-action="quiz-restart">Retry Quiz</button>
          <button type="button" class="btn btn--sm btn--ghost" data-action="quiz-to-lesson">Open Datasheet</button>
        </div>`;
      return;
    }
    const q = qz.qs[qz.i];
    const last = qz.i === total - 1;
    const fb = qz.fb ? `<p class="quiz__fb ${qz.fb.ok ? 'is-ok' : 'is-bad'}">${icon(qz.fb.ok ? 'check' : 'x')}<span>${esc(qz.fb.text)}</span></p>` : '';
    const hint = qz.hinted && !qz.locked ? `<p class="quiz__hint">${icon('bulb')}<span>${esc(q.hint || 'Inspect silkscreen markings near the headers.')}</span></p>` : '';
    const idle = !qz.fb && !qz.hinted ? '<p class="quiz__idle">Tap the matching part on the 2D PCB.</p>' : '';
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

  function renderAssemblyPanel() {
    if (!state.assembling || !asmSnap) {
      el.asmpanel.innerHTML = '';
      return;
    }
    const snap = asmSnap;
    const pct = snap.total ? Math.round((snap.soldered / snap.total) * 100) : 0;
    const done = snap.phase === 'done';
    const focusPiece = snap.carried || snap.next;

    if (done) {
      el.asmpanel.innerHTML = `
        <div class="panel__top">
          <span class="kicker">Kit Assembled</span>
          <button type="button" class="iconbtn" data-action="asm-toggle" aria-label="Exit assembly">${icon('x')}</button>
        </div>
        <h3 class="partcard__name">Board Powered On!</h3>
        <p class="partcard__text">All ${snap.total} components placed &amp; soldered in <b>${mmss(snap.seconds)}</b> · ${snap.hints} hint(s) · ${snap.misses} miss(es).</p>
        <div class="asm2d__actions">
          <button type="button" class="btn btn--sm btn--accent" data-action="asm-restart">Build Again</button>
          <button type="button" class="btn btn--sm btn--ghost" data-action="asm-toggle">Done</button>
        </div>`;
      return;
    }

    el.asmpanel.innerHTML = `
      <div class="panel__top">
        <span class="kicker">2D Kit Solder</span>
        <span class="panel__count">${snap.soldered} / ${snap.total} · ${mmss(snap.seconds)}</span>
        <button type="button" class="iconbtn" data-action="asm-toggle" aria-label="Exit assembly">${icon('x')}</button>
      </div>
      <div class="asm2d__bar"><span style="width:${pct}%"></span></div>
      <p class="asm2d__instr">
        ${snap.carried
          ? `Holding <b>${esc(snap.carried.label)}</b> — tap its footprint on the 2D PCB and hold briefly to solder.`
          : focusPiece
            ? `Pick <b>${esc(focusPiece.label)}</b> from the kit tray below, then tap its PCB outline.`
            : 'All parts soldered!'}
      </p>
      <div class="asm2d__actions">
        <button type="button" class="btn btn--sm btn--ghost" data-action="asm-hint">Hint</button>
        <button type="button" class="btn btn--sm btn--accent" data-action="asm-auto">Solder Next</button>
        <button type="button" class="btn btn--sm btn--ghost" data-action="asm-challenge" aria-pressed="${snap.challenge ? 'true' : 'false'}">${snap.challenge ? 'Guided: Off' : 'Guided: On'}</button>
        <button type="button" class="btn btn--sm btn--ghost" data-action="asm-restart">Reset</button>
      </div>
      <ol class="asm2d__list">
        ${snap.pieces.map((p) => {
          const isCur = snap.carried === p || (!snap.carried && snap.next === p);
          const stLabel = p.state === 'soldered' ? 'Done' : p.state === 'tacked' ? 'Solder' : isCur ? 'Next' : 'Tray';
          return `<li class="asm2d__row is-${p.state}${isCur ? ' is-cur' : ''}"><span class="asm2d__dot"></span><span class="asm2d__lbl">${esc(p.label)}</span><span class="asm2d__st">${stLabel}</span></li>`;
        }).join('')}
      </ol>`;
  }

  function syncUI() {
    const asmOn = state.assembling;
    const inQuiz = !!state.quiz && !asmOn;
    const hasPart = !!state.part && !inQuiz && !asmOn;
    const labelsOn = state.labels && !inQuiz && !asmOn;
    const legendOn = labelsOn && !hasPart;

    el.head.hidden = asmOn;
    el.asmpanel.hidden = !asmOn;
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
    el.btnLabels.setAttribute('aria-pressed', String(state.labels));
    el.btnLabels.disabled = inQuiz || asmOn;
    el.btnQuiz.setAttribute('aria-pressed', String(inQuiz));
    el.btnQuiz.disabled = asmOn || !(state.def && quizQuestions(state.def).length);
    for (const b of $$('[data-view]', el.toolbar)) b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
    for (const m of markers) m.el.classList.toggle('is-active', hasPart && m.id === state.part);

    if (labelsOn) updateMarkers();
    if (!labelsOn || inQuiz || asmOn) hideTip();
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
        if (row) { row.classList.toggle('is-far', !vis); row.title = vis ? '' : 'Switch to Bottom or Both view'; }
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
      showTip(`part:${e.id}`, `<div>${esc(def.parts[e.id].name || e.id)}</div>${state.part === e.id ? '' : '<div class="tip__more">tap for details</div>'}`, e.x, e.y);
      hotPart(e.id);
      return;
    }
    hideTip(); hotPart(null);
  }

  const boardReady = () => !!viewer && state.ready === state.def;

  function selectPart(id, { focusCard = false } = {}) {
    const def = state.def;
    if (!def || !def.parts || !def.parts[id]) return;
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

  function startQuiz() {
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
        if (typeof opts.onScoresChange === 'function') opts.onScoresChange();
      }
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
      qz.timer = trackTimer(setTimeout(nextQuestion, 1800));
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
    qz.fb = { ok: false, text: `Answer: ${partName(def, id)}. Highlighted in 2D.` };
    if (boardReady() && id) { viewer.focus(id, motion()); qz.focused = true; }
    renderQuiz(); focusQuizButton('quiz-next');
  }

  function setLoading(on) { el.loader.classList.toggle('is-on', !!on); }
  function sceneError(msg) {
    el.error.hidden = !msg;
    el.error.textContent = msg || '';
    el.viewer.style.visibility = msg ? 'hidden' : '';
    if (msg) setLoading(false);
  }

  function toast(msg, ms = 2600) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = trackTimer(setTimeout(() => { if (!destroyed) el.toast.classList.remove('is-on'); }, ms));
  }

  async function startBoardThumbs() {
    if (destroyed) return;
    await hydrateThumbCache();
    if (destroyed) return;
    for (const d of BOARDS) {
      const key = 'board2d:' + d.id;
      let url = SHARED_THUMBS.get(key);
      if (!url) {
        try {
          url = renderBoard2DThumb(d, 180, 117);
          if (url) {
            setCachedThumb(key, url);
            setCachedThumb('board:' + d.id, url);
          }
        } catch {}
      }
      if (url && !destroyed) applyThumbToDom(d.id, url);
    }
  }

  function onBoardReady(def) {
    if (destroyed || !viewer) return;
    if (viewer.viewName && viewer.viewName !== state.view) {
      if (!VIEW_NAMES.includes(state.view)) state.view = 'top';
      viewer.setView(state.view, false);
    }
    buildMarkers();
    if (state.pendingPart && def.parts && def.parts[state.pendingPart]) {
      const targetPart = state.pendingPart;
      state.pendingPart = null;
      selectPart(targetPart);
    } else if (state.part) {
      viewer.focus(state.part, motion());
    }
    if (state.pendingAction === 'quiz') {
      state.pendingAction = null;
      startQuiz();
    } else if (state.pendingAction === 'assembly') {
      state.pendingAction = null;
      startAssembly();
    }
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
        console.error(`[${SITE}] failed to build 2D board "${def.id}"`, err);
        if (def === state.def && !destroyed) {
          state.ready = null; buildMarkers();
          sceneError(`Couldn’t draw 2D PCB for ${def.name || def.id}. Datasheet & Compare remain active.`);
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

  function showBoard(index, { notify = true } = {}) {
    if (!BOARDS.length || destroyed) return;
    index = ((index % BOARDS.length) + BOARDS.length) % BOARDS.length;
    if (index === state.index) return;
    stopAssembly();
    if (state.quiz) exitQuiz();
    state.part = null;
    state.index = index;
    const def = state.def = BOARDS[index];
    state.view = 'top';

    writeStore('rl.lastBoard', { id: def.id });
    applyBoardMeta(def);
    renderHead(def);
    renderPartCard(); renderLegend();
    markers = []; el.markers.innerHTML = '';
    hideTip();
    updateRail(); syncUI();
    if (notify && typeof opts.onBoardChange === 'function') opts.onBoardChange(def.id);
    if (viewer) loadBoard(def);
  }
  const stepBoard = (dir) => showBoard(state.index + dir);

  function setAssembling(on) {
    on = !!on;
    if (state.assembling === on) return;
    state.assembling = on;
    clearInterval(asmClockTimer);
    if (on) {
      asmClockTimer = trackTimer(setInterval(() => {
        if (!destroyed && state.assembling && viewer) {
          asmSnap = viewer._asmSnapshot();
          const countEl = el.asmpanel.querySelector('.panel__count');
          if (countEl && asmSnap) countEl.textContent = `${asmSnap.soldered} / ${asmSnap.total} · ${mmss(asmSnap.seconds)}`;
        }
      }, 400));
    }
    hideTip(); hotPart(null);
    renderAssemblyPanel();
    syncUI();
  }

  async function startAssembly() {
    const def = state.def;
    if (!def || state.assembling || !viewer || destroyed) return;
    if (!boardReady()) {
      await enqueue(() => viewer ? viewer.show(def) : Promise.resolve());
      if (destroyed || !viewer) return;
      state.ready = def;
      onBoardReady(def);
    }
    if (state.quiz) exitQuiz();
    if (state.part) closePart({ refocus: false });
    viewer.startAssembly(def);
    asmSnap = viewer._asmSnapshot();
    setAssembling(true);
  }

  function stopAssembly() {
    if (viewer && viewer.asm && viewer.asm.active) {
      viewer.stopAssembly();
    }
    if (state.assembling) setAssembling(false);
  }

  function onClick(e) {
    const t = e.target instanceof Element ? e.target : null;
    if (!t || !rootEl.contains(t)) return;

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
        case 'rotate-90': if (boardReady() && !state.assembling) viewer.rotate90(); break;
        case 'toggle-labels': state.labels = !state.labels; syncUI(); if (!state.labels && act.closest('#legend')) el.btnLabels.focus({ preventScroll: true }); break;
        case 'zoom-in': if (boardReady()) viewer.zoomStep(0.76); break;
        case 'zoom-out': if (boardReady()) viewer.zoomStep(1.3); break;
        case 'view-fit': if (boardReady()) viewer.resetView(); break;
        case 'quiz-toggle': if (state.quiz) exitQuiz(); else startQuiz(); break;
        case 'quiz-restart': startQuiz(); break;
        case 'quiz-exit': exitQuiz(); el.btnQuiz.focus({ preventScroll: true }); break;
        case 'quiz-to-lesson': exitQuiz(); if (typeof opts.onOpenDatasheet === 'function') opts.onOpenDatasheet(); break;
        case 'quiz-hint': quizHint(); break;
        case 'quiz-skip': quizSkip(); break;
        case 'quiz-next': nextQuestion(); break;
        case 'part-prev': stepPart(-1); break;
        case 'part-next': stepPart(1); break;
        case 'part-close': closePart(); break;
        case 'open-lab': stopAssembly(); if (typeof opts.onOpenWorkbench === 'function' && state.def) opts.onOpenWorkbench(state.def.id); break;
        case 'asm-toggle': if (state.assembling) stopAssembly(); else startAssembly(); break;
        case 'asm-hint': if (viewer && state.assembling) viewer.pickNextAssemblyHint(); break;
        case 'asm-auto': if (viewer && state.assembling) viewer.autoSolderNext(); break;
        case 'asm-restart': if (viewer && state.assembling) { viewer.restartAssembly(); asmSnap = viewer._asmSnapshot(); renderAssemblyPanel(); } break;
        case 'asm-challenge': if (viewer && state.assembling) { viewer.setAssemblyChallenge(!viewer.asm.challenge); asmSnap = viewer._asmSnapshot(); renderAssemblyPanel(); } break;
      }
      return;
    }

    const partBtn = t.closest('[data-part]');
    if (partBtn) {
      if (state.part === partBtn.dataset.part) { closePart(); return; }
      selectPart(partBtn.dataset.part);
      return;
    }

    const boardBtn = t.closest('[data-board]');
    if (boardBtn) {
      const i = BOARDS.findIndex((b) => b.id === boardBtn.dataset.board);
      if (i >= 0) showBoard(i);
    }
  }

  function onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t && !rootEl.contains(t) && t !== document.body) return;
    if (t && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], pre')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (BOARDS.length < 2 || state.assembling) return;
      const inRail = t && t.closest('#rail');
      e.preventDefault();
      stepBoard(e.key === 'ArrowRight' ? 1 : -1);
      if (inRail) { const card = $('.rcard[aria-current="true"]', el.railList); if (card) card.focus({ preventScroll: true }); }
    } else if (e.key === 'Escape') {
      if (state.assembling) { stopAssembly(); return; }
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

  rootEl.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  cleanups.push(() => {
    rootEl.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
  });

  if (!BOARDS.length) {
    setLoading(false);
    el.toolbar.hidden = true; el.rail.hidden = true;
    sceneError('No boards loaded.');
  } else {
    renderRail();
    initLegendHover();
    try {
      viewer = new Board2DViewer(el.viewer);
    } catch (err) {
      console.error(`[${SITE}] 2D canvas failed to start`, err);
      viewer = null;
      sceneError('2D canvas could not start on this device. Datasheet & Spec Matrix remain active.');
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
      viewer.on('asm:update', (snap) => {
        asmSnap = snap;
        renderAssemblyPanel();
      });
      viewer.on('asm:toast', (msg) => toast(msg, 2200));
      viewer.on('asm:done', (e) => {
        asmSnap = viewer._asmSnapshot();
        renderAssemblyPanel();
        const id = state.def && state.def.id, sec = Number(e && e.seconds);
        if (id && sec > 0 && !(bestTime[id] > 0 && bestTime[id] <= sec)) {
          bestTime[id] = Math.round(sec); writeStore('boards.asm.best', bestTime);
          if (typeof opts.onScoresChange === 'function') opts.onScoresChange();
        }
      });

      const onResized = () => updateMarkers();
      if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(onResized);
        ro.observe(el.view);
        cleanups.push(() => ro.disconnect());
      } else {
        window.addEventListener('resize', onResized);
        cleanups.push(() => window.removeEventListener('resize', onResized));
      }
    }

    const saved = readStore('rl.lastBoard');
    let start = opts.initialBoardId ? BOARDS.findIndex((b) => b.id === opts.initialBoardId) : -1;
    if (start < 0 && saved && saved.id) start = BOARDS.findIndex((b) => b.id === saved.id);
    showBoard(start < 0 ? 0 : start, { notify: false });
    updateRail('auto');
  }

  return {
    setBoardId(id) {
      if (destroyed) return;
      const i = BOARDS.findIndex((b) => b.id === id);
      if (i >= 0 && i !== state.index) showBoard(i, { notify: false });
    },
    selectPart(id) {
      if (destroyed) return;
      if (boardReady()) selectPart(id);
      else state.pendingPart = id;
    },
    startQuiz() {
      if (destroyed) return;
      if (boardReady()) startQuiz();
      else state.pendingAction = 'quiz';
    },
    startAssembly() {
      if (destroyed) return;
      if (boardReady()) startAssembly();
      else state.pendingAction = 'assembly';
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const id of timers) { clearTimeout(id); clearInterval(id); }
      timers.clear();
      try { if (state.quiz && state.quiz.timer) clearTimeout(state.quiz.timer); } catch {}
      stopAssembly();
      for (const fn of cleanups) { try { fn(); } catch {} }
      cleanups.length = 0;
      if (viewer && typeof viewer.dispose === 'function') { try { viewer.dispose(); } catch {} }
      viewer = null;
      rootEl.innerHTML = '';
      rootEl.classList.remove('rl-root');
    },
  };
}
