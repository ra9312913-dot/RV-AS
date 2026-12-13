import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bluetooth,
  Bot,
  Box,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Circle,
  Columns2,
  Compass,
  Download,
  Eraser,
  FileText,
  Grid,
  Hand,
  Highlighter,
  Magnet,
  Minus,
  MousePointer,
  PenTool,
  Plus,
  Redo2,
  Ruler,
  Square,
  StickyNote as StickyIcon,
  Triangle,
  Type,
  Undo2,
  Usb,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AppSettings, InkTool, NotebookPage, PaperStyle, RouteEntry, Stroke, Subject } from '../types';
import { dbAll, dbPut, uid } from '../db/studyDb';
import { downloadFileOffline } from '../utils/nativeBridge';
import { LOGICAL_H, LOGICAL_W, renderNotebookPageToCanvas } from '../utils/canvasRender';
import { StylusCanvas } from '../components/StylusCanvas';
import { InlineTextbookPane, type PdfHistoryHandle } from '../components/InlineTextbookPane';
import type { PdfOverlayTool } from '../components/AnnotatablePdfCanvas';
import { MathsAssistantPanel } from '../components/MathsAssistantPanel';
import { MATH_SYMBOL_GROUPS, type GeometryTool } from '../utils/geometryTools';
import { UsbImportModal } from '../components/UsbImportModal';
import { BluetoothImportModal } from '../components/BluetoothImportModal';
import { PalmSensitivitySlider } from '../components/PalmSensitivitySlider';

type UnifiedTool = PdfOverlayTool | 'type';

