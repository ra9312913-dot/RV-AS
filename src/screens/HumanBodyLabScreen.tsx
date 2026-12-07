import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Focus,
  Layers,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import '../humanBodyLab/humanBodyLab.css';
import {
  BODY_SYSTEMS,
  ORGAN_MAP,
  ORGANS,
  SYSTEM_MAP,
  type BodySystemId,
  type OrganSpec,
} from '../humanBodyLab/data/anatomyData';
import {
  HumanBodyViewer,
  type BodyViewPreset,
  type LandmarkProjection,
  type SliceAxis,
} from '../humanBodyLab/core/HumanBodyViewer';

type SubTab = 'explorer' | 'systems' | 'inspector' | 'quiz';

interface HumanBodyLabScreenProps {
  embedded?: boolean;
  onToast?: (msg: string) => void;
}

const DEFAULT_VISIBILITY: Record<BodySystemId, boolean> = {
  skeletal: true,
  muscular: false,
  cardiovascular: true,
  respiratory: true,
  nervous: true,
  digestive: true,
  urinary: true,
  endocrine: true,
};

export const HumanBodyLabScreen: React.FC<HumanBodyLabScreenProps> = ({
  embedded = false,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('explorer');
  const [selectedOrganId, setSelectedOrganId] = useState<string>('heart');
  const [hoveredOrganId, setHoveredOrganId] = useState<string | null>(null);
  const [sysVis, setSysVis] = useState<Record<BodySystemId, boolean>>(DEFAULT_VISIBILITY);
  const [xray, setXRay] = useState<boolean>(false);
  const [shellMode, setShellMode] = useState<'ghost' | 'hidden'>('ghost');
  const [explode, setExplode] = useState<number>(0);
  const [isolate, setIsolate] = useState<boolean>(false);
  const [sliceAxis, setSliceAxis] = useState<SliceAxis>('none');
  const [sliceOffset, setSliceOffset] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [showLandmarks, setShowLandmarks] = useState<boolean>(true);
  const [physioPlaying, setPhysioPlaying] = useState<boolean>(true);
  const [bpm, setBpm] = useState<number>(72);
  const [activePreset, setActivePreset] = useState<BodyViewPreset>('iso');
  const [landmarks, setLandmarks] = useState<LandmarkProjection[]>([]);
  const [systemFilter, setSystemFilter] = useState<BodySystemId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [panelsOpen, setPanelsOpen] = useState<boolean>(true);

  // Interactive 3D Quiz State
  const [quizSystem, setQuizSystem] = useState<BodySystemId | 'all'>('all');
  const [quizActive, setQuizActive] = useState<boolean>(false);
  const [quizQueue, setQuizQueue] = useState<OrganSpec[]>([]);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizResults, setQuizResults] = useState<Array<'ok' | 'hint' | 'skip' | null>>([]);
  const [quizHintVisible, setQuizHintVisible] = useState<boolean>(false);
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HumanBodyViewer | null>(null);

  const selectedOrgan = ORGAN_MAP[selectedOrganId] || ORGANS[0];
  const currentSystem = SYSTEM_MAP[selectedOrgan.systemId];

  const filteredOrgans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ORGANS.filter((o) => {
      if (systemFilter !== 'all' && o.systemId !== systemFilter) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.latinName.toLowerCase().includes(q) ||
        o.region.toLowerCase().includes(q) ||
        o.tag.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, systemFilter]);

  const handleOrganSelection = useCallback(
    (organId: string | null) => {
      if (!organId || !ORGAN_MAP[organId]) return;

      if (quizActive && subTab === 'explorer') {
        const target = quizQueue[quizIndex];
        if (target) {
          if (organId === target.id) {
            setQuizResults((prev) => {
              const next = [...prev];
              next[quizIndex] = quizHintVisible ? 'hint' : 'ok';
              return next;
            });
            setQuizFeedback({
              ok: true,
              msg: `Correct — ${target.name}!`,
            });
            setSelectedOrganId(organId);
            window.setTimeout(() => {
              setQuizFeedback(null);
              setQuizHintVisible(false);
              setQuizIndex((i) => i + 1);
            }, 950);
          } else {
            const tapped = ORGAN_MAP[organId];
            setQuizFeedback({
              ok: false,
              msg: `That is ${tapped.name.split('(')[0].trim()} — try again or use a hint.`,
            });
          }
          return;
        }
      }

      setSelectedOrganId(organId);
    },
    [quizActive, quizHintVisible, quizIndex, quizQueue, subTab]
  );

  // Mount Three.js HumanBodyViewer
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host || subTab !== 'explorer') return;

    let viewer: HumanBodyViewer | null = null;
    try {
      viewer = new HumanBodyViewer(host, {
        onSelectOrgan: handleOrganSelection,
        onHoverOrgan: (id) => setHoveredOrganId(id),
        onLandmarksUpdate: (pins) => setLandmarks(pins),
        onContextLost: () => onToast?.('3D WebGL context paused — tap Reset View to restore'),
      });
      viewerRef.current = viewer;
      setWebglError(null);
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : 'Unable to start 3D WebGL canvas');
    }

    return () => {
      if (viewer) {
        viewer.dispose();
      }
      viewerRef.current = null;
    };
    // Mount when returning to explorer tab; sync props via effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab]);

  const selectHandlerRef = useRef(handleOrganSelection);
  selectHandlerRef.current = handleOrganSelection;

  // Re-wire quiz/selection tap callback cleanly via public setter
  useEffect(() => {
    viewerRef.current?.setCallbacks({
      onSelectOrgan: (id) => selectHandlerRef.current(id),
    });
  }, [handleOrganSelection]);

  // Sync viewer parameters cleanly
  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    v.setSystemVisibility(sysVis);
    v.setExplode(explode);
    v.setXRay(xray);
    v.setShellMode(shellMode);
    v.setSelectedOrgan(selectedOrganId);
    v.setIsolateOrgan(isolate ? selectedOrganId : null);
    v.setSlice(sliceAxis, sliceOffset);
    v.setAutoRotate(autoRotate);
    v.setPhysiology(physioPlaying, bpm);
    v.setShowLandmarks(showLandmarks);
  }, [
    sysVis,
    explode,
    xray,
    shellMode,
    selectedOrganId,
    isolate,
    sliceAxis,
    sliceOffset,
    autoRotate,
    physioPlaying,
    bpm,
    showLandmarks,
    subTab,
  ]);

  const jumpToOrganIn3D = (organ: OrganSpec) => {
    setSelectedOrganId(organ.id);
    setSysVis((prev) => ({ ...prev, [organ.systemId]: true }));
    setSubTab('explorer');
    window.setTimeout(() => {
      viewerRef.current?.focusOrgan(organ.id, true);
    }, 60);
  };

  const toggleSystem = (sysId: BodySystemId) => {
    setSysVis((prev) => ({ ...prev, [sysId]: !prev[sysId] }));
  };

  const showAllSystems = () => {
    setSysVis({
      skeletal: true,
      muscular: true,
      cardiovascular: true,
      respiratory: true,
      nervous: true,
      digestive: true,
      urinary: true,
      endocrine: true,
    });
  };

  const isolateSingleSystem = (sysId: BodySystemId) => {
    const next: Record<BodySystemId, boolean> = {
      skeletal: false,
      muscular: false,
      cardiovascular: false,
      respiratory: false,
      nervous: false,
      digestive: false,
      urinary: false,
      endocrine: false,
    };
    next[sysId] = true;
    setSysVis(next);
    const first = ORGANS.find((o) => o.systemId === sysId);
    if (first) setSelectedOrganId(first.id);
  };

  const startQuiz = (filterSys: BodySystemId | 'all' = quizSystem) => {
    const pool = ORGANS.filter((o) => filterSys === 'all' || o.systemId === filterSys);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(8, pool.length));
    setQuizQueue(shuffled);
    setQuizIndex(0);
    setQuizResults(new Array(shuffled.length).fill(null));
    setQuizHintVisible(false);
    setQuizFeedback(null);
    setQuizActive(true);
    setIsolate(false);
    if (filterSys === 'all') {
      showAllSystems();
    } else {
      isolateSingleSystem(filterSys);
    }
    setSubTab('explorer');
  };

  const skipQuizQuestion = () => {
    setQuizResults((prev) => {
      const next = [...prev];
      next[quizIndex] = 'skip';
      return next;
    });
    setQuizFeedback(null);
    setQuizHintVisible(false);
    setQuizIndex((i) => i + 1);
  };

  const activeQuizTarget = quizActive && quizIndex < quizQueue.length ? quizQueue[quizIndex] : null;
  const quizDone = quizActive && quizQueue.length > 0 && quizIndex >= quizQueue.length;
  const quizScore = quizResults.filter((r) => r === 'ok' || r === 'hint').length;

  return (
    <div className={`hb-root ${embedded ? 'is-embedded' : ''}`}>
      {/* Top Sub-Navigation matching Slate + Safety Orange Lab */}
      <header className="hb-top">
        <div className="hb-brand">
          <Activity className="h-5 w-5 text-[var(--accent)]" />
          <span>Human Anatomy 3D</span>
          <span className="hb-chip">{ORGANS.length} Organs</span>
        </div>

        <nav className="hb-nav" aria-label="Human Body Lab tabs">
          <button
            type="button"
            className={`hb-nav-btn ${subTab === 'explorer' && !quizActive ? 'is-active' : ''}`}
            onClick={() => {
              setQuizActive(false);
              setSubTab('explorer');
            }}
          >
            3D Atlas
          </button>
          <button
            type="button"
            className={`hb-nav-btn ${subTab === 'systems' ? 'is-active' : ''}`}
            onClick={() => setSubTab('systems')}
          >
            Systems ({BODY_SYSTEMS.length})
          </button>
          <button
            type="button"
            className={`hb-nav-btn ${subTab === 'inspector' ? 'is-active' : ''}`}
            onClick={() => setSubTab('inspector')}
          >
            Organ Inspector
          </button>
          <button
            type="button"
            className={`hb-nav-btn ${quizActive || subTab === 'quiz' ? 'is-active' : ''}`}
            onClick={() => setSubTab('quiz')}
          >
            Anatomy Quiz
          </button>
        </nav>

        <div className="flex items-center gap-2">
          {subTab === 'explorer' && (
            <button
              type="button"
              onClick={() => setPanelsOpen((v) => !v)}
              className="hb-btn hb-btn--sm"
            >
              <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
              {panelsOpen ? 'Hide HUD' : 'Show HUD'}
            </button>
          )}
        </div>
      </header>

      {/* ── TAB 1: FULL-BLEED 3D EXPLORER ────────────────────────────────────── */}
      {subTab === 'explorer' && (
        <section className="hb-stage" aria-label="Interactive 3D Human Body Atlas">
          <div ref={canvasHostRef} className="hb-canvas-wrap" />

          {webglError && (
            <div className="hb-frost absolute left-1/2 top-1/2 z-20 max-w-sm -translate-x-1/2 -translate-y-1/2 p-5 text-center">
              <p className="font-semibold text-[var(--ink)]">3D WebGL Unavailable</p>
              <p className="mt-1 text-xs text-[var(--muted)]">{webglError}</p>
            </div>
          )}

          {/* Projected 3D Landmark Pins */}
          {showLandmarks && landmarks.length > 0 && !quizActive && (
            <div className="hb-pins" aria-hidden="true">
              {landmarks.map((pin) => {
                if (!pin.visible) return null;
                const isActive = pin.id === selectedOrganId || pin.id === hoveredOrganId;
                if (!isActive && landmarks.length > 14 && pin.id !== selectedOrganId) {
                  // Keep canvas readable: show key selected/hovered + major pins when dense
                  const major = ['cerebrum', 'heart', 'right_lung', 'liver', 'stomach', 'kidneys', 'rib_cage', 'skull'].includes(pin.id);
                  if (!major) return null;
                }
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => handleOrganSelection(pin.id)}
                    style={{
                      transform: `translate(${Math.round(pin.x)}px, ${Math.round(pin.y)}px) translate(-50%, -120%)`,
                    }}
                    className={`hb-pin ${isActive ? 'is-active' : ''}`}
                  >
                    <span
                      className="hb-pin-dot"
                      style={{ backgroundColor: isActive ? '#fff' : pin.color }}
                    />
                    <span>{pin.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Left Frosted HUD: Active Organ Card + Systems Filter */}
          {panelsOpen && (
            <div className="hb-left-hud">
              {quizActive ? (
                <div className="hb-frost hb-hud-card space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="hb-kicker">3D Anatomy Quiz</span>
                    <button
                      type="button"
                      onClick={() => setQuizActive(false)}
                      className="hb-btn hb-btn--sm"
                    >
                      Exit
                    </button>
                  </div>

                  {!quizDone && activeQuizTarget ? (
                    <>
                      <div className="flex gap-1">
                        {quizResults.map((res, idx) => (
                          <div
                            key={idx}
                            className="h-1.5 flex-1 rounded-full"
                            style={{
                              backgroundColor:
                                idx === quizIndex
                                  ? 'var(--accent)'
                                  : res === 'ok'
                                  ? 'var(--ok)'
                                  : res === 'hint'
                                  ? '#eab308'
                                  : res === 'skip'
                                  ? 'var(--bad)'
                                  : 'var(--line)',
                            }}
                          />
                        ))}
                      </div>
                      <p className="text-xs font-mono text-[var(--muted)]">
                        QUESTION {quizIndex + 1} / {quizQueue.length} · {SYSTEM_MAP[activeQuizTarget.systemId].shortName}
                      </p>
                      <p className="text-sm font-semibold leading-snug text-[var(--ink)]">
                        {activeQuizTarget.quizPrompt}
                      </p>

                      {quizFeedback && (
                        <div
                          className="rounded-xl px-3 py-2 text-xs font-semibold"
                          style={{
                            backgroundColor: quizFeedback.ok
                              ? 'rgba(21,128,61,0.14)'
                              : 'rgba(198,61,43,0.14)',
                            color: quizFeedback.ok ? 'var(--ok)' : 'var(--bad)',
                          }}
                        >
                          {quizFeedback.msg}
                        </div>
                      )}

                      {quizHintVisible && (
                        <div className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink)]">
                          <strong>Hint:</strong> {activeQuizTarget.quizHint}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setQuizHintVisible(true)}
                          className="hb-btn hb-btn--sm"
                        >
                          Show Hint
                        </button>
                        <button
                          type="button"
                          onClick={skipQuizQuestion}
                          className="hb-btn hb-btn--sm"
                        >
                          Skip
                        </button>
                        <span className="ml-auto font-mono text-xs font-bold text-[var(--ink)]">
                          Score: {quizScore}/{quizQueue.length}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <h3 className="font-[var(--serif)] text-xl font-bold">
                        Quiz Complete: {quizScore} / {quizQueue.length}
                      </h3>
                      <p className="text-xs text-[var(--ink-dim)]">
                        Accuracy {Math.round((quizScore / Math.max(1, quizQueue.length)) * 100)}%. Tap below to run another round or return to free 3D exploration.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startQuiz(quizSystem)}
                          className="hb-btn hb-btn--sm hb-btn--accent"
                        >
                          Play Again
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuizActive(false)}
                          className="hb-btn hb-btn--sm"
                        >
                          Explore Mode
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Active Organ Summary Card */}
                  <div className="hb-frost hb-hud-card space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="hb-kicker">
                        {selectedOrgan.tag} · {currentSystem.shortName}
                      </span>
                      <span className="hb-chip">{selectedOrgan.region}</span>
                    </div>
                    <div>
                      <h2 className="hb-organ-title">{selectedOrgan.name}</h2>
                      <p className="hb-organ-latin">{selectedOrgan.latinName}</p>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--ink-dim)]">
                      {selectedOrgan.summary}
                    </p>
                    <div className="hb-metric-grid">
                      {selectedOrgan.metrics.slice(0, 4).map((m) => (
                        <div key={m.label} className="hb-metric-cell">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--muted)]">
                            {m.label}
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-[var(--ink)]">{m.value}</div>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => viewerRef.current?.focusOrgan(selectedOrgan.id, true)}
                        className="hb-btn hb-btn--sm hb-btn--inv"
                      >
                        <Focus className="h-3.5 w-3.5" />
                        Focus
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsolate((v) => !v)}
                        className={`hb-btn hb-btn--sm ${isolate ? 'hb-btn--accent' : ''}`}
                      >
                        {isolate ? 'Show All' : 'Isolate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubTab('inspector')}
                        className="hb-btn hb-btn--sm"
                      >
                        Full Sheet
                      </button>
                    </div>
                  </div>

                  {/* Systems Layer Switcher */}
                  <div className="hb-frost hb-hud-card space-y-1.5">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="hb-kicker">Body Systems Layers</span>
                      <button
                        type="button"
                        onClick={showAllSystems}
                        className="text-[11px] font-semibold text-[var(--accent-ink)] underline"
                      >
                        Show All
                      </button>
                    </div>
                    {BODY_SYSTEMS.map((sys) => {
                      const vis = sysVis[sys.id];
                      const active = selectedOrgan.systemId === sys.id;
                      return (
                        <div key={sys.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => isolateSingleSystem(sys.id)}
                            className={`hb-sys-row flex-1 ${active ? 'is-active' : ''} ${
                              !vis ? 'is-hidden' : ''
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: sys.color }}
                            />
                            <span className="truncate">{sys.shortName}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Toggle ${sys.name} visibility`}
                            onClick={() => toggleSystem(sys.id)}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)]"
                          >
                            {vis ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 opacity-50" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Right Frosted HUD: Dissection, X-Ray, Slice Plane & Physiology */}
          {panelsOpen && (
            <div className="hb-right-hud">
              <div className="hb-frost hb-hud-card space-y-3">
                <div className="flex items-center justify-between">
                  <span className="hb-kicker">Dissection &amp; Mode</span>
                  <button
                    type="button"
                    onClick={() => {
                      setExplode(0);
                      setXRay(false);
                      setShellMode('ghost');
                      setIsolate(false);
                      setSliceAxis('none');
                      setSliceOffset(0);
                    }}
                    className="text-[11px] font-semibold text-[var(--accent-ink)] underline"
                  >
                    Reset Layers
                  </button>
                </div>

                {/* Peel / Explode Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Explode Layers</span>
                    <span className="font-mono text-[var(--accent-ink)]">
                      {Math.round(explode * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Explode anatomy layers"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explode}
                    onChange={(e) => setExplode(Number(e.target.value))}
                  />
                </div>

                {/* Visual Toggles */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setXRay((v) => !v)}
                    className={`hb-btn hb-btn--sm ${xray ? 'hb-btn--accent' : ''}`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    X-Ray
                  </button>
                  <button
                    type="button"
                    onClick={() => setShellMode((m) => (m === 'ghost' ? 'hidden' : 'ghost'))}
                    className={`hb-btn hb-btn--sm ${shellMode === 'ghost' ? 'hb-btn--inv' : ''}`}
                  >
                    {shellMode === 'ghost' ? 'Body: On' : 'Body: Off'}
                  </button>
                </div>

                {/* Cross-Section Clipping Slicer */}
                <div className="space-y-1.5 border-t border-[var(--line)] pt-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <Scissors className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Cross-Section Slice
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {(['none', 'sagittal', 'coronal', 'axial'] as SliceAxis[]).map((ax) => (
                      <button
                        key={ax}
                        type="button"
                        onClick={() => setSliceAxis(ax)}
                        className={`min-h-[34px] rounded-lg border text-[11px] font-semibold capitalize ${
                          sliceAxis === ax
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink)]'
                        }`}
                      >
                        {ax === 'none' ? 'Off' : ax.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                  {sliceAxis !== 'none' && (
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                        <span>Plane Depth</span>
                        <span className="font-mono">{sliceOffset.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        aria-label="Cross-section slice depth"
                        min={-0.9}
                        max={0.9}
                        step={0.05}
                        value={sliceOffset}
                        onChange={(e) => setSliceOffset(Number(e.target.value))}
                      />
                    </div>
                  )}
                </div>

                {/* Physiology Motion: Live Beating Heart & Breathing Lungs */}
                <div className="space-y-1.5 border-t border-[var(--line)] pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">Physiology Motion</span>
                    <button
                      type="button"
                      onClick={() => setPhysioPlaying((v) => !v)}
                      className={`hb-btn hb-btn--sm ${physioPlaying ? 'hb-btn--inv' : ''}`}
                    >
                      {physioPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {physioPlaying ? 'Live' : 'Paused'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                    <span>Heart &amp; Breath Rate</span>
                    <span className="font-mono font-bold text-[var(--ink)]">{bpm} BPM</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Heart rate BPM"
                    min={45}
                    max={160}
                    step={1}
                    value={bpm}
                    onChange={(e) => setBpm(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Bottom Camera Toolbar & Horizontal Organ Rail */}
          <div className="hb-dock">
            <div className="hb-toolbar hb-frost" role="toolbar" aria-label="3D Camera Controls">
              {(['iso', 'front', 'back', 'left', 'right', 'head', 'thorax', 'abdomen'] as BodyViewPreset[]).map(
                (v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setActivePreset(v);
                      viewerRef.current?.setViewPreset(v, true);
                    }}
                    className={`hb-btn hb-btn--sm capitalize ${
                      activePreset === v ? 'hb-btn--inv' : ''
                    }`}
                  >
                    {v === 'iso' ? '3/4' : v}
                  </button>
                )
              )}

              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => viewerRef.current?.zoomStep(0.78)}
                className="hb-btn hb-btn--sm"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => viewerRef.current?.zoomStep(1.28)}
                className="hb-btn hb-btn--sm"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoRotate((r) => !r);
                }}
                className={`hb-btn hb-btn--sm ${autoRotate ? 'hb-btn--accent' : ''}`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                Spin
              </button>
              <button
                type="button"
                onClick={() => setShowLandmarks((v) => !v)}
                className={`hb-btn hb-btn--sm ${showLandmarks ? 'hb-btn--inv' : ''}`}
              >
                <MapPin className="h-3.5 w-3.5" />
                Pins
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsolate(false);
                  viewerRef.current?.setViewPreset('iso', true);
                }}
                className="hb-btn hb-btn--sm"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Fit
              </button>
            </div>

            <nav className="hb-rail hb-frost" aria-label="Quick organ selector">
              <ul className="hb-rail-list">
                {ORGANS.map((o) => {
                  const active = o.id === selectedOrganId;
                  return (
                    <li key={o.id}>
                      <button
                        type="button"
                        aria-current={active ? 'true' : 'false'}
                        onClick={() => jumpToOrganIn3D(o)}
                        className="hb-rcard"
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-bold text-[var(--accent-ink)]">
                            {o.tag}
                          </span>
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: o.color }}
                          />
                        </div>
                        <span className="w-full truncate text-xs font-semibold text-[var(--ink)]">
                          {o.name.split('(')[0].trim()}
                        </span>
                        <span className="text-[10.5px] text-[var(--muted)]">{o.region}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        </section>
      )}

      {/* ── TAB 2: SYSTEMS ATLAS DIRECTORY ────────────────────────────────────── */}
      {subTab === 'systems' && (
        <div className="hb-page-wrap space-y-5">
          <div className="hb-card flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="hb-kicker">01 · Physiological Systems Directory</span>
              <h2 className="mt-1 font-[var(--serif)] text-2xl font-semibold">
                Eight Integrated Organ Systems
              </h2>
              <p className="text-sm text-[var(--ink-dim)]">
                Browse each body system, inspect quantitative baseline physiology, or isolate it in the 3D Atlas.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-[var(--muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search organ, Latin name, region..."
                className="min-h-[42px] rounded-xl border border-[var(--line-2)] bg-[var(--bg)] px-3 text-sm text-[var(--ink)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSystemFilter('all')}
              className={`hb-btn hb-btn--sm ${systemFilter === 'all' ? 'hb-btn--inv' : ''}`}
            >
              All ({ORGANS.length})
            </button>
            {BODY_SYSTEMS.map((sys) => (
              <button
                key={sys.id}
                type="button"
                onClick={() => setSystemFilter(sys.id)}
                className={`hb-btn hb-btn--sm ${systemFilter === sys.id ? 'hb-btn--accent' : ''}`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: sys.color }}
                />
                {sys.shortName}
              </button>
            ))}
          </div>

          <div className="hb-grid">
            {BODY_SYSTEMS.filter((s) => systemFilter === 'all' || s.id === systemFilter).map((sys) => {
              const sysOrgans = filteredOrgans.filter((o) => o.systemId === sys.id);
              if (searchQuery && sysOrgans.length === 0) return null;
              return (
                <div key={sys.id} className="hb-card flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="hb-kicker">{sys.code}</span>
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: sys.color }}
                      />
                    </div>
                    <h3 className="font-[var(--serif)] text-xl font-semibold">{sys.name}</h3>
                    <p className="text-xs leading-relaxed text-[var(--ink-dim)]">{sys.summary}</p>
                    <div className="hb-metric-grid pt-1">
                      {sys.keyFacts.map((f) => (
                        <div key={f.label} className="hb-metric-cell">
                          <div className="text-[10px] font-mono text-[var(--muted)]">{f.label}</div>
                          <div className="text-xs font-bold text-[var(--ink)]">{f.value}</div>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-1 pt-2">
                      {sysOrgans.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => jumpToOrganIn3D(o)}
                          className="flex min-h-[38px] w-full items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper-2)] px-3 text-left text-xs font-semibold hover:border-[var(--accent)]"
                        >
                          <span className="truncate">{o.name}</span>
                          <span className="font-mono text-[10px] text-[var(--accent-ink)]">
                            {o.tag} ↗
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      isolateSingleSystem(sys.id);
                      setSubTab('explorer');
                    }}
                    className="hb-btn hb-btn--sm hb-btn--inv w-full"
                  >
                    Isolate {sys.shortName} in 3D
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── TAB 3: DEEP ORGAN INSPECTOR ──────────────────────────────────────── */}
      {subTab === 'inspector' && (
        <div className="hb-page-wrap space-y-5">
          <div className="hb-card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="hb-kicker">
                {selectedOrgan.tag} · {currentSystem.name} · {selectedOrgan.region}
              </span>
              <h2 className="mt-1 font-[var(--serif)] text-3xl font-semibold">
                {selectedOrgan.name}
              </h2>
              <p className="font-[var(--serif)] italic text-sm text-[var(--muted)]">
                Latin: {selectedOrgan.latinName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Choose organ to inspect"
                value={selectedOrganId}
                onChange={(e) => setSelectedOrganId(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[var(--line-2)] bg-[var(--bg)] px-3 text-sm font-semibold text-[var(--ink)]"
              >
                {ORGANS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.tag} · {o.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => jumpToOrganIn3D(selectedOrgan)}
                className="hb-btn hb-btn--accent"
              >
                <Focus className="h-4 w-4" />
                Inspect in 3D Atlas
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="hb-card space-y-3">
              <span className="hb-kicker">Anatomical Overview &amp; Metrics</span>
              <p className="text-sm leading-relaxed text-[var(--ink-dim)]">{selectedOrgan.summary}</p>
              <div className="hb-metric-grid">
                {selectedOrgan.metrics.map((m) => (
                  <div key={m.label} className="hb-metric-cell">
                    <div className="text-[11px] font-mono uppercase text-[var(--muted)]">
                      {m.label}
                    </div>
                    <div className="mt-1 text-sm font-bold text-[var(--ink)]">{m.value}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t border-[var(--line)] pt-3 text-xs">
                <div>
                  <strong className="text-[var(--accent-ink)]">Arterial / Vascular Supply: </strong>
                  <span className="text-[var(--ink-dim)]">{selectedOrgan.bloodSupply}</span>
                </div>
                <div>
                  <strong className="text-[var(--accent-ink)]">Innervation: </strong>
                  <span className="text-[var(--ink-dim)]">{selectedOrgan.innervation}</span>
                </div>
                <div className="rounded-xl bg-[var(--accent-soft)] p-3 text-[var(--ink)]">
                  <strong>Clinical Pearl: </strong>
                  {selectedOrgan.clinicalNotes}
                </div>
              </div>
            </div>

            <div className="hb-card space-y-4">
              <div>
                <span className="hb-kicker">Core Physiological Roles</span>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--ink-dim)]">
                  {selectedOrgan.functions.map((fn, idx) => (
                    <li key={idx}>{fn}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[var(--line)] pt-3">
                <span className="hb-kicker">Functional Pathway Steps</span>
                <ol className="mt-2 space-y-2">
                  {selectedOrgan.pathwaySteps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--paper-2)] p-2.5 text-xs text-[var(--ink)]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[11px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 4: ANATOMY QUIZ LAUNCHER ─────────────────────────────────────── */}
      {subTab === 'quiz' && (
        <div className="hb-page-wrap max-w-3xl space-y-4">
          <div className="hb-card space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-white">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <span className="hb-kicker">Interactive Self-Testing</span>
                <h2 className="font-[var(--serif)] text-2xl font-semibold">
                  Locate Organs on the Live 3D Body
                </h2>
              </div>
            </div>
            <p className="text-sm text-[var(--ink-dim)]">
              Test your anatomical mastery directly on the interactive 3D Human Body model. Rotate the body, peel/explode outer layers or enable X-Ray to tap deep internal structures cleanly.
            </p>

            <div className="space-y-2">
              <label className="text-xs font-mono font-bold uppercase text-[var(--muted)]">
                Choose Quiz Scope
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setQuizSystem('all')}
                  className={`hb-btn hb-btn--sm ${quizSystem === 'all' ? 'hb-btn--inv' : ''}`}
                >
                  All 8 Body Systems (8 Questions)
                </button>
                {BODY_SYSTEMS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setQuizSystem(s.id)}
                    className={`hb-btn hb-btn--sm ${quizSystem === s.id ? 'hb-btn--accent' : ''}`}
                  >
                    {s.shortName}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--line)] pt-4">
              <button
                type="button"
                onClick={() => startQuiz(quizSystem)}
                className="hb-btn hb-btn--accent"
              >
                <CheckCircle2 className="h-4 w-4" />
                Start Live 3D Quiz
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizActive(false);
                  setSubTab('explorer');
                }}
                className="hb-btn"
              >
                Return to 3D Explorer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
