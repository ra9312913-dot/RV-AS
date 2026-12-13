import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Check,
  Copy,
  Crosshair,
  FlaskConical,
  Lightbulb,
  MousePointer,
  Wrench,
} from 'lucide-react';
import type { BoardDefinition } from './RoboticsStudioViewport';
import { STUDIO_BOARDS } from './studioData';
import { hydrateThumbCache, setCachedThumb, SHARED_THUMBS } from '../core/thumbCache.js';
import { renderBoard2DThumb } from '../core/board2d.js';

const COMPARE_COLS: [keyof BoardDefinition['compare'], string][] = [
  ['mcu', 'MCU'],
  ['clock', 'Clock'],
  ['flash', 'Flash'],
  ['ram', 'RAM'],
  ['gpio', 'GPIO'],
  ['analog', 'Analog in'],
  ['wireless', 'Wireless'],
  ['logic', 'Logic'],
];

const KEY_NUMBERS: [keyof BoardDefinition['compare'], string][] = [
  ['clock', 'Clock'],
  ['flash', 'Flash'],
  ['ram', 'RAM'],
  ['gpio', 'GPIO pins'],
  ['logic', 'Logic'],
];

const KIND_LEGEND: [string, string][] = [
  ['pwr', 'Power'],
  ['gnd', 'Ground'],
  ['dig', 'Digital'],
  ['ana', 'Analog'],
  ['com', 'Buses: UART, I²C, SPI'],
  ['ctl', 'Control: RESET, EN, BOOT'],
  ['nc', 'Not connected'],
];

const words = (s: string) => new Set(s.trim().split(/\s+/));
const KW_CPP = words(`void int long short char bool boolean byte word float double unsigned signed const static volatile extern inline
  if else for while do switch case default break continue return goto struct class enum union typedef public private protected
  new delete sizeof true false nullptr NULL auto namespace using template typename this String
  uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t size_t`);
const KW_PY = words(`def class import from as if elif else for while in not and or return pass break continue True False None
  try except finally with lambda global nonlocal yield raise del is async await assert`);
const CONSTS = words('HIGH LOW INPUT OUTPUT INPUT_PULLUP INPUT_PULLDOWN LED_BUILTIN A0 A1 A2 A3 A4 A5 A6 A7');
const NUM_RE = String.raw`\b(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[uUlLfF]*)\b`;
const RE_CPP = new RegExp(String.raw`(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(${NUM_RE})|(#[ \t]*[A-Za-z_]\w*|[A-Za-z_]\w*)`, 'g');
const RE_PY = new RegExp(String.raw`(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(${NUM_RE})|([A-Za-z_]\w*)`, 'g');

interface CodeSpan {
  cls: string | null;
  text: string;
}

function tokenizeCodeLines(src: string, lang?: string): CodeSpan[][] {
  const py = /^(py|python|micropython|circuitpython)/i.test(lang || '');
  const re = py ? RE_PY : RE_CPP;
  const kw = py ? KW_PY : KW_CPP;
  const clean = String(src || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/^\n+|\s+$/g, '');

  const tokens: CodeSpan[] = [];
  let last = 0;
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    if (m.index > last) tokens.push({ cls: null, text: clean.slice(last, m.index) });
    const tok = m[0];
    if (m[1] !== undefined) tokens.push({ cls: 'com', text: tok });
    else if (m[2] !== undefined) tokens.push({ cls: 'str', text: tok });
    else if (m[3] !== undefined) tokens.push({ cls: 'num', text: tok });
    else if (tok[0] === '#') tokens.push({ cls: 'pre', text: tok });
    else if (kw.has(tok)) tokens.push({ cls: 'kw', text: tok });
    else if (!py && CONSTS.has(tok)) tokens.push({ cls: 'num', text: tok });
    else if (/^[ \t]*\($/.test(clean.slice(re.lastIndex).match(/^[ \t]*.?/)?.[0] || '')) {
      tokens.push({ cls: 'fn', text: tok });
    } else {
      tokens.push({ cls: null, text: tok });
    }
    last = re.lastIndex;
  }
  if (last < clean.length) tokens.push({ cls: null, text: clean.slice(last) });

  const lines: CodeSpan[][] = [[]];
  for (const span of tokens) {
    const parts = span.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) lines.push([]);
      if (parts[i]) lines[lines.length - 1].push({ cls: span.cls, text: parts[i] });
    }
  }
  return lines;
}

function readStore<T>(key: string): Record<string, T> {
  try {
    return (JSON.parse(localStorage.getItem(key) || '{}') as Record<string, T>) || {};
  } catch {
    return {};
  }
}

