import React, { useState } from 'react';
import {
  Aperture,
  Atom,
  BookOpen,
  BookText,
  Bot,
  Brain,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Code2,
  Compass,
  Cpu,
  Feather,
  FlaskConical,
  Gauge,
  Globe2,
  Hexagon,
  LineChart,
  Microscope,
  PenTool,
  Search,
  Settings as SettingsIcon,
  Sigma,
  TestTube2,
  TrendingUp,
} from 'lucide-react';
import type { AppSettings, RouteEntry, Subject } from '../types';
import { ScratchPadModal, type ScratchSubjectId } from '../components/ScratchPadModal';

interface HomeScreenProps {
  settings: AppSettings;
  counts: { pages: number; books: number; cards: number };
  onNavigate: (route: RouteEntry) => void;
  onToggleFingerDraw?: () => void;
  onToast?: (msg: string) => void;
}

function handleCardPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

const SCRATCH_SUBJECTS: Array<{
  id: ScratchSubjectId;
  label: string;
  sublabel: string;
  icon: string;
}> = [
  { id: 'mat', label: 'Maths', sublabel: 'Grid rough sheet', icon: '📐' },
  { id: 'phy', label: 'Physics', sublabel: 'Derivations & rough steps', icon: '🔭' },
  { id: 'che', label: 'Chemistry', sublabel: 'Equations & mole work', icon: '🧪' },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  onNavigate,
  onToggleFingerDraw,
  onToast,
}) => {
  const subjects: Subject[] = settings.subjects || [];
  const [scratchSubject, setScratchSubject] = useState<ScratchSubjectId | null>(null);

  const studyItems: Array<{
    key: string;
    tileClass: string;
    label: string;
    icon: React.ReactNode;
    route: RouteEntry;
  }> = [
    {
      key: 'ai',
      tileClass: 'slate-t1',
      label: 'Novi AI',
      icon: <Bot className="h-[34px] w-[34px]" />,
      route: { name: 'ai', title: 'Novi AI' },
    },
    {
      key: 'graph',
      tileClass: 'slate-t2',
      label: 'Geometry Grapher',
      icon: <LineChart className="h-[28px] w-[28px]" />,
      route: { name: 'graph', title: 'Geometry & Graphing' },
    },
    {
      key: 'textbooks',
      tileClass: 'slate-t3',
      label: 'Textbooks',
      icon: <BookOpen className="h-[28px] w-[28px]" />,
      route: { name: 'textbooks', title: 'Textbooks' },
    },
    {
      key: 'library',
      tileClass: 'slate-t4',
      label: 'Library',
      icon: <BookText className="h-[28px] w-[28px]" />,
      route: { name: 'library', title: 'Library' },
    },
    {
      key: 'litlab',
      tileClass: 'slate-t22',
      label: 'Literature Lab',
      icon: <Feather className="h-[28px] w-[28px]" />,
      route: { name: 'litlab', title: 'Literature Lab' },
    },
    {
      key: 'python',
      tileClass: 'slate-t5',
      label: 'Python Lab',
      icon: <Code2 className="h-[28px] w-[28px]" />,
      route: { name: 'python', title: 'Python Lab' },
    },
    {
      key: 'practicals',
      tileClass: 'slate-t6',
      label: 'Practical Records',
      icon: <FlaskConical className="h-[28px] w-[28px]" />,
      route: { name: 'practicals', title: 'Practical Records' },
    },
    {
      key: 'chemlab',
      tileClass: 'slate-t11',
      label: 'Chemistry Lab',
      icon: <TestTube2 className="h-[28px] w-[28px]" />,
      route: { name: 'chemlab', title: 'Virtual Chemistry Lab' },
    },
    {
      key: 'physicslab',
      tileClass: 'slate-t18',
      label: 'Physics Practical',
      icon: <Gauge className="h-[28px] w-[28px]" />,
      route: { name: 'physicslab', title: 'Physics Practical' },
    },
    {
      key: 'mathlab',
      tileClass: 'slate-t19',
      label: 'Math Lab',
      icon: <Sigma className="h-[28px] w-[28px]" />,
      route: { name: 'mathlab', title: 'Math Lab' },
    },
    {
      key: 'organicchem',
      tileClass: 'slate-t20',
      label: 'Organic & Periodic',
      icon: <Hexagon className="h-[28px] w-[28px]" />,
      route: { name: 'organicchem', title: 'Organic Chem & Periodic Table' },
    },
    {
      key: 'opticslab',
      tileClass: 'slate-t21',
      label: 'Optics Lab',
      icon: <Aperture className="h-[28px] w-[28px]" />,
      route: { name: 'opticslab', title: 'Optics Lab' },
    },
    {
      key: 'atoms',
      tileClass: 'slate-t12',
      label: 'Atoms & Nuclei',
      icon: <Atom className="h-[28px] w-[28px]" />,
      route: { name: 'atoms', title: 'Physics: Atoms & Nuclei' },
    },
    {
      key: 'robotics',
      tileClass: 'slate-t14',
      label: 'Robotics Lab',
      icon: <Cpu className="h-[28px] w-[28px]" />,
      route: { name: 'robotics', title: 'Robotics Lab' },
    },
    {
      key: 'biolab',
      tileClass: 'slate-t17',
      label: 'Biology Lab',
      icon: <Microscope className="h-[28px] w-[28px]" />,
      route: { name: 'biolab', title: 'Biology Lab' },
    },
    {
      key: 'oldmaps',
      tileClass: 'slate-t15',
      label: 'India Old Maps',
      icon: <Compass className="h-[28px] w-[28px]" />,
      route: { name: 'oldmaps', title: 'Old Maps India' },
    },
    {
      key: 'appliedmath',
      tileClass: 'slate-t23',
      label: 'Applied Math Lab',
      icon: <Sigma className="h-[28px] w-[28px]" />,
      route: { name: 'appliedmath', title: 'Applied Math Lab' },
    },
    {
      key: 'accountancy',
      tileClass: 'slate-t25',
      label: 'Accountancy Lab',
      icon: <Briefcase className="h-[28px] w-[28px]" />,
      route: { name: 'accountancy', title: 'Accountancy Lab' },
    },
    {
      key: 'economics',
      tileClass: 'slate-t26',
      label: 'Economics Lab',
      icon: <TrendingUp className="h-[28px] w-[28px]" />,
      route: { name: 'economics', title: 'Economics Lab' },
    },
    {
      key: 'humanities',
      tileClass: 'slate-t27',
      label: 'Humanities Lab',
      icon: <Globe2 className="h-[28px] w-[28px]" />,
      route: { name: 'humanities', title: 'Humanities Lab' },
    },
    {
      key: 'psychology',
      tileClass: 'slate-t28',
      label: 'Psychology Lab',
      icon: <Brain className="h-[28px] w-[28px]" />,
      route: { name: 'psychology', title: 'Psychology Lab' },
    },
    {
      key: 'search',
      tileClass: 'slate-t7',
      label: 'Search',
      icon: <Search className="h-[28px] w-[28px]" />,
      route: { name: 'search', title: 'Search' },
    },
    {
      key: 'study',
      tileClass: 'slate-t8',
      label: 'Study Tools',
      icon: <Clock className="h-[28px] w-[28px]" />,
      route: { name: 'study', title: 'Study Tools' },
    },
    {
      key: 'timetable',
      tileClass: 'slate-t13',
      label: 'Daily Timetable',
      icon: <CalendarDays className="h-[28px] w-[28px]" />,
      route: { name: 'timetable', title: 'Daily Timetable' },
    },
    {
      key: 'testgen',
      tileClass: 'slate-t9',
      label: 'Test Generator',
      icon: <ClipboardCheck className="h-[28px] w-[28px]" />,
      route: { name: 'testgen', title: 'Test Generator' },
    },
    {
      key: 'settings',
      tileClass: 'slate-t10',
      label: 'Settings',
      icon: <SettingsIcon className="h-[28px] w-[28px]" />,
      route: { name: 'settings', title: 'Settings' },
    },
  ];

  const subjectCountStr = String(subjects.length).padStart(2, '0');
  const studyCountStr = String(studyItems.length).padStart(2, '0');

  return (
    <div className="mx-auto flex max-w-[1152px] flex-col gap-[52px]">
      {/* My Notebooks */}
      <section>
        <h2 className="slate-section-heading">
          <span>My Notebooks</span>
          <span className="slate-count-tag tabular-nums">{subjectCountStr}</span>
        </h2>

        <div className="slate-nb-grid">
          {subjects.map((s, idx) => {
            const numLabel = String(idx + 1).padStart(2, '0');
            const shouldSpan2 =
              idx === 0 ||
              (subjects.length === 6 && idx === 5) ||
              (subjects.length > 6 && idx === subjects.length - 1 && subjects.length % 4 === 2);

            return (
              <button
                key={s.id}
                type="button"
                onPointerMove={handleCardPointerMove}
                onClick={() =>
                  onNavigate({
                    name: 'notebook',
                    title: `${s.name} Notebook`,
                    subject: s,
                  })
                }
                style={{ animationDelay: `${Math.min(idx, 8) * 50}ms` }}
                className={`slate-book ${shouldSpan2 ? 'slate-span-2' : ''}`}
              >
                <span className="slate-book-no" aria-hidden="true">
                  {numLabel}
                </span>
                <span className="slate-book-emoji" aria-hidden="true">
                  {s.icon}
                </span>
                <span className="slate-book-name">{s.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Small Rough-Work Scratch Pad Section */}
      <section>
        <h2 className="slate-section-heading">
          <span>Scratch Pad</span>
          <span className="slate-count-tag tabular-nums">03</span>
        </h2>

        <div className="grid gap-3.5 sm:grid-cols-3">
          {SCRATCH_SUBJECTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onPointerMove={handleCardPointerMove}
              onClick={() => setScratchSubject(item.id)}
              className="slate-tile flex min-h-[112px] flex-row items-center justify-between gap-3 px-5 py-4"
            >
              <div className="flex items-center gap-3.5">
                <span className="slate-badge text-2xl" aria-hidden="true">
                  {item.icon}
                </span>
                <div className="text-left">
                  <div className="slate-tile-label text-base">{item.label} Rough Pad</div>
                  <div className="text-xs opacity-70">{item.sublabel}</div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] font-semibold">
                <PenTool className="h-3 w-3 text-[var(--or)]" />
                Open
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Study */}
      <section>
        <h2 className="slate-section-heading">
          <span>Study</span>
          <span className="slate-count-tag tabular-nums">{studyCountStr}</span>
        </h2>

        <div className="slate-st-grid">
          {studyItems.map((item, idx) => (
            <button
              key={item.key}
              type="button"
              onPointerMove={handleCardPointerMove}
              onClick={() => onNavigate(item.route)}
              style={{ animationDelay: `${idx * 50}ms` }}
              className={`slate-tile ${item.tileClass}`}
            >
              <span className="slate-badge">{item.icon}</span>
              <span className="slate-tile-label">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      <ScratchPadModal
        open={scratchSubject !== null}
        initialSubject={scratchSubject || 'mat'}
        fingerDraw={!!settings.fingerDraw}
        onToggleFingerDraw={onToggleFingerDraw}
        onClose={() => setScratchSubject(null)}
        onToast={onToast}
      />
    </div>
  );
};
