import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Bot,
  Clock,
  Focus,
  Languages,
  MapPin,
  MessageSquareQuote,
  Play,
  Send,
  Square,
  Users,
  Volume2,
} from 'lucide-react';
import { litPut } from '../../db/literatureDb';
import {
  apiAskLiteratureTutor,
  apiTranslateBatch,
  speakLiteratureText,
  stopLiteratureSpeech,
} from '../../literature/apiClient';
import type {
  LitClassLevel,
  LitParagraph,
  LitReaderPrefs,
  LitText,
  LitUserWord,
  LitVocabEntry,
} from '../../types/literature';

interface LitStoryReaderProps {
  text: LitText;
  classLevel: LitClassLevel;
  paragraphs: LitParagraph[];
  vocab: LitVocabEntry[];
  savedVocabIds: Set<string>;
  prefs: LitReaderPrefs;
  onUpdateVocab: (updated: LitVocabEntry[]) => void;
  onAddToVocabBank: (entry: LitVocabEntry, sourceTitle: string, cls: LitClassLevel) => Promise<void>;
  onOpenQuiz: () => void;
  onToast: (msg: string) => void;
  userWords?: LitUserWord[];
}

export const LitStoryReader: React.FC<LitStoryReaderProps> = ({
  text,
  classLevel,
  paragraphs,
  vocab,
  savedVocabIds,
  prefs,
  onUpdateVocab,
  onAddToVocabBank,
  onOpenQuiz,
  onToast,
}) => {
  const [selectedVocabId, setSelectedVocabId] = useState<string | null>(vocab[0]?.id || null);
  const [sideTab, setSideTab] = useState<'vocab' | 'summary' | 'characters' | 'timeline' | 'quotes'>('vocab');
  const [focusedParaIdx, setFocusedParaIdx] = useState<number | null>(null);
  const [lineFocus, setLineFocus] = useState(prefs.lineFocus);
  const [readingParaIdx, setReadingParaIdx] = useState<number | null>(null);

  const [translating, setTranslating] = useState<'hi' | 'kn' | null>(null);
  const [showTransLang, setShowTransLang] = useState<'hi' | 'kn' | null>(null);

  const [askInput, setAskInput] = useState('');
  const [askReply, setAskReply] = useState<string | null>(null);
  const [askingAi, setAskingAi] = useState(false);

  useEffect(() => {
    setSelectedVocabId(vocab[0]?.id || null);
    setReadingParaIdx(null);
    setAskReply(null);
    return () => {
      stopLiteratureSpeech();
    };
  }, [text.id]);

  const selectedVocab = useMemo(
    () => vocab.find((v) => v.id === selectedVocabId) || vocab[0] || null,
    [vocab, selectedVocabId]
  );

  // Build quick lookup regex for all hard words in this story
  const vocabRegex = useMemo(() => {
    if (vocab.length === 0) return null;
    const escaped = vocab
      .map((v) => v.word.trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (escaped.length === 0) return null;
    return new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');
  }, [vocab]);

  const vocabByLower = useMemo(() => {
    const m = new Map<string, LitVocabEntry>();
    for (const v of vocab) {
      m.set(v.word.toLowerCase(), v);
    }
    return m;
  }, [vocab]);

  const handleReadStoryAloud = () => {
    if (readingParaIdx !== null) {
      stopLiteratureSpeech();
      setReadingParaIdx(null);
      return;
    }
    if (paragraphs.length === 0) return;
    let cursor = Math.max(0, focusedParaIdx ?? 0);
    const speakNext = () => {
      if (cursor >= paragraphs.length) {
        setReadingParaIdx(null);
        return;
      }
      const p = paragraphs[cursor];
      setReadingParaIdx(cursor);
      setFocusedParaIdx(cursor);
      cursor++;
      speakLiteratureText(p.text, 'en', 0.96, () => {
        setTimeout(speakNext, 220);
      });
    };
    speakNext();
  };

  const handleTranslateWord = async (lang: 'hi' | 'kn') => {
    if (!selectedVocab) return;
    setShowTransLang(lang);
    if (selectedVocab[lang]) return;

    setTranslating(lang);
    try {
      const batch = vocab.filter((v) => !v[lang]).slice(0, 20);
      const res = await apiTranslateBatch({
        targetLang: lang,
        items: batch.map((v) => ({
          id: v.id,
          text: v.word,
          meaning: v.meaning,
        })),
      });
      const map = new Map(res.translations.map((t) => [t.id, t]));
      const next = vocab.map((v) => {
        const hit = map.get(v.id);
        if (!hit) return v;
        return {
          ...v,
          [lang]: `${hit.text ? `${hit.text} — ` : ''}${hit.meaning}`,
        };
      });
      for (const v of next) {
        if (map.has(v.id)) await litPut('litVocab', v);
      }
      onUpdateVocab(next);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Translation failed');
    } finally {
      setTranslating(null);
    }
  };

  const handleAskStoryNovi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askInput.trim()) return;
    setAskingAi(true);
    try {
      const res = await apiAskLiteratureTutor({
        classLevel,
        title: text.title,
        excerpt: text.rawText.slice(0, 1800),
        question: askInput.trim(),
      });
      setAskReply(res.answer);
    } catch (err) {
      setAskReply(err instanceof Error ? err.message : 'Novi AI error');
    } finally {
      setAskingAi(false);
    }
  };

  const renderParagraphWithHighlights = (paraText: string) => {
    if (!vocabRegex) return paraText;
    const parts = paraText.split(vocabRegex);
    return parts.map((part, idx) => {
      const match = vocabByLower.get(part.toLowerCase());
      if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;
      const isActive = selectedVocab?.id === match.id;
      return (
        <button
          key={`${match.id}-${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedVocabId(match.id);
            setSideTab('vocab');
          }}
          className={`inline cursor-pointer rounded px-0.5 font-medium underline decoration-[var(--or)] decoration-2 underline-offset-4 transition ${
            isActive
              ? 'bg-[var(--or)] text-white no-underline'
              : 'hover:bg-[var(--or-soft)] text-[var(--ink)]'
          }`}
        >
          {part}
        </button>
      );
    });
  };

  return (
    <div className="space-y-4">
      {/* Story Toolbar */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleReadStoryAloud}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              readingParaIdx !== null ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            {readingParaIdx !== null ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {readingParaIdx !== null ? 'Stop Reading' : 'Read Aloud'}
          </button>

          <button
            type="button"
            onClick={() => setLineFocus((v) => !v)}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              lineFocus ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Focus className="h-3.5 w-3.5" />
            Paragraph Focus
          </button>

          <span className="flex items-center gap-1 px-2 text-xs text-[var(--mute)] tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {text.readingTimeMin || 2} min read · {vocab.length} hard words
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'vocab', label: 'Word Card' },
              { id: 'summary', label: 'Summary' },
              { id: 'characters', label: 'Characters' },
              { id: 'timeline', label: 'Plot' },
              { id: 'quotes', label: 'Quotes' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSideTab(t.id)}
              className={`min-h-[34px] shrink-0 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                sideTab === t.id
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              {t.label}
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

      {/* Main Two-Column Story Workbench */}
      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        {/* Left: Highlighted Story Text */}
        <article className="slate-card space-y-5 p-6 sm:p-8">
          <header className="border-b border-[var(--line)] pb-4">
            <div className="text-xs font-medium text-[var(--mute)]">
              Story Chapter · {text.author}
            </div>
            <h1 className="mt-1 font-serif-display text-3xl italic text-[var(--ink)]">
              {text.title}
            </h1>
            {text.settingMood && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--mute)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--or)]" />
                {text.settingMood}
              </p>
            )}
          </header>

          <div className="space-y-4">
            {paragraphs.map((para, pIdx) => {
              const isDimmed =
                lineFocus && focusedParaIdx !== null && focusedParaIdx !== pIdx;
              const isReading = readingParaIdx === pIdx;
              return (
                <p
                  key={para.id}
                  onClick={() => setFocusedParaIdx(pIdx)}
                  className={`cursor-pointer rounded-xl p-2.5 leading-relaxed text-[var(--ink)] transition ${
                    prefs.dyslexiaFont ? 'font-sans tracking-wide' : 'font-serif'
                  } ${isReading ? 'bg-[var(--or-soft)] ring-1 ring-[var(--or)]' : ''} ${
                    isDimmed ? 'opacity-30' : 'opacity-100'
                  }`}
                  style={{ fontSize: `${prefs.fontSize}px` }}
                >
                  {renderParagraphWithHighlights(para.text)}
                </p>
              );
            })}
          </div>
        </article>

        {/* Right: Vocabulary Card & Story Side Panels */}
        <aside className="space-y-4">
          {sideTab === 'vocab' && (
            <div className="slate-card space-y-4 p-5">
              {selectedVocab ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <h3 className="font-serif-display text-2xl font-bold text-[var(--ink)]">
                          {selectedVocab.word}
                        </h3>
                        <span className="font-mono text-xs text-[var(--or)]">
                          {selectedVocab.pos}
                        </span>
                      </div>
                      {selectedVocab.lemma && selectedVocab.lemma !== selectedVocab.word.toLowerCase() && (
                        <div className="text-xs text-[var(--mute)]">
                          Base form: {selectedVocab.lemma}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => speakLiteratureText(selectedVocab.word, 'en', 0.9)}
                      className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                    >
                      <Volume2 className="h-4 w-4 text-[var(--or)]" />
                      Pronounce
                    </button>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="slate-subcard p-3.5">
                      <div className="text-xs font-semibold text-[var(--mute)]">
                        Meaning in this story
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--ink)]">
                        {selectedVocab.meaning}
                      </p>
                    </div>

                    <div className="slate-subcard p-3.5">
                      <div className="text-xs font-semibold text-[var(--mute)]">
                        Example Sentence
                      </div>
                      <p className="mt-1 italic leading-relaxed text-[var(--ink)]">
                        &ldquo;{selectedVocab.example}&rdquo;
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="slate-subcard p-3">
                        <div className="text-xs font-semibold text-[var(--mute)]">Synonyms</div>
                        <div className="mt-1 text-xs font-medium text-[var(--ink)]">
                          {selectedVocab.synonyms.length > 0
                            ? selectedVocab.synonyms.join(', ')
                            : '—'}
                        </div>
                      </div>
                      <div className="slate-subcard p-3">
                        <div className="text-xs font-semibold text-[var(--mute)]">Antonyms</div>
                        <div className="mt-1 text-xs font-medium text-[var(--ink)]">
                          {selectedVocab.antonyms.length > 0
                            ? selectedVocab.antonyms.join(', ')
                            : '—'}
                        </div>
                      </div>
                    </div>

                    {/* Hindi / Kannada word translations on-demand */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={translating === 'hi'}
                        onClick={() => handleTranslateWord('hi')}
                        className={`flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold ${
                          showTransLang === 'hi' ? 'slate-btn-or' : 'slate-btn'
                        }`}
                      >
                        <Languages className="h-3.5 w-3.5" />
                        {translating === 'hi' ? '...' : 'Hindi Meaning'}
                      </button>
                      <button
                        type="button"
                        disabled={translating === 'kn'}
                        onClick={() => handleTranslateWord('kn')}
                        className={`flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold ${
                          showTransLang === 'kn' ? 'slate-btn-or' : 'slate-btn'
                        }`}
                      >
                        <Languages className="h-3.5 w-3.5" />
                        {translating === 'kn' ? '...' : 'Kannada Meaning'}
                      </button>
                    </div>

                    {showTransLang && selectedVocab[showTransLang] && (
                      <div className="rounded-xl border border-[var(--or)]/40 bg-[var(--or-soft)] p-3 text-xs text-[var(--ink)]">
                        {selectedVocab[showTransLang]}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={savedVocabIds.has(selectedVocab.id)}
                      onClick={() => onAddToVocabBank(selectedVocab, text.title, classLevel)}
                      className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold ${
                        savedVocabIds.has(selectedVocab.id)
                          ? 'slate-btn text-[var(--ok)]'
                          : 'slate-btn-or'
                      }`}
                    >
                      <BookmarkPlus className="h-4 w-4" />
                      {savedVocabIds.has(selectedVocab.id)
                        ? 'Saved in Vocabulary Bank'
                        : 'Add to Vocabulary Bank'}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[var(--mute)]">
                  Tap any orange-underlined word in the story to view its full vocabulary card.
                </p>
              )}

              {/* Quick Word Chip Index for this Story */}
              {vocab.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--line)] pt-3">
                  <div className="text-xs font-semibold text-[var(--mute)]">
                    Hard Words in this Chapter
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {vocab.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVocabId(v.id)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          selectedVocab?.id === v.id
                            ? 'border-[var(--or)] bg-[var(--or)] text-white'
                            : 'border-[var(--line)] bg-[var(--card2)] text-[var(--ink)]'
                        }`}
                      >
                        {v.word}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {sideTab === 'summary' && (
            <div className="slate-card space-y-3 p-5 text-sm">
              <div className="font-bold text-[var(--ink)]">Chapter Summary &amp; Mood</div>
              <div className="slate-subcard p-3.5">
                <p className="leading-relaxed text-[var(--ink)]">
                  {text.summary || 'Summary unavailable.'}
                </p>
              </div>
              {text.centralIdea && (
                <div className="slate-subcard p-3.5">
                  <div className="text-xs font-semibold text-[var(--mute)]">Central Idea</div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink)]">
                    {text.centralIdea}
                  </p>
                </div>
              )}
              <form onSubmit={handleAskStoryNovi} className="space-y-2 border-t border-[var(--line)] pt-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                  <Bot className="h-3.5 w-3.5 text-[var(--or)]" />
                  Ask Novi AI about this chapter
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={askInput}
                    onChange={(e) => setAskInput(e.target.value)}
                    placeholder="Ask about plot, moral, or characters..."
                    className="slate-input min-h-[38px] flex-1 px-3 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={askingAi}
                    className="slate-btn-inv flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                  >
                    <Send className="h-3.5 w-3.5 text-[var(--or)]" />
                    {askingAi ? '...' : 'Ask'}
                  </button>
                </div>
                {askReply && (
                  <div className="slate-subcard p-3 text-xs leading-relaxed text-[var(--ink)]">
                    {askReply}
                  </div>
                )}
              </form>
            </div>
          )}

          {sideTab === 'characters' && (
            <div className="slate-card space-y-3 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <Users className="h-4 w-4 text-[var(--or)]" />
                Character Cards
              </div>
              {text.characters && text.characters.length > 0 ? (
                text.characters.map((ch) => (
                  <div key={ch.name} className="slate-subcard p-3.5 text-xs">
                    <div className="text-sm font-bold text-[var(--ink)]">{ch.name}</div>
                    <p className="mt-1 leading-relaxed text-[var(--mute)]">{ch.note}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--mute)]">No character notes generated yet.</p>
              )}
            </div>
          )}

          {sideTab === 'timeline' && (
            <div className="slate-card space-y-3 p-5">
              <div className="text-sm font-bold text-[var(--ink)]">Plot Timeline</div>
              {text.plotTimeline && text.plotTimeline.length > 0 ? (
                <ol className="space-y-2.5">
                  {text.plotTimeline.map((st, idx) => (
                    <li key={idx} className="slate-subcard p-3.5 text-xs">
                      <div className="font-bold text-[var(--or)]">{st.stage}</div>
                      <p className="mt-1 leading-relaxed text-[var(--ink)]">{st.event}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-[var(--mute)]">No plot timeline generated for this text.</p>
              )}
            </div>
          )}

          {sideTab === 'quotes' && (
            <div className="slate-card space-y-3 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <MessageSquareQuote className="h-4 w-4 text-[var(--or)]" />
                Who Said What &amp; Quote Explainer
              </div>
              {text.keyQuotes && text.keyQuotes.length > 0 ? (
                text.keyQuotes.map((q, idx) => (
                  <div key={idx} className="slate-subcard space-y-1.5 p-3.5 text-xs">
                    <div className="font-serif text-sm italic text-[var(--ink)]">{q.quote}</div>
                    <div className="font-semibold text-[var(--or)]">— {q.speaker}</div>
                    <p className="leading-relaxed text-[var(--mute)]">{q.explanation}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-[var(--mute)]">No dialogue quotes extracted for this chapter.</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