interface NotebookScreenProps {
  subject: Subject;
  settings: AppSettings;
  initialPageId?: string;
  onToggleFingerDraw: () => void;
  onNavigate: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

const INK_COLORS = ['#1d2b3a', '#1d4ed8', '#b3402f', '#15803d', '#7e22ce', '#d97706'];
const HIGHLIGHT_COLORS = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4'];
const PAPER_OPTIONS: Array<{ id: PaperStyle; label: string }> = [
  { id: 'ruled', label: 'Ruled' },
  { id: 'grid', label: 'Grid' },
  { id: 'dot', label: 'Dots' },
  { id: 'axes', label: 'XY Axes' },
  { id: 'isometric', label: '3D Iso' },
  { id: 'blank', label: 'Blank' },
];

const GEOMETRY_SHAPES: Array<{ id: GeometryTool; label: string; icon: React.ReactNode }> = [
  { id: 'line', label: 'Line', icon: <Minus className="h-3.5 w-3.5" /> },
  { id: 'arrow', label: 'Vector', icon: <ArrowUpRight className="h-3.5 w-3.5" /> },
  { id: 'circle', label: 'Circle', icon: <Circle className="h-3.5 w-3.5" /> },
  { id: 'triangle', label: 'Triangle', icon: <Triangle className="h-3.5 w-3.5" /> },
  { id: 'right_triangle', label: 'Right △', icon: <Triangle className="h-3.5 w-3.5" /> },
  { id: 'rect', label: 'Rect', icon: <Square className="h-3.5 w-3.5" /> },
  { id: 'prism3d', label: '3D Box', icon: <Box className="h-3.5 w-3.5" /> },
  { id: 'axes_stamp', label: 'XY Stamp', icon: <Grid className="h-3.5 w-3.5" /> },
];

function isMathsSubject(subject: Subject): boolean {
  return subject.id === 'mat' || /math|geom|trig|calc|alg/i.test(subject.name);
}

function isLanguageSubject(subject: Subject): boolean {
  if (subject.id === 'eng' || subject.id === 'hin') return true;
  return /\b(english|hindi|french|spanish|german|sanskrit|tamil|telugu|kannada|malayalam|marathi|bengali|urdu|arabic|latin|language|literature|grammar|reading|writing)\b/i.test(
    subject.name
  );
}

function isScienceSubject(subject: Subject): boolean {
  if (isLanguageSubject(subject)) return false;
  if (['phy', 'che', 'bio', 'mat', 'sci', 'cs'].includes(subject.id)) return true;
  return /phys|chem|bio|math|geom|trig|calc|alg|sci|comp|astro|geo|econ|stat/i.test(
    subject.name
  );
}

export const NotebookScreen: React.FC<NotebookScreenProps> = ({
  subject,
  settings,
  initialPageId,
  onToggleFingerDraw,
  onNavigate,
  onToast,
  onDataChange,
}) => {
  const isMath = isMathsSubject(subject);
  const isScience = isScienceSubject(subject);
  const [pages, setPages] = useState<NotebookPage[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [showNotes, setShowNotes] = useState(false);
  const [dualView, setDualView] = useState(false);
  const [loading, setLoading] = useState(true);

  // Unified Stylus + Typing Bar state controlling BOTH Notebook and Side Textbook
  const [tool, setTool] = useState<UnifiedTool>('pen');
  const [penColor, setPenColor] = useState<string>(INK_COLORS[0]);
  const [hiColor, setHiColor] = useState<string>(HIGHLIGHT_COLORS[0]);
  const [width, setWidth] = useState<number>(3.5);
  const [notesZoom, setNotesZoom] = useState<number>(1);
  const [redoStack, setRedoStack] = useState<Stroke[]>([]);
  const [activeTarget, setActiveTarget] = useState<'notebook' | 'textbook'>('notebook');
  const [activeTextBoxId, setActiveTextBoxId] = useState<string | null>(null);

  // Science & Maths Geometry Toolkit states
  const [showGeoBar, setShowGeoBar] = useState<boolean>(isScience && isMath);
  const [geometryTool, setGeometryTool] = useState<GeometryTool | null>(null);
  const [dashedLine, setDashedLine] = useState<boolean>(false);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(isScience && isMath);
  const [showRuler, setShowRuler] = useState<boolean>(false);
  const [showProtractor, setShowProtractor] = useState<boolean>(false);
  const [showMathsPanel, setShowMathsPanel] = useState<boolean>(false);
  const [usbOpen, setUsbOpen] = useState<boolean>(false);
  const [btOpen, setBtOpen] = useState<boolean>(false);

  const pagesRef = useRef<NotebookPage[]>([]);
  pagesRef.current = pages;

  const notebookCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfActionsRef = useRef<PdfHistoryHandle>({
    undo: () => {},
    canUndo: false,
  });

  useEffect(() => {
    setShowGeoBar(isScience && isMath);
    setSnapToGrid(isScience && isMath);
    if (!isScience) {
      setGeometryTool(null);
      setDashedLine(false);
      setShowRuler(false);
      setShowProtractor(false);
      setShowMathsPanel(false);
    }
  }, [subject.id, isMath, isScience]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const all = await dbAll<NotebookPage>('pages');
      const filtered = all
        .filter((p) => p.subjectId === subject.id)
        .sort((a, b) => a.createdAt - b.createdAt);

      if (!mounted) return;
      if (filtered.length === 0) {
        const defaultPaper =
          !isScience && (settings.defaultPaper === 'axes' || settings.defaultPaper === 'isometric')
            ? 'ruled'
            : settings.defaultPaper || 'ruled';
        const first: NotebookPage = {
          id: uid(),
          subjectId: subject.id,
          title: '1',
          paper:
            isScience && isMath && (!settings.defaultPaper || settings.defaultPaper === 'ruled')
              ? 'grid'
              : defaultPaper,
          strokes: [],
          textNote: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await dbPut('pages', first);
        if (!mounted) return;
        setPages([first]);
        setActiveId(first.id);
        onDataChange();
      } else {
        setPages(filtered);
        const match = initialPageId && filtered.find((p) => p.id === initialPageId);
        setActiveId(match ? match.id : filtered[filtered.length - 1].id);
      }
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [subject.id, initialPageId, settings.defaultPaper, onDataChange, isMath, isScience]);

  const activePage = pages.find((p) => p.id === activeId) || pages[0];

  const patchPageById = async (pageId: string, patch: Partial<NotebookPage>) => {
    const current = pagesRef.current.find((p) => p.id === pageId);
    if (!current) return;
    const updated: NotebookPage = {
      ...current,
      ...patch,
      updatedAt: Date.now(),
    };
    pagesRef.current = pagesRef.current.map((p) => (p.id === pageId ? updated : p));
    setPages((prev) => prev.map((p) => (p.id === pageId ? updated : p)));
    await dbPut('pages', updated);
  };

  const updatePage = async (patch: Partial<NotebookPage>) => {
    if (!activePage) return;
    await patchPageById(activePage.id, patch);
  };

  const handleStampToCanvas = async (text: string) => {
    if (!activePage) return;
    const existing = activePage.textBoxes || [];
    const offset = (existing.length % 6) * 44;
    const newBox = {
      id: uid(),
      x: Math.min(LOGICAL_W - 420, 110 + (existing.length % 2) * 80),
      y: Math.min(LOGICAL_H - 90, 90 + offset),
      text,
      color: penColor,
      fontSize: 26,
    };
    await updatePage({ textBoxes: [...existing, newBox] });
    setTool('type');
    setGeometryTool(null);
    setActiveTextBoxId(newBox.id);
    onToast('Stamped onto notebook page');
  };

  const handleInsertSymbol = async (sym: string) => {
    if (!activePage) return;
    const boxes = activePage.textBoxes || [];
    if (tool === 'type' && activeTextBoxId && boxes.some((b) => b.id === activeTextBoxId)) {
      await updatePage({
        textBoxes: boxes.map((b) =>
          b.id === activeTextBoxId ? { ...b, text: b.text + sym } : b
        ),
      });
      return;
    }
    await updatePage({
      textNote:
        activePage.textNote +
        (sym.length > 1 && activePage.textNote && !activePage.textNote.endsWith('\n')
          ? '\n' + sym
          : sym),
    });
  };

  const handleAddPage = async () => {
    const nextNum = pages.length + 1;
    const preferredPaper = activePage?.paper || settings.defaultPaper || 'ruled';
    const safePaper =
      !isScience && (preferredPaper === 'axes' || preferredPaper === 'isometric')
        ? 'ruled'
        : preferredPaper;
    const created: NotebookPage = {
      id: uid(),
      subjectId: subject.id,
      title: String(nextNum),
      paper: safePaper,
      strokes: [],
      textNote: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await dbPut('pages', created);
    setPages((prev) => [...prev, created]);
    setActiveId(created.id);
    setRedoStack([]);
    onDataChange();
    onToast(`Added Page ${nextNum}`);
  };

  const handleUnifiedUndo = () => {
    if (dualView && activeTarget === 'textbook') {
      pdfActionsRef.current.undo();
      return;
    }
    if (!activePage || activePage.strokes.length === 0) return;
    const last = activePage.strokes[activePage.strokes.length - 1];
    setRedoStack((r) => [...r, last]);
    updatePage({ strokes: activePage.strokes.slice(0, -1) });
  };

  const handleUnifiedRedo = () => {
    if (redoStack.length === 0 || !activePage) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    updatePage({ strokes: [...activePage.strokes, next] });
  };

  const handleExportPng = async () => {
    if (!activePage) return;
    const canvas = renderNotebookPageToCanvas(
      activePage.strokes,
      activePage.paper,
      undefined,
      activePage.textBoxes
    );
    const url = canvas.toDataURL('image/png');
    const safeSubject = subject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const activeNum = Math.max(1, pages.findIndex((p) => p.id === activePage.id) + 1);
    await downloadFileOffline(`${safeSubject}-page-${activeNum}.png`, url, 'image/png');
    onToast(`Saved page ${activeNum} as PNG`);
  };

  if (loading || !activePage) {
    return (
      <div className="flex h-64 items-center justify-center text-base text-[var(--mute)]">
        Opening {subject.name} notebook...
      </div>
    );
  }

  const activePageNumber = Math.max(1, pages.findIndex((p) => p.id === activePage.id) + 1);

  const activeColors = tool === 'highlighter' ? HIGHLIGHT_COLORS : INK_COLORS;
  const currentColor = tool === 'highlighter' ? hiColor : penColor;
  const notebookTool: InkTool = tool === 'read' || tool === 'type' || tool === 'sticky' ? 'pen' : tool;
  const paperOptions = isScience
    ? PAPER_OPTIONS
    : PAPER_OPTIONS.filter((p) => p.id !== 'axes' && p.id !== 'isometric');

  return (
    <div className={`mx-auto space-y-2.5 pb-6 ${dualView ? 'max-w-[1600px]' : 'max-w-6xl'}`}>
      {/* Row 1: Page Tabs & Mode Switches */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-xl text-white"
            style={{ backgroundColor: subject.color }}
          >
            {subject.icon}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {pages.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Page ${idx + 1}`}
                onClick={() => {
                  setActiveId(p.id);
                  setRedoStack([]);
                }}
                className={`min-h-[44px] min-w-[44px] rounded-xl px-3.5 text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 transition ${
                  p.id === activePage.id ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                {idx + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={handleAddPage}
              aria-label="Add new page"
              title="Add page"
              className="slate-btn-or flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-3 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isScience && (
            <>
              <button
                type="button"
                onClick={() => setShowGeoBar((v) => !v)}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
                  showGeoBar ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                <Compass className="h-4 w-4 text-[var(--or)]" />
                Geometry
              </button>
              <button
                type="button"
                onClick={() => setShowMathsPanel((v) => !v)}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
                  showMathsPanel ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                <Calculator className="h-4 w-4" />
                Calc &amp; Formulas
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setDualView((v) => !v);
              if (dualView) setActiveTarget('notebook');
            }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
              dualView ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Columns2 className="h-4 w-4" />
            {dualView ? 'Hide Textbook' : 'Side Textbook'}
          </button>
          <button
            type="button"
            onClick={() => setUsbOpen(true)}
            className="slate-btn flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0"
            title="Import notes or reference PDFs directly from USB drive"
          >
            <Usb className="h-4 w-4 text-[var(--or)]" />
            USB
          </button>
          <button
            type="button"
            onClick={() => setBtOpen(true)}
            className="slate-btn flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0"
            title="Receive or send notes & reference PDFs via Bluetooth"
          >
            <Bluetooth className="h-4 w-4 text-[var(--or)]" />
            Bluetooth
          </button>
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 ${
              showNotes ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <FileText className="h-4 w-4" />
            Typed Notes
          </button>
          <button
            type="button"
            onClick={() =>
              onNavigate({
                name: 'ai',
                title: 'Novi AI',
                subject,
              })
            }
            className="slate-btn-inv flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Bot className="h-4 w-4 text-[var(--or)]" />
            Novi AI
          </button>
        </div>
      </div>

      {/* Row 2: ONE Unified Stylus Bar for BOTH Notebook & Side Textbook */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2.5 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTool('pen');
              setGeometryTool(null);
            }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
              tool === 'pen' && !geometryTool ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <PenTool className="h-4 w-4" />
            Pen
          </button>
          <button
            type="button"
            onClick={() => {
              setTool('highlighter');
              setGeometryTool(null);
            }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
              tool === 'highlighter' ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Highlighter className="h-4 w-4" />
            Highlight
          </button>
          <button
            type="button"
            onClick={() => {
              setTool('eraser');
              setGeometryTool(null);
            }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
              tool === 'eraser' ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Eraser className="h-4 w-4" />
            Eraser
          </button>
          <button
            type="button"
            onClick={() => {
              setTool('type');
              setGeometryTool(null);
            }}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
              tool === 'type' ? 'slate-btn-or' : 'slate-btn'
            }`}
            title="Tap anywhere on the notebook page to type with keyboard"
          >
            <Type className="h-4 w-4" />
            Type
          </button>
          {dualView && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTool('read');
                  setGeometryTool(null);
                }}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
                  tool === 'read' ? 'slate-btn-or' : 'slate-btn'
                }`}
                title="Scroll PDF with stylus without marking"
              >
                <MousePointer className="h-4 w-4" />
                Scroll PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setTool('sticky');
                  setGeometryTool(null);
                  setActiveTarget('textbook');
                }}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition ${
                  tool === 'sticky' ? 'slate-btn-or' : 'slate-btn'
                }`}
                title="Tap on the side textbook page to paste a small sticky note"
              >
                <StickyIcon className="h-4 w-4" />
                Sticky
              </button>
            </>
          )}

          {tool !== 'eraser' && tool !== 'read' && tool !== 'sticky' && (
            <>
              <div className="mx-0.5 h-7 w-px bg-[var(--line)]" />
              <div className="flex items-center gap-2 px-1">
                {activeColors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select color ${c}`}
                    onClick={() => (tool === 'highlighter' ? setHiColor(c) : setPenColor(c))}
                    className={`h-10 w-10 rounded-full border-2 transition ${
                      currentColor === c
                        ? 'scale-110 border-[var(--ink)] ring-2 ring-[var(--or)]/50'
                        : 'border-white shadow-sm'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5 px-1">
            {[
              { label: 'Fine', val: 2.5 },
              { label: 'Med', val: 4.5 },
              { label: 'Bold', val: 7.5 },
            ].map((sz) => (
              <button
                key={sz.label}
                type="button"
                onClick={() => setWidth(sz.val)}
                className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold ${
                  width === sz.val ? 'slate-btn-or' : 'slate-btn'
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        {/* Shared History, Paper, Stylus/Finger Mode, Notes Zoom & Export */}
        <div className="flex flex-wrap items-center gap-2">
          {dualView && (
            <div className="flex items-center rounded-xl border border-[var(--line)] bg-[var(--bg)] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTarget('textbook')}
                className={`min-h-[40px] rounded-lg px-3 ${
                  activeTarget === 'textbook' ? 'slate-btn-or' : 'text-[var(--mute)]'
                }`}
              >
                PDF
              </button>
              <button
                type="button"
                onClick={() => setActiveTarget('notebook')}
                className={`min-h-[40px] rounded-lg px-3 ${
                  activeTarget === 'notebook' ? 'slate-btn-inv' : 'text-[var(--mute)]'
                }`}
              >
                Notes
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleUnifiedUndo}
            aria-label="Undo"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
            title={dualView ? `Undo (${activeTarget})` : 'Undo'}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleUnifiedRedo}
            disabled={redoStack.length === 0 || (dualView && activeTarget === 'textbook')}
            aria-label="Redo"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <select
            aria-label="Paper style"
            value={
              !isScience && (activePage.paper === 'axes' || activePage.paper === 'isometric')
                ? 'ruled'
                : activePage.paper
            }
            onChange={(e) => updatePage({ paper: e.target.value as PaperStyle })}
            className="slate-input min-h-[44px] px-3 text-sm font-medium"
          >
            {paperOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleFingerDraw}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              settings.fingerDraw ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
            title="Toggle palm rejection (Stylus-only vs Finger + Stylus)"
          >
            <Hand className="h-4 w-4" />
            {settings.fingerDraw ? 'Finger: On' : 'Stylus Only'}
          </button>

          <PalmSensitivitySlider />

          <div className="flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-1">
            <button
              type="button"
              onClick={() => setNotesZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              aria-label="Zoom out notes"
              className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-lg text-[var(--ink)]"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setNotesZoom(1)}
              className="min-h-[44px] px-1.5 text-xs font-semibold text-[var(--ink)] tabular-nums"
              title="Reset notes zoom"
            >
              {Math.round(notesZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setNotesZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
              aria-label="Zoom in notes"
              className="flex min-h-[44px] min-w-[40px] items-center justify-center rounded-lg text-[var(--ink)]"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportPng}
            aria-label="Export PNG"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
            title="Save page as PNG"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Row 3: Geometry & Precision Instruments Bar (Science & Maths Notebooks Only) */}
      {isScience && showGeoBar && (
        <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {GEOMETRY_SHAPES.map((g) => {
              const active = geometryTool === g.id && tool === 'pen';
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setGeometryTool(null);
                    } else {
                      setTool('pen');
                      setGeometryTool(g.id);
                    }
                  }}
                  className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                    active ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  {g.icon}
                  {g.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDashedLine((v) => !v)}
              className={`min-h-[44px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                dashedLine ? 'slate-btn-inv' : 'slate-btn'
              }`}
              title="Toggle dashed construction lines"
            >
              {dashedLine ? 'Dashed: On' : 'Dashed'}
            </button>
            <button
              type="button"
              onClick={() => setSnapToGrid((v) => !v)}
              className={`flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                snapToGrid ? 'slate-btn-inv' : 'slate-btn'
              }`}
              title="Snap endpoints to grid & 15° angles"
            >
              <Magnet className="h-3.5 w-3.5" />
              {snapToGrid ? 'Snap: On' : 'Snap'}
            </button>
            <button
              type="button"
              onClick={() => setShowRuler((v) => !v)}
              className={`flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                showRuler ? 'slate-btn-or' : 'slate-btn'
              }`}
              title="Show movable straight-edge ruler on canvas"
            >
              <Ruler className="h-3.5 w-3.5" />
              Ruler
            </button>
            <button
              type="button"
              onClick={() => setShowProtractor((v) => !v)}
              className={`flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                showProtractor ? 'slate-btn-or' : 'slate-btn'
              }`}
              title="Show 180° protractor & angle stamper"
            >
              <Compass className="h-3.5 w-3.5" />
              Protractor
            </button>
          </div>
        </div>
      )}

      {/* Optional Scientific Calculator, Geometry Solvers & Formula Sheet (Science & Maths Only) */}
      {isScience && showMathsPanel && (
        <MathsAssistantPanel
          onStampText={handleStampToCanvas}
          onClose={() => setShowMathsPanel(false)}
        />
      )}

      {/* Main Content: Optional Side-by-Side Dual View */}
      <div className={dualView ? 'grid grid-cols-1 items-start gap-3 sm:grid-cols-2' : 'space-y-3'}>
        {dualView && (
          <InlineTextbookPane
            subject={subject}
            subjects={settings.subjects}
            fingerDraw={!!settings.fingerDraw}
            externalTool={tool === 'type' ? 'read' : tool}
            externalColor={currentColor}
            externalWidth={width}
            onInteract={() => setActiveTarget('textbook')}
            onRegisterActions={(h) => {
              pdfActionsRef.current = h;
            }}
            onClose={() => {
              setDualView(false);
              setActiveTarget('notebook');
            }}
            onAskAi={(bookTitle, pageNumber) =>
              onNavigate({
                name: 'ai',
                title: 'Novi AI',
                subject,
                initialPrompt: `${bookTitle} page ${pageNumber}`,
              })
            }
            onToast={onToast}
            onDataChange={onDataChange}
          />
        )}

        <div className="min-w-0 space-y-3">
          {tool === 'type' && (
            <div className="slate-subcard space-y-2 border-[var(--or)]/40 bg-[var(--or-soft)] px-3.5 py-2.5 text-xs text-[var(--ink)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Typing mode:</strong>{' '}
                  {isScience
                    ? 'Tap anywhere on the page below to type, or tap a symbol to insert.'
                    : 'Tap anywhere on the page below to type directly with your keyboard.'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNotes(true)}
                  className="slate-btn-inv min-h-[34px] rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0"
                >
                  Open Typed Notes
                </button>
              </div>
              {isScience && (
                <div className="flex flex-wrap gap-1">
                  {MATH_SYMBOL_GROUPS.map((sym) => (
                    <button
                      key={sym.label}
                      type="button"
                      onMouseDown={(ev) => ev.preventDefault()}
                      onClick={() => handleInsertSymbol(sym.label)}
                      className="slate-btn min-h-[34px] min-w-[34px] rounded-lg px-2 text-xs font-medium"
                    >
                      {sym.display}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {showNotes && (
            <div className="slate-card p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="typed-note-area" className="text-sm font-medium text-[var(--ink)]">
                  Typed Notes
                </label>
                <span className="text-xs text-[var(--mute)] tabular-nums">
                  {activePage.textNote.length} chars · Auto-saved
                </span>
              </div>
              {isScience && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {MATH_SYMBOL_GROUPS.map((sym) => (
                    <button
                      key={sym.label}
                      type="button"
                      onClick={() => handleInsertSymbol(sym.label)}
                      className="slate-btn min-h-[34px] min-w-[34px] rounded-lg px-2 text-xs font-medium"
                    >
                      {sym.display}
                    </button>
                  ))}
                </div>
              )}
              <textarea
                id="typed-note-area"
                rows={4}
                value={activePage.textNote}
                onChange={(e) => updatePage({ textNote: e.target.value })}
                placeholder={`Type key notes or summaries for ${subject.name}...`}
                className="slate-input w-full p-3 text-base"
              />
            </div>
          )}

          {/* Dynamic Top Page Indicator */}
          <div className="flex items-center justify-between px-1 text-xs font-semibold text-[var(--mute)] tabular-nums">
            <span className="font-serif-display text-sm italic text-[var(--ink)]">
              Page {activePageNumber}
            </span>
            <span>
              Page {activePageNumber} of {pages.length}
            </span>
          </div>

          {/* Distraction-Free Stylus, Geometry & Typing Canvas */}
          <StylusCanvas
            hideToolbar
            canvasElementRef={notebookCanvasRef}
            strokes={activePage.strokes}
            paper={
              !isScience && (activePage.paper === 'axes' || activePage.paper === 'isometric')
                ? 'ruled'
                : activePage.paper
            }
            fingerDraw={!!settings.fingerDraw}
            externalTool={notebookTool}
            externalColor={currentColor}
            externalWidth={width}
            externalZoom={notesZoom}
            textMode={tool === 'type'}
            textBoxes={activePage.textBoxes || []}
            onChangeTextBoxes={(textBoxes) => updatePage({ textBoxes })}
            activeTextId={activeTextBoxId}
            onActiveTextIdChange={setActiveTextBoxId}
            geometryTool={isScience && tool === 'pen' ? geometryTool : null}
            dashedLine={isScience ? dashedLine : false}
            snapToGrid={isScience ? snapToGrid : false}
            showRuler={isScience ? showRuler : false}
            showProtractor={isScience ? showProtractor : false}
            onChangeZoom={setNotesZoom}
            onInteract={() => setActiveTarget('notebook')}
            onToggleFingerDraw={onToggleFingerDraw}
            onChangeStrokes={(strokes: Stroke[]) => {
              setRedoStack([]);
              updatePage({ strokes });
            }}
            onChangePaper={(paper: PaperStyle) => updatePage({ paper })}
            onToast={onToast}
          />

          {/* Dynamic Bottom Page Bar */}
          <div className="slate-subcard flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium text-[var(--mute)] tabular-nums">
            <button
              type="button"
              disabled={activePageNumber <= 1}
              onClick={() => {
                const prev = pages[activePageNumber - 2];
                if (prev) {
                  setActiveId(prev.id);
                  setRedoStack([]);
                }
              }}
              className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>

            <span className="font-semibold text-[var(--ink)]">
              Page {activePageNumber} of {pages.length}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activePageNumber >= pages.length}
                onClick={() => {
                  const next = pages[activePageNumber];
                  if (next) {
                    setActiveId(next.id);
                    setRedoStack([]);
                  }
                }}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleAddPage}
                className="slate-btn-or flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Page {pages.length + 1}
              </button>
            </div>
          </div>
        </div>
      </div>

      <UsbImportModal
        open={usbOpen}
        mode="notebook"
        subjects={settings.subjects}
        targetSubject={subject}
        activeNotebookPage={activePage}
        onClose={() => setUsbOpen(false)}
        onImportedNotebookPage={(page) => {
          setPages((prev) => [...prev, page]);
          setActiveId(page.id);
          setRedoStack([]);
          onDataChange();
        }}
        onImportedBook={() => {
          setDualView(true);
          onDataChange();
        }}
        onToast={onToast}
      />

      <BluetoothImportModal
        open={btOpen}
        mode="notebook"
        subjects={settings.subjects}
        targetSubject={subject}
        activeNotebookPage={activePage}
        onClose={() => setBtOpen(false)}
        onImportedNotebookPage={(page) => {
          setPages((prev) => [...prev, page]);
          setActiveId(page.id);
          setRedoStack([]);
          onDataChange();
        }}
        onImportedBook={() => {
          setDualView(true);
          onDataChange();
        }}
        onToast={onToast}
      />
    </div>
  );
};
