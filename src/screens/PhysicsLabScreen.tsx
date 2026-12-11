import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Compass,
  Eye,
  FileSpreadsheet,
  HelpCircle,
  LayoutGrid,
  Link2,
  Ruler,
  Save,
  Sliders,
  Table2,
  Waves,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { PracticalRecord } from '../types';
import { dbAll, dbPut, uid } from '../db/studyDb';
import {
  CBSE_30_PHYSICS_LABS,
  PHYSICS_FORMULA_SHEET,
  type CbsePhysicsLabDef,
  type PhysicsCategory,
  type PhysicsClassLevel,
  type PhysicsEngineKind,
} from '../utils/cbse30PhysicsCatalog';
import {
  OhmsMeterBridgeBench,
  OpticsBench,
  PendulumBench,
  ResonanceSonometerBench,
  VernierScrewBench,
  type PhysicsBenchSavePayload,
} from '../components/PhysicsLabBenches';
import { PhysicsLabTools } from '../components/PhysicsLabTools';

interface PhysicsLabScreenProps {
  initialLabId?: string;
  initialLinkedPracticalId?: string;
  onOpenPracticals?: () => void;
  onToast: (msg: string) => void;
}

type PrimaryTab =
  | 'mechanics'
  | 'electricity'
  | 'optics'
  | 'waves'
  | 'openbench'
  | 'tools';

type AssistantDrawerTab = 'coach' | 'procedure' | 'formulas' | 'viva';

