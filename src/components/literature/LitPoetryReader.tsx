import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Bot,
  Columns2,
  EyeOff,
  Focus,
  Highlighter,
  Languages,
  Palette,
  Play,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { litPut } from '../../db/literatureDb';
import { uid } from '../../db/studyDb';
import {
  apiAskLiteratureTutor,
  apiTranslateBatch,
  speakLiteratureText,
  stopLiteratureSpeech,
} from '../../literature/apiClient';
import { LITERARY_DEVICES_GLOSSARY } from '../../literature/glossary';
import type {
  LitClassLevel,
  LitLine,
  LitNote,
  LitReaderPrefs,
  LitText,
} from '../../types/literature';

interface LitPoetryReaderProps {
  text: LitText;
  classLevel: LitClassLevel;
  lines: LitLine[];
  allPoems: LitText[];
  notes: LitNote[];
  prefs: LitReaderPrefs;
  onUpdateLines: (updated: LitLine[]) => void;
  onSaveNote: (note: LitNote) => Promise<void>;
  onOpenQuiz: () => void;
  onToast: (msg: string) => void;
}

const RHYME_COLORS: Record<string, string> = {
  A: '#ff6b1a',
  B: '#0284c7',
  C: '#15803d',
  D: '#7c3aed',
  E: '#db2777',
  F: '#b45309',
};