function clockStr(sec: number): string {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatLang(lang?: string): string {
  const l = String(lang || '');
  if (/^(micropython|upy)/i.test(l)) return 'MicroPython';
  if (/^py/i.test(l)) return 'Python';
  if (/^(cpp|c\+\+|c|ino|arduino)$/i.test(l)) return 'Arduino C++';
  return l;
}

function safeAccent(hex?: string): string {
  const clean = String(hex || '').trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean) ? clean : '#e84422';
}

interface BoardsDatasheetViewProps {
  board: BoardDefinition;
  onInspectPartIn3D: (partId: string) => void;
  onStartQuiz: () => void;
  onStartAssembly: () => void;
  onOpenWorkbench: (boardId: string) => void;
}

export const BoardsDatasheetView: React.FC<BoardsDatasheetViewProps> = ({
  board,
  onInspectPartIn3D,
  onStartQuiz,
  onStartAssembly,
  onOpenWorkbench,
}) => {
  const [copied, setCopied] = useState(false);

  const metaLine = [board.maker, board.year].filter(Boolean).join(' · ');
  const quizBestMap = useMemo(
    () => readStore<{ score?: number; total?: number }>('boards.quiz.best'),
    [board.id]
  );
  const asmBestMap = useMemo(() => readStore<number>('boards.asm.best'), [board.id]);

  const quizCount = useMemo(
    () =>
      Array.isArray(board.quiz)
        ? board.quiz.filter((q) => q && q.q && board.parts && board.parts[q.part]).length
        : 0,
    [board]
  );
  const bestQuiz = quizBestMap[board.id];
  const bestAsmSec = Number(asmBestMap[board.id] || 0);

  const partIds = useMemo(() => {
    const out: string[] = [];
    const parts = board.parts || {};
    for (const id of board.partOrder || []) {
      if (parts[id] && !out.includes(id)) out.push(id);
    }
    for (const id of Object.keys(parts)) {
      if (!out.includes(id)) out.push(id);
    }
    return out;
  }, [board]);

  const keyTiles = useMemo(
    () =>
      KEY_NUMBERS.filter(([k]) => {
        const val = board.compare?.[k];
        return val != null && val !== '' && val !== '—';
      }),
    [board]
  );

  const codeLines = useMemo(
    () => (board.code?.src ? tokenizeCodeLines(board.code.src, board.code.lang) : []),
    [board]
  );

  const handleCopy = async () => {
    const src = board.code?.src;
    if (!src) return;
    try {
      await navigator.clipboard.writeText(src);
      setCopied(true);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = src;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        setCopied(true);
      } catch {
        setCopied(false);
      }
    }
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="lesson rl-page" aria-labelledby="lesson-title">
      <div className="wrap wrap--page">
        <header className="sec-head lesson__head">
          <div>
            <p className="kicker">
              <span className="kicker__n">02</span>Datasheet &amp; Pinout
            </p>
            <h2 id="lesson-title">{board.name ? `${board.name} — Hardware Datasheet` : 'Hardware Datasheet'}</h2>
          </div>

          <div className="lesson__actions">
            <div className="lesson__scores">
              <p className="pcard__info">
                {quizCount > 0 ? (
                  <>
                    Quiz: {quizCount} questions
                    {bestQuiz?.total ? (
                      <>
                        {' '}
                        · best <b>{Number(bestQuiz.score) || 0}/{Number(bestQuiz.total) || 0}</b>
                      </>
                    ) : null}
                  </>
                ) : (
                  'No quiz items for this board.'
                )}
              </p>
              <p className="pcard__info">
                Assembly: {partIds.length} parts
                {bestAsmSec > 0 ? (
                  <>
                    {' '}
                    · best <b>{clockStr(bestAsmSec)}</b>
                  </>
                ) : null}
              </p>
            </div>
            <div className="lesson__btns">
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                disabled={quizCount === 0}
                onClick={onStartQuiz}
              >
                <Crosshair className="ico" aria-hidden="true" />
                <span>{quizCount ? `Part Quiz (${quizCount} Qs)` : 'Quiz unavailable'}</span>
              </button>
              <button type="button" className="btn btn--sm btn--ghost" onClick={onStartAssembly}>
                <Wrench className="ico" aria-hidden="true" />
                <span>Disassemble · {board.name || board.id}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--accent"
                onClick={() => onOpenWorkbench(board.id)}
              >
                <FlaskConical className="ico" aria-hidden="true" />
                <span>Wire in Workbench</span>
              </button>
            </div>
          </div>
        </header>

        <div className="lesson__body">
          {(board.summary || keyTiles.length > 0) && (
            <section className="block">
              <div className="block__side">
                <h3>Summary</h3>
                {metaLine && <p>{metaLine}</p>}
              </div>
              <div className="block__main">
                {board.summary && <p className="summary">{board.summary}</p>}
                {keyTiles.length > 0 && (
                  <dl className="tiles">
                    {keyTiles.map(([k, title]) => (
                      <div key={k} className="tile">
                        <dt>{title}</dt>
                        <dd>{board.compare[k]}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </section>
          )}

          {Array.isArray(board.specs) && board.specs.length > 0 && (
            <section className="block">
              <div className="block__side">
                <h3>Specifications</h3>
                <p>Full electrical and peripheral capabilities.</p>
              </div>
              <div className="block__main">
                <dl className="specs">
                  {board.specs.map(([k, v]) => (
                    <div key={k} className="specs__row">
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          )}

          {partIds.length > 0 && (
            <section className="block">
              <div className="block__side">
                <h3>Board Layout</h3>
                <p>{partIds.length} parts mapped in 2D. Select any item to highlight it on the stage.</p>
              </div>
              <div className="block__main">
                <ol className="parts">
                  {partIds.map((pid, idx) => {
                    const part = board.parts[pid];
                    return (
                      <li key={pid}>
                        <button
                          type="button"
                          className="part"
                          onClick={() => onInspectPartIn3D(pid)}
                        >
                          <span className="chip">{idx + 1}</span>
                          <span className="part__body">
                            <span className="part__name">{part?.name || pid}</span>
                            {part?.text && <span className="part__text">{part.text}</span>}
                          </span>
                          <span className="part__go" aria-hidden="true">
                            <ArrowUp className="ico" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>
          )}

          {(board.highlights?.length > 0 || board.cautions?.length > 0) && (
            <section className="block">
              <div className="block__side">
                <h3>Strengths &amp; Cautions</h3>
                <p>Design trade-offs and common wiring hazards.</p>
              </div>
              <div className="block__main">
                <div className="duo">
                  {board.highlights?.length > 0 && (
                    <div>
                      <h4>Strengths</h4>
                      <ul className="ticks ticks--good">
                        {board.highlights.map((text, idx) => (
                          <li key={idx}>
                            <Check className="ico" aria-hidden="true" />
                            <span>{text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {board.cautions?.length > 0 && (
                    <div>
                      <h4>Watch out</h4>
                      <ul className="ticks ticks--warn">
                        {board.cautions.map((text, idx) => (
                          <li key={idx}>
                            <AlertTriangle className="ico" aria-hidden="true" />
                            <span>{text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          <section className="block">
            <div className="block__side">
              <h3>Pin Architecture</h3>
              <p>Header functions and voltage domains.</p>
            </div>
            <div className="block__main">
              {board.pinNotes?.length > 0 && (
                <div className="notes">
                  {board.pinNotes.map((pn, idx) => (
                    <div key={idx} className="note">
                      {pn.title && <h4>{pn.title}</h4>}
                      {pn.text && <p>{pn.text}</p>}
                    </div>
                  ))}
                </div>
              )}
              <div className="pinbox">
                <p className="pinhint">
                  <MousePointer className="ico" aria-hidden="true" />
                  <span>Hover or tap pins in the 2D Boards viewport to read live pin names and buses.</span>
                </p>
                <ul className="kinds" aria-label="Pin category colors">
                  {KIND_LEGEND.map(([k, label]) => (
                    <li key={k}>
                      <span className="dot" data-kind={k} />
                      {label}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          {board.code?.src && (
            <section className="block">
              <div className="block__side">
                <h3>Starter Code</h3>
                <p>Minimal blink/diagnostic test sketch.</p>
              </div>
              <div className="block__main">
                <figure className="code">
                  <figcaption className="code__bar">
                    <span className="code__title">{board.code.title || 'Starter program'}</span>
                    {formatLang(board.code.lang) && (
                      <span className="code__lang">{formatLang(board.code.lang)}</span>
                    )}
                    <button type="button" className="code__copy" onClick={handleCopy}>
                      {copied ? <Check className="ico" aria-hidden="true" /> : <Copy className="ico" aria-hidden="true" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  </figcaption>
                  <pre tabIndex={0} aria-label="Source code">
                    <code>
                      {codeLines.map((line, lineIdx) => (
                        <span key={lineIdx} className="ln">
                          {line.map((tok, tokIdx) =>
                            tok.cls ? (
                              <span key={tokIdx} className={`t-${tok.cls}`}>
                                {tok.text}
                              </span>
                            ) : (
                              <React.Fragment key={tokIdx}>{tok.text}</React.Fragment>
                            )
                          )}
                        </span>
                      ))}
                    </code>
                  </pre>
                </figure>
              </div>
            </section>
          )}

          {board.uses?.length > 0 && (
            <section className="block">
              <div className="block__side">
                <h3>Best Applications</h3>
                <p>Common robotics and embedded builds.</p>
              </div>
              <div className="block__main">
                <ol className="uses">
                  {board.uses.map((u, idx) => (
                    <li key={idx}>
                      <span>{u}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          {board.facts && board.facts.length > 0 && (
            <section className="block">
              <div className="block__side">
                <h3>Engineering Notes</h3>
                <p>Microcontroller design details &amp; trivia.</p>
              </div>
              <div className="block__main">
                <div className="facts">
                  {board.facts.map((f: string, idx: number) => (
                    <p key={idx} className="fact">
                      <Lightbulb className="ico" style={{ display: 'inline', marginRight: 8, verticalAlign: -3, color: 'var(--accent)' }} aria-hidden="true" />
                      {f}
                    </p>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </section>
  );
};

interface BoardsCompareViewProps {
  activeBoardId: string;
  onSelectBoard3D: (boardId: string) => void;
  onSelectDatasheet: (boardId: string) => void;
}

export const BoardsCompareView: React.FC<BoardsCompareViewProps> = ({
  activeBoardId,
  onSelectBoard3D,
  onSelectDatasheet,
}) => {
  const [thumbUrls, setThumbUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let mounted = true;
    hydrateThumbCache().then(() => {
      if (!mounted) return;
      const next: Record<string, string> = {};
      for (const b of STUDIO_BOARDS) {
        let cached = SHARED_THUMBS.get('board2d:' + b.id) || SHARED_THUMBS.get('board:' + b.id);
        if (!cached) {
          cached = renderBoard2DThumb(b, 148, 102);
          if (cached) {
            setCachedThumb('board2d:' + b.id, cached);
            setCachedThumb('board:' + b.id, cached);
          }
        }
        if (cached) next[b.id] = cached;
      }
      setThumbUrls(next);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="compare rl-page" aria-labelledby="compare-title">
      <div className="wrap wrap--page">
        <header className="sec-head">
          <p className="kicker">
            <span className="kicker__n">03</span>Compare
          </p>
          <h2 id="compare-title">All eight boards side by side</h2>
          <p className="lead">Select any board row to open its 2D model, or jump directly to its datasheet.</p>
        </header>

        <div className="table-wrap" role="region" aria-labelledby="compare-title" tabIndex={0}>
          <table className="ctable">
            <thead>
              <tr>
                <th scope="col">Board</th>
                {COMPARE_COLS.map(([k, title]) => (
                  <th key={k} scope="col">
                    {title}
                  </th>
                ))}
                <th scope="col">Datasheet</th>
              </tr>
            </thead>
            <tbody>
              {STUDIO_BOARDS.map((b) => {
                const isActive = b.id === activeBoardId;
                const thumb =
                  thumbUrls[b.id] ||
                  SHARED_THUMBS.get('board2d:' + b.id) ||
                  SHARED_THUMBS.get('board:' + b.id);
                return (
                  <tr
                    key={b.id}
                    className={isActive ? 'is-active' : ''}
                    onClick={() => onSelectBoard3D(b.id)}
                  >
                    <th scope="row">
                      <button
                        type="button"
                        className="rowbtn"
                        aria-current={isActive ? 'true' : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectBoard3D(b.id);
                        }}
                      >
                        <span
                          className={`rowbtn__thumb ${thumb ? 'has-thumb' : 'is-skel'}`}
                          style={{ ['--card-accent' as string]: safeAccent(b.accent) }}
                        >
                          {thumb ? (
                            <img src={thumb} alt="" />
                          ) : (
                            <svg className="ico" viewBox="0 0 64 44" aria-hidden="true">
                              <rect x="6" y="8" width="52" height="28" rx="3" />
                              <rect x="26" y="15" width="14" height="14" rx="1.5" />
                              <path d="M12 13h8M12 31h8M46 13h6M46 31h6M12 22h6" />
                              <circle cx="50" cy="22" r="2" />
                            </svg>
                          )}
                        </span>
                        <span className="rowbtn__text">
                          <b>{b.name || b.id}</b>
                          {b.maker && <span>{b.maker}</span>}
                        </span>
                      </button>
                    </th>
                    {COMPARE_COLS.map(([k]) => (
                      <td
                        key={k}
                        className={k === 'mcu' || k === 'wireless' || k === 'analog' ? 'is-wide' : undefined}
                      >
                        {b.compare?.[k] != null && b.compare[k] !== '' ? b.compare[k] : '—'}
                      </td>
                    ))}
                    <td>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectDatasheet(b.id);
                        }}
                      >
                        Specs
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="table-note">
          Logic levels reflect native GPIO voltage tolerance — use a logic level shifter before wiring 5 V signals into 3.3 V inputs.
        </p>
      </div>
    </section>
  );
};