interface PhysicsJournalEntry {
  id: string;
  time: string;
  module: string;
  action: string;
  observation: string;
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export const PhysicsLabScreen: React.FC<PhysicsLabScreenProps> = ({
  initialLabId,
  initialLinkedPracticalId,
  onOpenPracticals,
  onToast,
}) => {
  const [selectedLabId, setSelectedLabId] = useState<string>(
    initialLabId || CBSE_30_PHYSICS_LABS[0].id
  );
  const [showAll30Drawer, setShowAll30Drawer] = useState<boolean>(false);
  const [classFilter, setClassFilter] = useState<'All' | PhysicsClassLevel>('All');
  const [labSearch, setLabSearch] = useState<string>('');

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('mechanics');
  const [mechanicsRig, setMechanicsRig] = useState<'vernier' | 'pendulum'>('vernier');
  const [openBenchEngine, setOpenBenchEngine] = useState<PhysicsEngineKind>('ohms');

  const [showAssistant, setShowAssistant] = useState<boolean>(false);
  const [assistantTab, setAssistantTab] = useState<AssistantDrawerTab>('coach');
  const [checkedPrereqsByLab, setCheckedPrereqsByLab] = useState<Record<string, string[]>>({});

  const [practicalsList, setPracticalsList] = useState<PracticalRecord[]>([]);
  const [linkedPracticalId, setLinkedPracticalId] = useState<string | null>(
    initialLinkedPracticalId || null
  );
  const [showLinkDrawer, setShowLinkDrawer] = useState<boolean>(false);
  const [latestBenchData, setLatestBenchData] = useState<PhysicsBenchSavePayload | null>(null);

  const [showJournal, setShowJournal] = useState<boolean>(false);
  const [journal, setJournal] = useState<PhysicsJournalEntry[]>([
    {
      id: 'phy-j-init',
      time: nowTimeStr(),
      module: 'Physics Practical',
      action: '30 CBSE Labs Calibrated',
      observation: 'Vernier, Pendulum, Ohm/Bridge, Optical Bench & Acoustic Rig ready.',
    },
  ]);

  const activeLab: CbsePhysicsLabDef = useMemo(
    () => CBSE_30_PHYSICS_LABS.find((l) => l.id === selectedLabId) || CBSE_30_PHYSICS_LABS[0],
    [selectedLabId]
  );

  // Sync initialLabId / initialLinkedPracticalId if launched from Practical Records
  useEffect(() => {
    if (initialLabId) {
      const lab = CBSE_30_PHYSICS_LABS.find((l) => l.id === initialLabId);
      if (lab) {
        launchPhysicsLab(lab);
      }
    }
    if (initialLinkedPracticalId) {
      setLinkedPracticalId(initialLinkedPracticalId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLabId, initialLinkedPracticalId]);

  useEffect(() => {
    dbAll<PracticalRecord>('practicals').then((all) => {
      setPracticalsList(
        [...all].sort((a, b) => a.experimentNumber - b.experimentNumber || a.createdAt - b.createdAt)
      );
    });
  }, []);

  const linkedPractical = useMemo(
    () => practicalsList.find((p) => p.id === linkedPracticalId) || null,
    [practicalsList, linkedPracticalId]
  );

  const logJournal = (module: string, action: string, observation: string) => {
    setJournal((prev) => [
      {
        id: `pj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        time: nowTimeStr(),
        module,
        action,
        observation,
      },
      ...prev.slice(0, 49),
    ]);
  };

  function launchPhysicsLab(lab: CbsePhysicsLabDef) {
    setSelectedLabId(lab.id);
    setShowAll30Drawer(false);
    setLatestBenchData(null);
    if (lab.engineKind === 'vernier' || lab.engineKind === 'pendulum') {
      setPrimaryTab('mechanics');
      setMechanicsRig(lab.engineKind);
    } else if (lab.engineKind === 'ohms') {
      setPrimaryTab('electricity');
    } else if (lab.engineKind === 'optics') {
      setPrimaryTab('optics');
    } else {
      setPrimaryTab('waves');
    }
    logJournal(`Lab ${String(lab.num).padStart(2, '0')}`, 'Selected Experiment', lab.title);
  }

  const filtered30Labs = useMemo(() => {
    const q = labSearch.trim().toLowerCase();
    return CBSE_30_PHYSICS_LABS.filter((l) => {
      if (classFilter !== 'All' && l.classLevel !== classFilter) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.aim.toLowerCase().includes(q) ||
        String(l.num).includes(q)
      );
    });
  }, [classFilter, labSearch]);

  const activeEngine: PhysicsEngineKind = useMemo(() => {
    if (primaryTab === 'mechanics') return mechanicsRig;
    if (primaryTab === 'electricity') return 'ohms';
    if (primaryTab === 'optics') return 'optics';
    if (primaryTab === 'waves') return 'resonance';
    return openBenchEngine;
  }, [primaryTab, mechanicsRig, openBenchEngine]);

  const activePresetVariant = useMemo(() => {
    if (primaryTab === 'openbench') return undefined;
    if (activeLab.engineKind === activeEngine) return activeLab.presetVariant;
    return undefined;
  }, [primaryTab, activeLab, activeEngine]);

  const handleSaveToPractical = async () => {
    if (!linkedPractical) return;
    const payload = latestBenchData;
    const updated: PracticalRecord = {
      ...linkedPractical,
      aim: linkedPractical.aim || activeLab.aim,
      apparatus: linkedPractical.apparatus || activeLab.apparatus.join(', '),
      theory: linkedPractical.theory || activeLab.equation,
      procedure:
        linkedPractical.procedure ||
        activeLab.procedure.map((step, i) => `${i + 1}. ${step}`).join('\n'),
      precautions:
        linkedPractical.precautions ||
        activeLab.precautions.map((p, i) => `${i + 1}. ${p}`).join('\n'),
      observationHeaders: payload?.headers || linkedPractical.observationHeaders,
      observationRows: payload?.rows || linkedPractical.observationRows,
      calculations: payload?.calculations || linkedPractical.calculations,
      result: payload?.result || linkedPractical.result,
      linkedPhysicsLabId: activeLab.id,
      updatedAt: Date.now(),
    };
    await dbPut('practicals', updated);
    setPracticalsList((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    onToast(`Saved observations to Exp #${updated.experimentNumber}`);
  };

  const handleCreateLinkedPractical = async () => {
    const phyRecords = practicalsList.filter((r) => r.subjectId === 'phy');
    const nextExpNo =
      phyRecords.reduce((mx, r) => Math.max(mx, r.experimentNumber), 0) + 1;
    const now = Date.now();
    const rec: PracticalRecord = {
      id: uid(),
      subjectId: 'phy',
      experimentNumber: nextExpNo,
      title: activeLab.title,
      date: new Date().toISOString().slice(0, 10),
      aim: activeLab.aim,
      apparatus: activeLab.apparatus.join(', '),
      theory: activeLab.equation,
      procedure: activeLab.procedure.map((s, i) => `${i + 1}. ${s}`).join('\n'),
      observationHeaders: latestBenchData?.headers || ['Trial', 'Reading 1', 'Reading 2', 'Result'],
      observationRows: latestBenchData?.rows || [{ cells: ['1', '', '', ''] }],
      calculations: latestBenchData?.calculations || activeLab.formulaHint,
      result: latestBenchData?.result || '',
      precautions: activeLab.precautions.map((p, i) => `${i + 1}. ${p}`).join('\n'),
      linkedPhysicsLabId: activeLab.id,
      attachments: [],
      createdAt: now,
      updatedAt: now,
    };
    await dbPut('practicals', rec);
    setPracticalsList((prev) => [...prev, rec]);
    setLinkedPracticalId(rec.id);
    setShowLinkDrawer(false);
    onToast(`Created & linked Physics Practical Exp #${nextExpNo}`);
  };

  const handleLinkExisting = async (rec: PracticalRecord) => {
    const updated: PracticalRecord = {
      ...rec,
      linkedPhysicsLabId: activeLab.id,
      updatedAt: Date.now(),
    };
    await dbPut('practicals', updated);
    setPracticalsList((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setLinkedPracticalId(updated.id);
    setShowLinkDrawer(false);
    onToast(`Linked to Exp #${updated.experimentNumber}`);
  };

  const handleCopyJournal = async () => {
    const txt = journal
      .slice()
      .reverse()
      .map((j) => `[${j.time}] (${j.module}) ${j.action} -> ${j.observation}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      onToast('Physics Lab Journal copied');
    } catch {
      onToast('Journal visible below');
    }
  };

  const togglePrereq = (item: string) => {
    setCheckedPrereqsByLab((prev) => {
      const cur = prev[activeLab.id] || [];
      const next = cur.includes(item) ? cur.filter((x) => x !== item) : [...cur, item];
      return { ...prev, [activeLab.id]: next };
    });
  };

  const formulaCategory: PhysicsCategory =
    primaryTab === 'electricity'
      ? 'Electricity & Circuits'
      : primaryTab === 'optics'
      ? 'Optics & Lenses'
      : primaryTab === 'waves'
      ? 'Waves & Heat'
      : activeLab.category;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      {/* Top Category Navigation + Utility Controls (Matches Virtual Chemistry Lab) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAll30Drawer((v) => !v)}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              showAll30Drawer ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[var(--or)]" />
            All 30 CBSE Labs
          </button>

          {(
            [
              { id: 'mechanics', label: 'Mechanics', icon: Ruler },
              { id: 'electricity', label: 'Electricity & Circuits', icon: Zap },
              { id: 'optics', label: 'Optics & Lenses', icon: Eye },
              { id: 'waves', label: 'Waves & Heat', icon: Waves },
              { id: 'openbench', label: 'Open Bench', icon: Sliders },
              { id: 'tools', label: 'Physics Tools', icon: Wrench },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = primaryTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPrimaryTab(tab.id);
                  setLatestBenchData(null);
                  if (tab.id === 'electricity' && activeLab.engineKind !== 'ohms') {
                    const first = CBSE_30_PHYSICS_LABS.find((l) => l.engineKind === 'ohms');
                    if (first) setSelectedLabId(first.id);
                  } else if (tab.id === 'optics' && activeLab.engineKind !== 'optics') {
                    const first = CBSE_30_PHYSICS_LABS.find((l) => l.engineKind === 'optics');
                    if (first) setSelectedLabId(first.id);
                  } else if (tab.id === 'waves' && activeLab.engineKind !== 'resonance') {
                    const first = CBSE_30_PHYSICS_LABS.find((l) => l.engineKind === 'resonance');
                    if (first) setSelectedLabId(first.id);
                  } else if (tab.id === 'mechanics' && activeLab.category !== 'Mechanics') {
                    const first = CBSE_30_PHYSICS_LABS.find((l) => l.category === 'Mechanics');
                    if (first) setSelectedLabId(first.id);
                  }
                }}
                className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  active ? 'slate-btn-or' : 'slate-btn'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Secondary Sub-Navigation Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (showAssistant && assistantTab === 'coach') {
                setShowAssistant(false);
              } else {
                setShowAssistant(true);
                setAssistantTab('coach');
              }
            }}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showAssistant && assistantTab === 'coach' ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            Lab Assistant
          </button>

          <button
            type="button"
            onClick={() => {
              if (showAssistant && assistantTab === 'procedure') {
                setShowAssistant(false);
              } else {
                setShowAssistant(true);
                setAssistantTab('procedure');
              }
            }}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showAssistant && assistantTab === 'procedure' ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Table2 className="h-4 w-4" />
            Procedure Table
          </button>

          <button
            type="button"
            onClick={() => {
              if (showAssistant && assistantTab === 'formulas') {
                setShowAssistant(false);
              } else {
                setShowAssistant(true);
                setAssistantTab('formulas');
              }
            }}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showAssistant && assistantTab === 'formulas' ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Formula Sheet
          </button>

          <button
            type="button"
            onClick={() => setShowLinkDrawer((v) => !v)}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              linkedPractical || showLinkDrawer ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Link2 className="h-4 w-4" />
            {linkedPractical ? `Exp #${linkedPractical.experimentNumber}` : 'Link Practical'}
          </button>

          <button
            type="button"
            onClick={() => setShowJournal((v) => !v)}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showJournal ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Lab Journal ({journal.length})
          </button>
        </div>
      </div>

      {/* Practical Records Linking Bar */}
      {(linkedPractical || showLinkDrawer) && (
        <div className="slate-card flex flex-col gap-2.5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              {linkedPractical ? (
                <span>
                  <strong className="text-[var(--or)]">
                    Linked Practical Exp #{linkedPractical.experimentNumber}:
                  </strong>{' '}
                  <span className="font-semibold text-[var(--ink)]">{linkedPractical.title}</span>
                </span>
              ) : (
                <span className="text-[var(--mute)]">
                  Link this Physics Practical session to an existing Practical Record or create a new one:
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {linkedPractical && (
                <button
                  type="button"
                  onClick={handleSaveToPractical}
                  className="slate-btn-or flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Readings to Practical
                </button>
              )}
              {linkedPractical && onOpenPracticals && (
                <button
                  type="button"
                  onClick={onOpenPracticals}
                  className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  Open Practical Record
                </button>
              )}
              <button
                type="button"
                onClick={handleCreateLinkedPractical}
                className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                + New Physics Practical Here
              </button>
              {linkedPractical && (
                <button
                  type="button"
                  onClick={() => {
                    setLinkedPracticalId(null);
                    onToast('Unlinked Practical Record');
                  }}
                  className="slate-btn min-h-[34px] rounded-xl px-2.5 text-xs text-[var(--danger)] whitespace-nowrap"
                >
                  Unlink
                </button>
              )}
            </div>
          </div>

          {showLinkDrawer && (
            <div className="grid max-h-[175px] gap-1.5 overflow-y-auto border-t border-[var(--line)] pt-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {practicalsList.map((rec) => {
                const isSel = rec.id === linkedPracticalId;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => handleLinkExisting(rec)}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left text-xs transition ${
                      isSel
                        ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                        : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold text-[var(--or)]">
                      {rec.subjectId.toUpperCase()} · EXP #{rec.experimentNumber}
                    </span>
                    <span className="line-clamp-1 font-semibold">{rec.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Collapsible 30 CBSE Physics Labs Curriculum Drawer */}
      {showAll30Drawer && (
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Class 11', 'Class 12'] as const).map((lvl) => {
                const count =
                  lvl === 'All'
                    ? CBSE_30_PHYSICS_LABS.length
                    : CBSE_30_PHYSICS_LABS.filter((l) => l.classLevel === lvl).length;
                const active = classFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setClassFilter(lvl)}
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                      active ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    {lvl} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={labSearch}
                onChange={(e) => setLabSearch(e.target.value)}
                placeholder="Search any of 30 physics labs..."
                className="slate-input min-h-[38px] w-[220px] py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowAll30Drawer(false)}
                className="slate-btn flex h-[38px] w-[38px] items-center justify-center rounded-xl"
                aria-label="Close catalog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid max-h-[380px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {filtered30Labs.map((lab) => {
              const isSel = lab.id === selectedLabId;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => launchPhysicsLab(lab)}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                    isSel
                      ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                      : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2 font-mono text-[11px] opacity-85">
                    <span className="font-bold text-[var(--or)]">
                      {String(lab.num).padStart(2, '0')} · {lab.classLevel}
                    </span>
                    <span className="truncate">{lab.category}</span>
                  </div>
                  <div className="text-xs font-bold leading-snug">{lab.title}</div>
                  <div className="line-clamp-2 text-[11px] opacity-75">{lab.aim}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Lab Header Banner (Matches Reference Unboxed Header) */}
      {primaryTab !== 'tools' && !showAll30Drawer && (
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--line)] px-1 pb-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mute)]">
              <span className="font-mono font-bold text-[var(--or)]">
                Lab {String(activeLab.num).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[var(--ink)]">{activeLab.classLevel}</span>
              <span aria-hidden="true">·</span>
              <span>
                {primaryTab === 'openbench' ? 'Open Bench Sandbox' : activeLab.category}
              </span>
              {primaryTab !== 'openbench' && (
                <span className="inline-flex items-center gap-1 ml-1">
                  <button
                    type="button"
                    onClick={() => {
                      const idx = CBSE_30_PHYSICS_LABS.findIndex((l) => l.id === activeLab.id);
                      const prev =
                        CBSE_30_PHYSICS_LABS[
                          (idx - 1 + CBSE_30_PHYSICS_LABS.length) % CBSE_30_PHYSICS_LABS.length
                        ];
                      launchPhysicsLab(prev);
                    }}
                    className="slate-btn flex h-6 w-6 items-center justify-center rounded-md"
                    title="Previous CBSE Lab"
                    aria-label="Previous CBSE Lab"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = CBSE_30_PHYSICS_LABS.findIndex((l) => l.id === activeLab.id);
                      const next = CBSE_30_PHYSICS_LABS[(idx + 1) % CBSE_30_PHYSICS_LABS.length];
                      launchPhysicsLab(next);
                    }}
                    className="slate-btn flex h-6 w-6 items-center justify-center rounded-md"
                    title="Next CBSE Lab"
                    aria-label="Next CBSE Lab"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
              {primaryTab === 'openbench'
                ? 'Open Physics Sandbox Workbench'
                : activeLab.title}
            </h2>
            <p className="max-w-3xl text-xs leading-relaxed text-[var(--mute)]">
              {primaryTab === 'openbench'
                ? 'Freely switch between Vernier/Screw Gauge, Simple Pendulum, Ohm’s Law & Meter Bridge, Optical Bench, and Acoustic Resonance setups.'
                : activeLab.aim}
            </p>
          </div>
          <div className="font-mono text-xs font-semibold text-[var(--ink)]">
            {activeLab.equation}
          </div>
        </div>
      )}

      {/* Collapsible Lab Assistant / Procedure Table / Formula Sheet / Viva Drawer */}
      {showAssistant && (
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'coach', label: 'Apparatus & Safety' },
                  { id: 'procedure', label: 'Procedure Table' },
                  { id: 'formulas', label: 'Formula Sheet' },
                  { id: 'viva', label: `Viva Q&A (${activeLab.viva.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAssistantTab(t.id)}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold transition ${
                    assistantTab === t.id ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAssistant(false)}
              className="slate-btn flex h-[34px] w-[34px] items-center justify-center rounded-xl"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {assistantTab === 'coach' && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--or)]">APPARATUS CHECKLIST</div>
                <div className="space-y-1.5">
                  {activeLab.apparatus.map((item) => {
                    const checked = (checkedPrereqsByLab[activeLab.id] || []).includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => togglePrereq(item)}
                        className="slate-subcard flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs"
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            checked ? 'text-[var(--ok)]' : 'text-[var(--mute)]'
                          }`}
                        />
                        <span className={checked ? 'line-through opacity-65' : ''}>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--or)]">LAB PRECAUTIONS</div>
                <ul className="space-y-1.5 text-xs text-[var(--ink)]">
                  {activeLab.precautions.map((p, idx) => (
                    <li key={idx} className="slate-subcard px-3 py-2">
                      <strong className="font-mono text-[var(--or)]">{idx + 1}. </strong>
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {assistantTab === 'procedure' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                    <th className="w-14 py-2 pr-2 font-mono">Step</th>
                    <th className="py-2">Experimental Instruction</th>
                  </tr>
                </thead>
                <tbody>
                  {activeLab.procedure.map((step, idx) => (
                    <tr key={idx} className="border-b border-[var(--line)]/60">
                      <td className="py-2.5 pr-2 font-mono font-bold text-[var(--or)]">
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 leading-relaxed">{step}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {assistantTab === 'formulas' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {PHYSICS_FORMULA_SHEET[formulaCategory].map((f) => (
                <div key={f.symbol} className="slate-subcard p-3 text-xs">
                  <div className="font-bold text-[var(--or)]">{f.symbol}</div>
                  <div className="my-1 font-mono text-sm font-bold text-[var(--ink)]">
                    {f.equation}
                  </div>
                  <div className="text-[var(--mute)]">{f.meaning}</div>
                </div>
              ))}
            </div>
          )}

          {assistantTab === 'viva' && (
            <div className="space-y-2">
              {activeLab.viva.map((v, idx) => (
                <div key={idx} className="slate-subcard p-3 text-xs">
                  <div className="font-bold text-[var(--ink)]">Q: {v.q}</div>
                  <div className="mt-1 text-[var(--mute)]">A: {v.a}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Automated Lab Journal */}
      {showJournal && (
        <div className="slate-card flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--or)]">
              Automated Physics Observation Journal
            </h3>
            <button
              type="button"
              onClick={handleCopyJournal}
              className="slate-btn flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              Copy Report
            </button>
          </div>
          <div className="max-h-[190px] space-y-1.5 overflow-y-auto pr-1 font-mono text-xs">
            {journal.map((entry) => (
              <div
                key={entry.id}
                className="slate-subcard flex flex-wrap items-baseline justify-between gap-2 px-3 py-2"
              >
                <div>
                  <span className="text-[11px] font-bold text-[var(--or)]">[{entry.module}] </span>
                  <span className="font-semibold text-[var(--ink)]">{entry.action}: </span>
                  <span className="font-sans text-[var(--ink)]">{entry.observation}</span>
                </div>
                <span className="text-[10px] text-[var(--mute)] tabular-nums">{entry.time}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mechanics Sub-Selector (Vernier/Screw Gauge vs Simple Pendulum) */}
      {primaryTab === 'mechanics' && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMechanicsRig('vernier')}
            className={`min-h-[36px] rounded-xl px-3.5 text-xs font-semibold transition ${
              mechanicsRig === 'vernier' ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            Vernier Calipers &amp; Screw Gauge
          </button>
          <button
            type="button"
            onClick={() => setMechanicsRig('pendulum')}
            className={`min-h-[36px] rounded-xl px-3.5 text-xs font-semibold transition ${
              mechanicsRig === 'pendulum' ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            Simple Pendulum (L–T² / g)
          </button>
        </div>
      )}

      {/* Open Bench Apparatus Switcher */}
      {primaryTab === 'openbench' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mute)]">
            <Compass className="h-3.5 w-3.5 text-[var(--or)]" />
            Apparatus Bench:
          </span>
          {(
            [
              { id: 'vernier', label: 'Vernier / Screw Gauge' },
              { id: 'pendulum', label: 'Simple Pendulum' },
              { id: 'ohms', label: "Ohm's Law & Meter Bridge" },
              { id: 'optics', label: 'Optical Bench' },
              { id: 'resonance', label: 'Resonance / Sonometer' },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setOpenBenchEngine(b.id)}
              className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition ${
                openBenchEngine === b.id ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      {/* ACTIVE SIMULATION WORKBENCH */}
      {primaryTab === 'tools' ? (
        <PhysicsLabTools />
      ) : activeEngine === 'vernier' ? (
        <VernierScrewBench
          presetVariant={activePresetVariant}
          formulaHint={activeLab.formulaHint}
          onLogJournal={(a, o) => logJournal('Mechanics', a, o)}
          onSyncSave={setLatestBenchData}
          onToast={onToast}
        />
      ) : activeEngine === 'pendulum' ? (
        <PendulumBench
          presetVariant={activePresetVariant}
          formulaHint={activeLab.formulaHint}
          onLogJournal={(a, o) => logJournal('Pendulum', a, o)}
          onSyncSave={setLatestBenchData}
          onToast={onToast}
        />
      ) : activeEngine === 'ohms' ? (
        <OhmsMeterBridgeBench
          presetVariant={activePresetVariant}
          formulaHint={activeLab.formulaHint}
          onLogJournal={(a, o) => logJournal('Circuits', a, o)}
          onSyncSave={setLatestBenchData}
          onToast={onToast}
        />
      ) : activeEngine === 'optics' ? (
        <OpticsBench
          presetVariant={activePresetVariant}
          formulaHint={activeLab.formulaHint}
          onLogJournal={(a, o) => logJournal('Optics', a, o)}
          onSyncSave={setLatestBenchData}
          onToast={onToast}
        />
      ) : (
        <ResonanceSonometerBench
          presetVariant={activePresetVariant}
          formulaHint={activeLab.formulaHint}
          onLogJournal={(a, o) => logJournal('Waves', a, o)}
          onSyncSave={setLatestBenchData}
          onToast={onToast}
        />
      )}
    </div>
  );
};