export const LitPoetryReader: React.FC<LitPoetryReaderProps> = ({
  text,
  classLevel,
  lines,
  allPoems,
  notes,
  prefs,
  onUpdateLines,
  onSaveNote,
  onOpenQuiz,
  onToast,
}) => {
  const [selectedLineId, setSelectedLineId] = useState<string | null>(lines[0]?.id || null);
  const [highlightDevices, setHighlightDevices] = useState(prefs.highlightDevices);
  const [rhymeColors, setRhymeColors] = useState(prefs.rhymeColors);
  const [memoriseMode, setMemoriseMode] = useState(prefs.memoriseMode);
  const [lineFocus, setLineFocus] = useState(prefs.lineFocus);
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [revealedWords, setRevealedWords] = useState<Set<string>>(new Set());

  const [readingAll, setReadingAll] = useState(false);
  const [translating, setTranslating] = useState<'hi' | 'kn' | null>(null);
  const [activeTransLang, setActiveTransLang] = useState<'hi' | 'kn' | null>(null);

  const [sidePanel, setSidePanel] = useState<'explain' | 'summary' | 'compare' | 'glossary'>('explain');
  const [comparePoemId, setComparePoemId] = useState<string>(
    allPoems.find((p) => p.id !== text.id)?.id || text.id
  );

  // Ask Novi AI inline drawer state
  const [askQuestion, setAskQuestion] = useState('');
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const [askingAi, setAskingAi] = useState(false);

  // Bookmark note input
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    setSelectedLineId(lines[0]?.id || null);
    setRevealedWords(new Set());
    setAskAnswer(null);
    return () => {
      stopLiteratureSpeech();
    };
  }, [text.id]);

  const selectedLine = useMemo(
    () => lines.find((l) => l.id === selectedLineId) || lines[0] || null,
    [lines, selectedLineId]
  );

  const stanzas = useMemo(() => {
    const groups = new Map<number, LitLine[]>();
    for (const l of lines) {
      const arr = groups.get(l.stanza) || [];
      arr.push(l);
      groups.set(l.stanza, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [lines]);

  const devicesInPoem = useMemo(
    () => Array.from(new Set(lines.map((l) => l.device).filter((d): d is string => Boolean(d)))),
    [lines]
  );

  const glossaryMatches = useMemo(() => {
    if (!selectedLine?.device) return [];
    const devLow = selectedLine.device.toLowerCase();
    return LITERARY_DEVICES_GLOSSARY.filter((g) => devLow.includes(g.name.toLowerCase()));
  }, [selectedLine?.device]);

  const textNotes = useMemo(
    () => notes.filter((n) => n.targetId.startsWith(text.id)),
    [notes, text.id]
  );

  const isBookmarkedText = textNotes.some((n) => n.targetId === `${text.id}:bookmark`);

  const handleReadPoemAloud = () => {
    if (readingAll) {
      stopLiteratureSpeech();
      setReadingAll(false);
      return;
    }
    if (lines.length === 0) return;
    setReadingAll(true);
    let idx = Math.max(
      0,
      lines.findIndex((l) => l.id === selectedLine?.id)
    );
    const speakNext = () => {
      if (idx >= lines.length) {
        setReadingAll(false);
        return;
      }
      const line = lines[idx];
      setSelectedLineId(line.id);
      idx++;
      speakLiteratureText(line.text, 'en', 0.92, () => {
        setTimeout(speakNext, 180);
      });
    };
    speakNext();
  };

  const handleRequestTranslation = async (lang: 'hi' | 'kn') => {
    if (!selectedLine) return;
    setActiveTransLang(lang);
    const alreadyCached = selectedLine[lang];
    if (alreadyCached) return;

    setTranslating(lang);
    try {
      // Batch translate up to 12 lines around selection so nearby lines become instant too
      const batch = lines.filter((l) => !l[lang]).slice(0, 16);
      const res = await apiTranslateBatch({
        targetLang: lang,
        items: batch.map((l) => ({
          id: l.id,
          text: l.text,
          meaning: l.meaning,
          examTip: l.examTip,
        })),
      });
      const trMap = new Map(res.translations.map((t) => [t.id, t]));
      const nextLines = lines.map((l) => {
        const hit = trMap.get(l.id);
        if (!hit) return l;
        return {
          ...l,
          [lang]: {
            text: hit.text || l.text,
            meaning: hit.meaning,
            examTip: hit.examTip,
          },
        };
      });
      for (const updatedLine of nextLines) {
        if (trMap.has(updatedLine.id)) {
          await litPut('litLines', updatedLine);
        }
      }
      onUpdateLines(nextLines);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Translation failed');
    } finally {
      setTranslating(null);
    }
  };

  const handleAskNovi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askQuestion.trim() || !selectedLine) return;
    setAskingAi(true);
    setAskAnswer(null);
    try {
      const stanzaText = lines
        .filter((l) => l.stanza === selectedLine.stanza)
        .map((l) => l.text)
        .join('\n');
      const res = await apiAskLiteratureTutor({
        classLevel,
        title: text.title,
        excerpt: `Selected line: "${selectedLine.text}"\nStanza context:\n${stanzaText}`,
        question: askQuestion.trim(),
      });
      setAskAnswer(res.answer);
    } catch (err) {
      setAskAnswer(err instanceof Error ? err.message : 'Novi AI request failed');
    } finally {
      setAskingAi(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (!selectedLine) return;
    await onSaveNote({
      id: `${text.id}:bookmark`,
      userId: 'local-student',
      targetId: `${text.id}:bookmark`,
      targetLabel: `${text.title} · Line ${selectedLine.idx}`,
      text: `Bookmarked at line ${selectedLine.idx}: "${selectedLine.text}"`,
      highlightColor: 'amber',
      updatedAt: Date.now(),
    });
    onToast('Bookmarked poem line');
  };

  const handleSaveHighlightNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLine || !noteInput.trim()) return;
    await onSaveNote({
      id: uid(),
      userId: 'local-student',
      targetId: `${text.id}:line:${selectedLine.idx}`,
      targetLabel: `Line ${selectedLine.idx}: "${selectedLine.text.slice(0, 34)}..."`,
      text: noteInput.trim(),
      highlightColor: 'sky',
      updatedAt: Date.now(),
    });
    setNoteInput('');
    onToast('Saved line note');
  };

  const comparePoem = allPoems.find((p) => p.id === comparePoemId) || null;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleReadPoemAloud}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              readingAll ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            {readingAll ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {readingAll ? 'Stop Reading' : 'Read Aloud'}
          </button>

          <button
            type="button"
            onClick={() => setHighlightDevices((v) => !v)}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              highlightDevices ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Highlighter className="h-3.5 w-3.5" />
            Highlight Devices
          </button>

          <button
            type="button"
            onClick={() => setRhymeColors((v) => !v)}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              rhymeColors ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            Rhyme Scheme
          </button>

          <button
            type="button"
            onClick={() => {
              setMemoriseMode((v) => !v);
              setRevealedWords(new Set());
            }}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              memoriseMode ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            Memorise Mode
          </button>

          <button
            type="button"
            onClick={() => setLineFocus((v) => !v)}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              lineFocus ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Focus className="h-3.5 w-3.5" />
            Focus Stanza
          </button>

          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              isBookmarkedText ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Bookmark
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'explain', label: 'Line Guide' },
              { id: 'summary', label: 'Theme & Poet' },
              { id: 'compare', label: 'Compare Poems' },
              { id: 'glossary', label: 'Devices Glossary' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSidePanel(tab.id)}
              className={`min-h-[34px] shrink-0 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                sidePanel === tab.id
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenQuiz}
            className="slate-btn min-h-[34px] shrink-0 rounded-lg px-2.5 text-xs font-semibold text-[var(--or)] whitespace-nowrap"
          >
            Quiz
          </button>
        </div>
      </div>

      {/* Literary Device Filter Strip when highlighting is enabled */}
      {highlightDevices && devicesInPoem.length > 0 && (
        <div className="slate-subcard flex flex-wrap items-center gap-1.5 px-3 py-2 text-xs">
          <span className="font-semibold text-[var(--mute)]">Filter device:</span>
          <button
            type="button"
            onClick={() => setDeviceFilter('all')}
            className={`rounded-md px-2 py-1 font-semibold ${
              deviceFilter === 'all' ? 'bg-[var(--inv)] text-[var(--invt)]' : 'text-[var(--ink)]'
            }`}
          >
            All ({lines.filter((l) => l.device).length})
          </button>
          {devicesInPoem.map((dev) => (
            <button
              key={dev}
              type="button"
              onClick={() => setDeviceFilter(dev)}
              className={`rounded-md px-2 py-1 font-semibold ${
                deviceFilter === dev ? 'bg-[var(--or)] text-white' : 'text-[var(--ink)] hover:bg-[var(--card)]'
              }`}
            >
              {dev}
            </button>
          ))}
        </div>
      )}

      {/* Main Two-Column Reader Stage */}
      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        {/* Left: Interactive Poem Text */}
        <article className="slate-card space-y-5 p-6 sm:p-8">
          <header className="border-b border-[var(--line)] pb-4">
            <div className="text-xs font-medium text-[var(--mute)] tabular-nums">
              Poem · {text.author} {text.rhymeScheme ? `· Rhyme ${text.rhymeScheme}` : ''}
            </div>
            <h1 className="mt-1 font-serif-display text-3xl italic text-[var(--ink)]">
              {text.title}
            </h1>
          </header>

          <div className="space-y-6">
            {stanzas.map(([stanzaNum, stanzaLines]) => {
              const isDimmed =
                lineFocus && selectedLine && selectedLine.stanza !== stanzaNum;
              return (
                <div
                  key={stanzaNum}
                  className={`space-y-1.5 transition-opacity duration-200 ${
                    isDimmed ? 'opacity-30' : 'opacity-100'
                  }`}
                >
                  {stanzaLines.map((line) => {
                    const isSelected = selectedLine?.id === line.id;
                    const matchesDeviceFilter =
                      !highlightDevices ||
                      deviceFilter === 'all' ||
                      (line.device || '').toLowerCase() === deviceFilter.toLowerCase();
                    const rhymeColor =
                      rhymeColors && line.rhymeGroup
                        ? RHYME_COLORS[line.rhymeGroup] || '#64748b'
                        : undefined;
                    const words = line.text.split(/(\s+)/);

                    return (
                      <div
                        key={line.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setSelectedLineId(line.id);
                          setSidePanel('explain');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedLineId(line.id);
                            setSidePanel('explain');
                          }
                        }}
                        className={`group flex cursor-pointer items-baseline justify-between gap-3 rounded-xl px-3 py-2 transition ${
                          isSelected
                            ? 'bg-[var(--or-soft)] ring-1 ring-[var(--or)]'
                            : 'hover:bg-[var(--card2)]'
                        } ${!matchesDeviceFilter ? 'opacity-35' : ''}`}
                      >
                        <div className="flex min-w-0 flex-1 items-baseline gap-3">
                          <span className="w-5 shrink-0 font-mono text-[11px] text-[var(--mute)] tabular-nums">
                            {line.idx}
                          </span>
                          <p
                            className={`leading-relaxed text-[var(--ink)] ${
                              prefs.dyslexiaFont ? 'font-sans tracking-wide' : 'font-serif'
                            }`}
                            style={{ fontSize: `${prefs.fontSize}px` }}
                          >
                            {memoriseMode
                              ? words.map((part, wi) => {
                                  const isWord = /[A-Za-z]{4,}/.test(part);
                                  const key = `${line.id}-${wi}`;
                                  const blanked = isWord && wi % 4 === 2 && !revealedWords.has(key);
                                  if (!blanked) return <span key={key}>{part}</span>;
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={(ev) => {
                                        ev.stopPropagation();
                                        setRevealedWords((prev) => new Set(prev).add(key));
                                      }}
                                      className="mx-0.5 inline-block rounded border border-dashed border-[var(--or)] bg-[var(--card2)] px-1.5 text-transparent select-none hover:bg-[var(--or-soft)]"
                                      title="Tap to reveal hidden word"
                                    >
                                      {part}
                                    </button>
                                  );
                                })
                              : line.text}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 text-[11px]">
                          {highlightDevices && line.device && (
                            <span className="font-semibold text-[var(--or)]">{line.device}</span>
                          )}
                          {rhymeColor && (
                            <span
                              className="inline-flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] font-bold text-white"
                              style={{ backgroundColor: rhymeColor }}
                            >
                              {line.rhymeGroup}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </article>

        {/* Right: Contextual Card (<200ms instant response from cached lines) */}
        <aside className="space-y-4">
          {sidePanel === 'explain' && selectedLine && (
            <div className="slate-card space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
                <div>
                  <div className="text-xs font-medium text-[var(--mute)] tabular-nums">
                    Stanza {selectedLine.stanza} · Line {selectedLine.idx}
                  </div>
                  <div className="mt-1 font-serif text-base font-semibold text-[var(--ink)]">
                    &ldquo;{selectedLine.text}&rdquo;
                  </div>
                </div>
              </div>

              {/* Action Buttons: Hear it | Hindi | Kannada */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => speakLiteratureText(selectedLine.text, 'en')}
                  className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[var(--or)]" />
                  Hear it
                </button>
                <button
                  type="button"
                  disabled={translating === 'hi'}
                  onClick={() => handleRequestTranslation('hi')}
                  className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                    activeTransLang === 'hi' ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  {translating === 'hi' ? 'Translating...' : 'Hindi'}
                </button>
                <button
                  type="button"
                  disabled={translating === 'kn'}
                  onClick={() => handleRequestTranslation('kn')}
                  className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                    activeTransLang === 'kn' ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  {translating === 'kn' ? 'Translating...' : 'Kannada'}
                </button>
              </div>

              {/* Four structured fields */}
              <div className="space-y-3 text-sm">
                <div className="slate-subcard p-3.5">
                  <div className="text-xs font-semibold text-[var(--mute)]">
                    Meaning in Simple Words
                  </div>
                  <p className="mt-1 leading-relaxed text-[var(--ink)]">{selectedLine.meaning}</p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="slate-subcard p-3.5">
                    <div className="text-xs font-semibold text-[var(--mute)]">Literary Device</div>
                    <div className="mt-1 font-semibold text-[var(--or)]">
                      {selectedLine.device || 'Direct Literal Statement'}
                    </div>
                  </div>
                  <div className="slate-subcard p-3.5">
                    <div className="text-xs font-semibold text-[var(--mute)]">Tone or Feeling</div>
                    <div className="mt-1 font-medium text-[var(--ink)]">{selectedLine.tone}</div>
                  </div>
                </div>

                <div className="slate-subcard p-3.5">
                  <div className="text-xs font-semibold text-[var(--mute)]">
                    Exam Tip (Board Answer)
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink)]">
                    {selectedLine.examTip}
                  </p>
                </div>

                {activeTransLang && selectedLine[activeTransLang] && (
                  <div className="rounded-xl border border-[var(--or)]/40 bg-[var(--or-soft)] p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--or)]">
                        {activeTransLang === 'hi' ? 'हिन्दी व्याख्या' : 'ಕನ್ನಡ ವಿವರಣೆ'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          speakLiteratureText(
                            selectedLine[activeTransLang]!.meaning,
                            activeTransLang
                          )
                        }
                        className="text-xs font-semibold text-[var(--ink)] underline"
                      >
                        Listen
                      </button>
                    </div>
                    <p className="text-sm text-[var(--ink)]">
                      {selectedLine[activeTransLang]!.meaning}
                    </p>
                    {selectedLine[activeTransLang]!.examTip && (
                      <p className="text-xs text-[var(--mute)]">
                        {selectedLine[activeTransLang]!.examTip}
                      </p>
                    )}
                  </div>
                )}

                {glossaryMatches.length > 0 && (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--card2)] p-3 text-xs">
                    <span className="font-semibold text-[var(--ink)]">
                      About {glossaryMatches[0].name}:{' '}
                    </span>
                    <span className="text-[var(--mute)]">{glossaryMatches[0].definition}</span>
                  </div>
                )}
              </div>

              {/* Ask Novi AI Drawer */}
              <form onSubmit={handleAskNovi} className="space-y-2 border-t border-[var(--line)] pt-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                  <Bot className="h-3.5 w-3.5 text-[var(--or)]" />
                  Ask Novi AI about this line
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={askQuestion}
                    onChange={(e) => setAskQuestion(e.target.value)}
                    placeholder="e.g., Why did the poet compare flowers to stars?"
                    className="slate-input min-h-[38px] flex-1 px-3 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={askingAi}
                    className="slate-btn-inv flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                  >
                    <Send className="h-3.5 w-3.5 text-[var(--or)]" />
                    {askingAi ? '...' : 'Ask'}
                  </button>
                </div>
                {askAnswer && (
                  <div className="slate-subcard p-3 text-xs leading-relaxed text-[var(--ink)]">
                    {askAnswer}
                  </div>
                )}
              </form>

              {/* Personal Highlight Note */}
              <form onSubmit={handleSaveHighlightNote} className="flex gap-2 border-t border-[var(--line)] pt-3">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add personal margin note for this line..."
                  className="slate-input min-h-[36px] flex-1 px-3 text-xs"
                />
                <button
                  type="submit"
                  className="slate-btn min-h-[36px] rounded-xl px-3 text-xs font-semibold"
                >
                  Save Note
                </button>
              </form>
            </div>
          )}

          {sidePanel === 'summary' && (
            <div className="slate-card space-y-3 p-5 text-sm">
              <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                <BookOpen className="h-4 w-4 text-[var(--or)]" />
                Theme, Central Idea &amp; Poet
              </div>
              <div className="slate-subcard p-3.5">
                <div className="text-xs font-semibold text-[var(--mute)]">Theme</div>
                <p className="mt-1 leading-relaxed text-[var(--ink)]">
                  {text.theme || 'Tap lines to review line meanings and recurring imagery.'}
                </p>
              </div>
              {text.centralIdea && (
                <div className="slate-subcard p-3.5">
                  <div className="text-xs font-semibold text-[var(--mute)]">Central Idea</div>
                  <p className="mt-1 leading-relaxed text-[var(--ink)]">{text.centralIdea}</p>
                </div>
              )}
              {text.poetBio && (
                <div className="slate-subcard p-3.5">
                  <div className="text-xs font-semibold text-[var(--mute)]">About {text.author}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--mute)]">{text.poetBio}</p>
                </div>
              )}
              {textNotes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--mute)]">Saved Line Notes</div>
                  {textNotes.map((n) => (
                    <div key={n.id} className="slate-subcard p-2.5 text-xs">
                      <div className="font-semibold text-[var(--ink)]">{n.targetLabel}</div>
                      <div className="text-[var(--mute)]">{n.text}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {sidePanel === 'compare' && (
            <div className="slate-card space-y-3 p-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                  <Columns2 className="h-4 w-4 text-[var(--or)]" />
                  Compare Two Poems
                </span>
                <select
                  value={comparePoemId}
                  onChange={(e) => setComparePoemId(e.target.value)}
                  className="slate-input min-h-[36px] px-2.5 text-xs font-semibold"
                >
                  {allPoems.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {comparePoem && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="slate-subcard space-y-1.5 p-3">
                    <div className="font-bold text-[var(--ink)]">{text.title}</div>
                    <div className="text-[var(--mute)]">Poet: {text.author}</div>
                    <div className="text-[var(--mute)]">Rhyme: {text.rhymeScheme || 'Free/Mixed'}</div>
                    <p className="pt-1 leading-relaxed text-[var(--ink)]">{text.theme}</p>
                  </div>
                  <div className="slate-subcard space-y-1.5 p-3">
                    <div className="font-bold text-[var(--ink)]">{comparePoem.title}</div>
                    <div className="text-[var(--mute)]">Poet: {comparePoem.author}</div>
                    <div className="text-[var(--mute)]">
                      Rhyme: {comparePoem.rhymeScheme || 'Free/Mixed'}
                    </div>
                    <p className="pt-1 leading-relaxed text-[var(--ink)]">
                      {comparePoem.theme || comparePoem.rawText.slice(0, 140)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {sidePanel === 'glossary' && (
            <div className="slate-card max-h-[540px] space-y-2.5 overflow-y-auto p-5 text-xs">
              <div className="text-sm font-bold text-[var(--ink)]">
                Literary Devices Quick Reference ({LITERARY_DEVICES_GLOSSARY.length} terms)
              </div>
              {LITERARY_DEVICES_GLOSSARY.map((item) => (
                <div key={item.name} className="slate-subcard space-y-1 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--or)]">{item.name}</span>
                    <span className="text-[11px] text-[var(--mute)]">{item.category}</span>
                  </div>
                  <p className="text-[var(--ink)]">{item.definition}</p>
                  <p className="italic text-[var(--mute)]">Example: {item.example}</p>
                  <p className="text-[11px] text-[var(--ink)]">Exam Tip: {item.examTip}</p>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
