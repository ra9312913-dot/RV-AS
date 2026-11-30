import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, BookText, NotebookPen, Search as SearchIcon } from 'lucide-react';
import type { AppSettings, BookItem, Flashcard, NotebookPage, RouteEntry } from '../types';
import { dbAll, dbPut } from '../db/studyDb';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';

interface SearchResult {
  id: string;
  kind: 'notebook' | 'textbook' | 'story' | 'flashcard';
  title: string;
  subtitle: string;
  snippet: string;
  subjectId?: string;
  page?: number;
}

interface SearchScreenProps {
  settings: AppSettings;
  onNavigate: (route: RouteEntry) => void;
}

function excerptAround(text: string, queryLower: string, maxLen = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (!queryLower) return clean.slice(0, maxLen);
  const idx = clean.toLowerCase().indexOf(queryLower);
  if (idx === -1) return clean.slice(0, maxLen);
  const start = Math.max(0, idx - 45);
  const slice = clean.slice(start, start + maxLen);
  return (start > 0 ? '...' : '') + slice + (start + maxLen < clean.length ? '...' : '');
}

export const SearchScreen: React.FC<SearchScreenProps> = ({ settings, onNavigate }) => {
  const [query, setQuery] = useState('');
  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [books, setBooks] = useState<BookItem[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [loadedPages, loadedBooks, loadedCards] = await Promise.all([
        dbAll<NotebookPage>('pages'),
        dbAll<BookItem>('books'),
        dbAll<Flashcard>('flashcards'),
      ]);
      if (!active) return;

      // Backfill OCR on any handwritten pages that haven't been indexed yet
      const enrichedPages: NotebookPage[] = [];
      for (const p of loadedPages) {
        if (p.ocrText === undefined && p.strokes.some((s) => s.tool === 'pen')) {
          const ocrText = await recognizeStrokesOffline(p.strokes);
          const updated: NotebookPage = { ...p, ocrText };
          await dbPut('pages', updated);
          enrichedPages.push(updated);
        } else {
          enrichedPages.push(p);
        }
      }
      if (!active) return;
      setPages(enrichedPages);
      setBooks(loadedBooks);
      setCards(loadedCards);
    })();
    return () => {
      active = false;
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Only show results once the user actually types a query (no upfront suggestions)
    if (!q) return [];

    const subjectMap = new Map(settings.subjects.map((s) => [s.id, s.name]));
    const pageIndexById = new Map<string, number>();
    const pagesBySubj = new Map<string, NotebookPage[]>();
    for (const p of pages) {
      const list = pagesBySubj.get(p.subjectId) || [];
      list.push(p);
      pagesBySubj.set(p.subjectId, list);
    }
    for (const list of pagesBySubj.values()) {
      list.sort((a, b) => a.createdAt - b.createdAt);
      list.forEach((p, idx) => pageIndexById.set(p.id, idx + 1));
    }

    const out: SearchResult[] = [];

    for (const p of pages) {
      const subjectName = subjectMap.get(p.subjectId) || 'Notebook';
      const dynNum = pageIndexById.get(p.id) || 1;
      const pageLabel = `Page ${dynNum}`;
      const ocr = (p.ocrText || '').trim();
      const boxText = (p.textBoxes || [])
        .map((b) => b.text)
        .filter(Boolean)
        .join(' ')
        .trim();
      const note = [p.textNote, boxText].filter(Boolean).join(' ').trim();
      const hay = `${subjectName} ${pageLabel} ${dynNum} ${p.title} ${note} ${ocr}`.toLowerCase();

      if (hay.includes(q)) {
        const matchedOcr = ocr.toLowerCase().includes(q);
        const matchedNote = note.toLowerCase().includes(q);
        const rawSnippet = matchedOcr
          ? excerptAround(ocr, q)
          : matchedNote
            ? excerptAround(note, q)
            : note || ocr || 'Handwritten stylus page';

        out.push({
          id: p.id,
          kind: 'notebook',
          title: `${subjectName} — ${pageLabel}`,
          subtitle: `${subjectName} · ${pageLabel} · ${p.strokes.length} strokes${
            matchedOcr || (!note && ocr) ? ' · Handwritten OCR' : ''
          }`,
          snippet: rawSnippet,
          subjectId: p.subjectId,
        });
      }
    }

    for (const b of books) {
      const subjectName = b.subjectId ? subjectMap.get(b.subjectId) || '' : '';
      let matchedPage: number | undefined;
      let matchedSnippet = '';

      if (b.pageTexts && b.pageTexts.length > 0) {
        for (let idx = 0; idx < b.pageTexts.length; idx++) {
          const pgText = b.pageTexts[idx] || '';
          const pageLabel = `page ${idx + 1}`;
          if (pgText.toLowerCase().includes(q) || pageLabel.includes(q)) {
            matchedPage = idx + 1;
            matchedSnippet = excerptAround(pgText, q, 160);
            break;
          }
        }
      }

      const stickyText = Object.values(b.stickyNotes || {})
        .flat()
        .map((n) => n.text)
        .filter(Boolean)
        .join(' ');
      if (matchedPage === undefined && b.stickyNotes) {
        for (const [pgStr, notes] of Object.entries(b.stickyNotes)) {
          const hit = (notes || []).find((n) => n.text.toLowerCase().includes(q));
          if (hit) {
            matchedPage = Number(pgStr);
            matchedSnippet = `Sticky note: ${excerptAround(hit.text, q, 140)}`;
            break;
          }
        }
      }

      const hay = `${subjectName} ${b.title} ${b.author || ''} ${b.extractedText} ${stickyText}`.toLowerCase();
      if (hay.includes(q) || matchedPage !== undefined) {
        out.push({
          id: b.id,
          kind: b.kind,
          title: matchedPage ? `${b.title} (Page ${matchedPage})` : b.title,
          subtitle: `${b.kind === 'textbook' ? 'Textbook' : 'Library'}${
            subjectName ? ` · ${subjectName}` : ''
          } · ${b.format.toUpperCase()}`,
          snippet: matchedSnippet || excerptAround(b.extractedText || '', q, 160),
          subjectId: b.subjectId,
          page: matchedPage,
        });
      }
    }

    for (const f of cards) {
      const subjectName = subjectMap.get(f.subjectId) || 'Study';
      const hay = `${subjectName} ${f.front} ${f.back}`.toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: f.id,
          kind: 'flashcard',
          title: f.front,
          subtitle: `Flashcard · ${subjectName}`,
          snippet: f.back,
          subjectId: f.subjectId,
        });
      }
    }

    return out.slice(0, 40);
  }, [query, pages, books, cards, settings.subjects]);

  const openResult = (r: SearchResult) => {
    if (r.kind === 'notebook' && r.subjectId) {
      const subj = settings.subjects.find((s) => s.id === r.subjectId);
      if (subj) {
        onNavigate({
          name: 'notebook',
          title: `${subj.name} Notebook`,
          subject: subj,
          initialId: r.id,
        });
      }
    } else if (r.kind === 'textbook') {
      onNavigate({
        name: 'textbooks',
        title: 'Textbooks',
        initialId: r.id,
        initialPage: r.page,
      });
    } else if (r.kind === 'story') {
      onNavigate({ name: 'library', title: 'Library', initialId: r.id });
    } else if (r.kind === 'flashcard') {
      onNavigate({ name: 'study', title: 'Study Tools' });
    }
  };

  const trimmedQuery = query.trim();

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-8">
      <div className="slate-card flex items-center gap-3 px-4 py-2.5">
        <SearchIcon className="h-5 w-5 text-[var(--or)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pages, subjects, or textbooks..."
          className="min-h-[44px] flex-1 bg-transparent text-base text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none"
          autoFocus
        />
      </div>

      {!trimmedQuery ? (
        <div className="slate-card p-10 text-center text-sm text-[var(--mute)]">
          Type a subject, page number, or textbook keyword to search your offline vault.
        </div>
      ) : results.length === 0 ? (
        <div className="slate-card p-10 text-center text-[var(--mute)]">
          No matches found for &ldquo;{trimmedQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-2.5">
          {results.map((r) => (
            <button
              key={`${r.kind}-${r.id}`}
              type="button"
              onClick={() => openResult(r)}
              className="slate-card flex w-full items-start gap-3.5 p-4 text-left transition hover:-translate-y-0.5"
            >
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--card2)] text-[var(--or)]">
                {r.kind === 'notebook' && <NotebookPen className="h-5 w-5" />}
                {r.kind === 'textbook' && <BookOpen className="h-5 w-5" />}
                {r.kind === 'story' && <BookText className="h-5 w-5" />}
                {r.kind === 'flashcard' && <SearchIcon className="h-5 w-5" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-base font-semibold text-[var(--ink)]">{r.title}</div>
                <div className="text-xs text-[var(--mute)]">{r.subtitle}</div>
                {r.snippet && (
                  <p className="mt-1 line-clamp-2 text-sm text-[var(--mute)]">{r.snippet}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
