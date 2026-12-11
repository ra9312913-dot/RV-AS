import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  Focus,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  SlidersHorizontal,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import '../humanBodyLab/humanBodyLab.css';
import {
  ATLAS_PRESETS,
  BODY_SYSTEMS,
  ORGAN_MAP,
  ORGANS,
  SYSTEM_MAP,
  type AtlasPreset,
  type BodySystemId,
  type OrganSpec,
} from '../humanBodyLab/data/anatomyData';
import {
  HumanBodyViewer,
  type BodyViewPreset,
  type LandmarkProjection,
  type SliceAxis,
} from '../humanBodyLab/core/HumanBodyViewer';
import { ORGAN_SUBSTRUCTURES } from '../components/bodyAtlasFmaIndex';

type SubTab = 'explorer' | 'systems' | 'inspector' | 'quiz';
type AtlasTheme = 'dark' | 'light';
type RightTab = 'inspect' | 'tools';

interface HumanBodyLabScreenProps {
  embedded?: boolean;
  onToast?: (msg: string) => void;
}

const DEFAULT_VISIBILITY: Record<BodySystemId, boolean> = {
  ...ATLAS_PRESETS[0].visibility,
};

const ALL_SYSTEMS_ON: Record<BodySystemId, boolean> = {
  integumentary: true,
  skeletal: true,
  articular: true,
  muscular: true,
  cardiovascular: true,
  respiratory: true,
  nervous: true,
  digestive: true,
  urinary: true,
  endocrine: true,
  lymphatic: true,
};

export const HumanBodyLabScreen: React.FC<HumanBodyLabScreenProps> = ({
  embedded = false,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('explorer');
  const [hbTheme, setHbTheme] = useState<AtlasTheme>('light');
  const [selectedOrganId, setSelectedOrganId] = useState<string>('heart');
  const [hoveredOrganId, setHoveredOrganId] = useState<string | null>(null);
  const [sysVis, setSysVis] = useState<Record<BodySystemId, boolean>>(DEFAULT_VISIBILITY);
  const [hiddenOrganIds, setHiddenOrganIds] = useState<string[]>([]);
  const [expandedSystems, setExpandedSystems] = useState<Record<BodySystemId, boolean>>({
    integumentary: false,
    skeletal: false,
    articular: false,
    muscular: false,
    cardiovascular: true,
    respiratory: true,
    nervous: true,
    digestive: true,
    urinary: false,
    endocrine: false,
    lymphatic: false,
  });

  const [xray, setXRay] = useState<boolean>(false);
  const [explode, setExplode] = useState<number>(0);
  const [isolatedOrganId, setIsolatedOrganId] = useState<string | null>(null);
  const [sliceAxis, setSliceAxis] = useState<SliceAxis>('none');
  const [sliceOffset, setSliceOffset] = useState<number>(0);
  const [physioPlaying, setPhysioPlaying] = useState<boolean>(true);
  const [bpm, setBpm] = useState<number>(72);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [showLandmarks, setShowLandmarks] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<BodyViewPreset>('iso');

  // Astraon Atlas Chrome UI State
  const [rightTab, setRightTab] = useState<RightTab>('inspect');
  const [leftDrawerOpen, setLeftDrawerOpen] = useState<boolean>(true);
  const [rightDrawerOpen, setRightDrawerOpen] = useState<boolean>(true);
  const [zenHidden, setZenHidden] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // '/' Search Dropdown State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchHighlightIdx, setSearchHighlightIdx] = useState<number>(0);
  const [systemFilter, setSystemFilter] = useState<BodySystemId | 'all'>('all');

  // Pins & WebGL (updated directly via DOM refs to avoid 60 FPS React tree re-renders)
  const pinElMapRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const latestPinsRef = useRef<LandmarkProjection[]>([]);
  const [contextLost, setContextLost] = useState<boolean>(false);

  // Live 3D Quiz State
  const [quizSystem, setQuizSystem] = useState<BodySystemId | 'all'>('all');
  const [quizActive, setQuizActive] = useState<boolean>(false);
  const [quizQueue, setQuizQueue] = useState<OrganSpec[]>([]);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [quizShowHint, setQuizShowHint] = useState<boolean>(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<HumanBodyViewer | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quizAdvanceTimer = useRef<number | null>(null);

  const selectedOrgan = ORGAN_MAP[selectedOrganId] ?? ORGANS[0];
  const hoveredOrgan = hoveredOrganId ? ORGAN_MAP[hoveredOrganId] : null;
  const currentSystem = SYSTEM_MAP[selectedOrgan.systemId];

  const hiddenOrganSet = useMemo(() => new Set(hiddenOrganIds), [hiddenOrganIds]);

  const visiblePinSpecs = useMemo(() => {
    if (!showLandmarks) return [];
    return ORGANS.filter(
      (o) => o.id !== 'skin_envelope' && sysVis[o.systemId] && !hiddenOrganSet.has(o.id)
    );
  }, [showLandmarks, sysVis, hiddenOrganSet]);

  const applyPinTransforms = useCallback((pins: LandmarkProjection[]) => {
    latestPinsRef.current = pins;
    const seen = new Set<string>();
    for (const pin of pins) {
      seen.add(pin.id);
      const btn = pinElMapRef.current.get(pin.id);
      if (!btn) continue;
      if (!pin.visible) {
        if (btn.style.display !== 'none') btn.style.display = 'none';
      } else {
        if (btn.style.display !== 'inline-flex') btn.style.display = 'inline-flex';
        btn.style.transform = `translate3d(${Math.round(pin.x)}px, ${Math.round(pin.y)}px, 0) translate(-50%, -100%)`;
      }
    }
    pinElMapRef.current.forEach((btn, id) => {
      if (!seen.has(id) && btn.style.display !== 'none') {
        btn.style.display = 'none';
      }
    });
  }, []);

  const organsBySystem = useMemo(() => {
    const grouped: Record<BodySystemId, OrganSpec[]> = {
      integumentary: [],
      skeletal: [],
      articular: [],
      muscular: [],
      cardiovascular: [],
      respiratory: [],
      nervous: [],
      digestive: [],
      urinary: [],
      endocrine: [],
      lymphatic: [],
    };
    for (const o of ORGANS) {
      grouped[o.systemId].push(o);
    }
    return grouped;
  }, []);

  const activePresetId = useMemo(() => {
    if (hiddenOrganIds.length > 0 || isolatedOrganId) return 'custom';
    const match = ATLAS_PRESETS.find((preset) =>
      BODY_SYSTEMS.every((s) => Boolean(preset.visibility[s.id]) === Boolean(sysVis[s.id]))
    );
    return match ? match.id : 'custom';
  }, [sysVis, hiddenOrganIds.length, isolatedOrganId]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ORGANS.slice(0, 12);
    return ORGANS.filter((o) => {
      const sysName = SYSTEM_MAP[o.systemId].name.toLowerCase();
      return (
        o.name.toLowerCase().includes(q) ||
        o.latinName.toLowerCase().includes(q) ||
        o.fmaId.toLowerCase().includes(q) ||
        o.tag.toLowerCase().includes(q) ||
        o.region.toLowerCase().includes(q) ||
        sysName.includes(q)
      );
    }).slice(0, 16);
  }, [searchQuery]);

  const filteredDirectoryOrgans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ORGANS.filter((o) => {
      if (systemFilter !== 'all' && o.systemId !== systemFilter) return false;
      if (!q) return true;
      const sysName = SYSTEM_MAP[o.systemId].name.toLowerCase();
      return (
        o.name.toLowerCase().includes(q) ||
        o.latinName.toLowerCase().includes(q) ||
        o.fmaId.toLowerCase().includes(q) ||
        o.region.toLowerCase().includes(q) ||
        sysName.includes(q)
      );
    });
  }, [searchQuery, systemFilter]);

  const jumpToOrganIn3D = useCallback((org: OrganSpec, isolateIt = false) => {
    setSelectedOrganId(org.id);
    setSysVis((prev) => ({ ...prev, [org.systemId]: true }));
    setHiddenOrganIds((prev) => prev.filter((id) => id !== org.id));
    setExpandedSystems((prev) => ({ ...prev, [org.systemId]: true }));
    if (isolateIt) {
      setIsolatedOrganId(org.id);
    } else if (isolatedOrganId && isolatedOrganId !== org.id) {
      setIsolatedOrganId(null);
    }
    setRightTab('inspect');
    setRightDrawerOpen(true);
    setSubTab('explorer');
    setSearchOpen(false);
    setTimeout(() => {
      viewerRef.current?.setSelectedOrgan(org.id);
      viewerRef.current?.focusOrgan(org.id, true);
    }, 60);
  }, [isolatedOrganId]);

  const handleOrganPicked = useCallback(
    (id: string | null) => {
      if (quizActive && id) {
        const target = quizQueue[quizIndex];
        if (!target) return;
        if (id === target.id) {
          setSelectedOrganId(id);
          setQuizScore((s) => s + 1);
          setQuizFeedback({
            ok: true,
            msg: `Correct! ${target.name} (${target.fmaId}).`,
          });
          setQuizShowHint(false);
          if (quizAdvanceTimer.current) clearTimeout(quizAdvanceTimer.current);
          quizAdvanceTimer.current = window.setTimeout(() => {
            if (quizIndex + 1 >= quizQueue.length) {
              setQuizActive(false);
              onToast?.(`Anatomy Quiz finished! Score: ${quizScore + 1}/${quizQueue.length}`);
            } else {
              setQuizIndex((idx) => idx + 1);
              setQuizFeedback(null);
              setQuizShowHint(false);
            }
          }, 1050);
        } else {
          const picked = ORGAN_MAP[id];
          setQuizFeedback({
            ok: false,
            msg: picked
              ? `That is ${picked.name}. Target is in ${SYSTEM_MAP[target.systemId].shortName}.`
              : 'Tap an anatomical structure.',
          });
        }
        return;
      }

      if (id) {
        const org = ORGAN_MAP[id];
        setSelectedOrganId(id);
        if (org) {
          setExpandedSystems((prev) => ({ ...prev, [org.systemId]: true }));
        }
        setRightTab('inspect');
        setRightDrawerOpen(true);
      } else {
        setHoveredOrganId(null);
      }
    },
    [quizActive, quizIndex, quizQueue, quizScore, onToast]
  );

  // Mount & Dispose WebGL 3D Viewer cleanly when explorer tab active
  useEffect(() => {
    if (subTab !== 'explorer' || !containerRef.current) return;
    const container = containerRef.current;
    const viewer = new HumanBodyViewer(container, {
      onLandmarksUpdate: applyPinTransforms,
      onContextLost: () => setContextLost(true),
    });
    viewer.setTheme(hbTheme);
    viewerRef.current = viewer;

    return () => {
      viewer.dispose();
      if (viewerRef.current === viewer) viewerRef.current = null;
    };
  }, [subTab, applyPinTransforms]);

  useEffect(() => {
    applyPinTransforms(latestPinsRef.current);
  }, [visiblePinSpecs, applyPinTransforms]);

  // Keep viewer callbacks fresh without recreating WebGL context
  useEffect(() => {
    viewerRef.current?.setCallbacks({
      onSelectOrgan: handleOrganPicked,
      onHoverOrgan: setHoveredOrganId,
      onLandmarksUpdate: applyPinTransforms,
      onContextLost: () => setContextLost(true),
    });
  }, [handleOrganPicked, applyPinTransforms]);

  // Synchronize viewer state
  useEffect(() => {
    viewerRef.current?.setTheme(hbTheme);
  }, [hbTheme, subTab]);

  useEffect(() => {
    viewerRef.current?.setSystemVisibility(sysVis);
  }, [sysVis, subTab]);

  useEffect(() => {
    viewerRef.current?.setHiddenOrgans(hiddenOrganSet);
  }, [hiddenOrganSet, subTab]);

  useEffect(() => {
    viewerRef.current?.setXRay(xray);
  }, [xray, subTab]);

  useEffect(() => {
    viewerRef.current?.setExplode(explode);
  }, [explode, subTab]);

  useEffect(() => {
    viewerRef.current?.setSelectedOrgan(selectedOrganId);
  }, [selectedOrganId, subTab]);

  useEffect(() => {
    viewerRef.current?.setIsolateOrgan(isolatedOrganId);
  }, [isolatedOrganId, subTab]);

  useEffect(() => {
    viewerRef.current?.setSlice(sliceAxis, sliceOffset);
  }, [sliceAxis, sliceOffset, subTab]);

  useEffect(() => {
    viewerRef.current?.setPhysiology(physioPlaying, bpm);
  }, [physioPlaying, bpm, subTab]);

  useEffect(() => {
    viewerRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate, subTab]);

  useEffect(() => {
    viewerRef.current?.setShowLandmarks(showLandmarks);
  }, [showLandmarks, subTab]);

  useEffect(() => {
    viewerRef.current?.resize();
  }, [leftDrawerOpen, rightDrawerOpen, zenHidden, isFullscreen]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (quizAdvanceTimer.current) clearTimeout(quizAdvanceTimer.current);
    };
  }, []);

  // Sync native Fullscreen events with React state
  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === rootRef.current;
      setIsFullscreen(active);
      setTimeout(() => viewerRef.current?.resize(), 60);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Global '/' search & 'H' Zen HUD keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === '/' && !inEditable) {
        e.preventDefault();
        setSearchOpen(true);
        setSearchHighlightIdx(0);
        searchInputRef.current?.focus();
        return;
      }

      if ((e.key === 'h' || e.key === 'H') && !inEditable && subTab === 'explorer') {
        e.preventDefault();
        setZenHidden((z) => !z);
        return;
      }

      if (e.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
          searchInputRef.current?.blur();
        } else if (isolatedOrganId) {
          setIsolatedOrganId(null);
        } else if (isFullscreen && document.fullscreenElement === rootRef.current) {
          document.exitFullscreen?.().catch(() => setIsFullscreen(false));
        } else if (isFullscreen) {
          setIsFullscreen(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, subTab, isolatedOrganId, isFullscreen]);

  const toggleFullscreen = useCallback(async () => {
    const el = rootRef.current;
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (el && typeof el.requestFullscreen === 'function') {
          await el.requestFullscreen();
        }
      } catch {
        // Fallback CSS .is-fullscreen already applied for Android WebView & iframes
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement === el && typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
    setTimeout(() => viewerRef.current?.resize(), 70);
  }, [isFullscreen]);

  const toggleSystem = (sysId: BodySystemId) => {
    setSysVis((prev) => ({ ...prev, [sysId]: !prev[sysId] }));
  };

  const toggleHideOrgan = (organId: string) => {
    setHiddenOrganIds((prev) =>
      prev.includes(organId) ? prev.filter((id) => id !== organId) : [...prev, organId]
    );
  };

  const applyAtlasPreset = (preset: AtlasPreset) => {
    setSysVis({ ...preset.visibility });
    setHiddenOrganIds([]);
    setIsolatedOrganId(null);
    if (typeof preset.xray === 'boolean') setXRay(preset.xray);
    if (typeof preset.explode === 'number') setExplode(preset.explode);
    setSubTab('explorer');
  };

  const isolateSingleSystem = (sysId: BodySystemId) => {
    const next = Object.fromEntries(
      BODY_SYSTEMS.map((s) => [s.id, s.id === sysId])
    ) as Record<BodySystemId, boolean>;
    setSysVis(next);
    setHiddenOrganIds([]);
    setIsolatedOrganId(null);
    const first = organsBySystem[sysId][0];
    if (first) setSelectedOrganId(first.id);
    setExpandedSystems((prev) => ({ ...prev, [sysId]: true }));
  };

  const resetDissection = () => {
    setSysVis(DEFAULT_VISIBILITY);
    setHiddenOrganIds([]);
    setIsolatedOrganId(null);
    setExplode(0);
    setXRay(false);
    setSliceAxis('none');
    setSliceOffset(0);
    setAutoRotate(false);
    setActivePreset('iso');
    viewerRef.current?.setViewPreset('iso', true);
  };

  const startQuiz = (scope: BodySystemId | 'all') => {
    const pool =
      scope === 'all'
        ? BODY_SYSTEMS.filter((s) => s.id !== 'integumentary')
            .map((s) => organsBySystem[s.id][0])
            .filter(Boolean)
        : ORGANS.filter((o) => o.systemId === scope);

    if (pool.length === 0) return;

    if (scope === 'all') {
      setSysVis({ ...ALL_SYSTEMS_ON, integumentary: false, muscular: false });
    } else {
      isolateSingleSystem(scope);
    }
    setHiddenOrganIds([]);
    setIsolatedOrganId(null);
    setQuizSystem(scope);
    setQuizQueue(pool);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizFeedback(null);
    setQuizShowHint(false);
    setQuizActive(true);
    setSubTab('explorer');
    setTimeout(() => viewerRef.current?.setViewPreset('iso', true), 80);
  };

  const currentQuizTarget = quizActive ? quizQueue[quizIndex] : null;
  const surfaceVisible = sysVis.integumentary && !hiddenOrganSet.has('skin_envelope');
  const activeIsoOrgan = isolatedOrganId ? ORGAN_MAP[isolatedOrganId] : null;

  return (
    <div
      ref={rootRef}
      data-hb-theme={hbTheme}
      className={`hb-root ${embedded ? 'is-embedded' : ''} ${isFullscreen ? 'is-fullscreen' : ''}`}
    >
      {/* ── TOP STUDIO HEADER BAR ──────────────────────────────────────────────── */}
      <header className="hb-top">
        <div className="hb-brand">
          <div className="hb-brand-mark" aria-hidden="true">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="hb-brand-title">Human Anatomy 3D Atlas</div>
            <div className="hb-brand-sub">11 Systems · {ORGANS.length} FMA Structures · Offline Lab</div>
          </div>
        </div>

        {/* Navigation Switcher */}
        <nav className="hb-nav" aria-label="Human Anatomy Views">
          {[
            { id: 'explorer' as const, label: '3D Atlas', icon: <Focus className="h-3.5 w-3.5" /> },
            { id: 'systems' as const, label: 'Systems (11)', icon: <Layers className="h-3.5 w-3.5" /> },
            { id: 'inspector' as const, label: 'Organ Sheet', icon: <FileText className="h-3.5 w-3.5" /> },
            { id: 'quiz' as const, label: 'Quiz', icon: <Award className="h-3.5 w-3.5" /> },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`hb-nav-btn ${subTab === item.id ? 'is-active' : ''}`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        {/* '/' Quick Anatomical Search */}
        <div className="hb-search-wrap">
          <div className="hb-search-field">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--hb-mute)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
                setSearchHighlightIdx(0);
              }}
              onKeyDown={(e) => {
                if (!searchOpen) setSearchOpen(true);
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSearchHighlightIdx((i) =>
                    searchResults.length ? (i + 1) % searchResults.length : 0
                  );
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSearchHighlightIdx((i) =>
                    searchResults.length ? (i - 1 + searchResults.length) % searchResults.length : 0
                  );
                } else if (e.key === 'Enter' && searchResults[searchHighlightIdx]) {
                  e.preventDefault();
                  jumpToOrganIn3D(searchResults[searchHighlightIdx]);
                } else if (e.key === 'Escape') {
                  setSearchOpen(false);
                  searchInputRef.current?.blur();
                }
              }}
              placeholder="Search organ, Latin, FMA..."
              className="hb-search-input"
              aria-label="Search anatomical structures"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="hb-mini-icon-btn"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="hb-kbd" title="Press / to focus search">/</span>
            )}
          </div>

          {searchOpen && (
            <div className="hb-search-dropdown" role="listbox" aria-label="Anatomical search results">
              <div className="flex items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--hb-mute)]">
                <span>
                  {searchResults.length} match{searchResults.length === 1 ? '' : 'es'}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="text-[var(--hb-accent-ink)] hover:underline"
                >
                  Close
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-[var(--hb-mute)]">
                  No structure matches &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                searchResults.map((org, idx) => {
                  const sys = SYSTEM_MAP[org.systemId];
                  return (
                    <div
                      key={org.id}
                      className={`hb-search-item ${idx === searchHighlightIdx ? 'is-hi' : ''}`}
                    >
                      <button
                        type="button"
                        onClick={() => jumpToOrganIn3D(org)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: org.color }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-[var(--hb-ink)]">
                            {org.name}
                          </div>
                          <div className="truncate text-[10.5px] text-[var(--hb-mute)]">
                            {sys.shortName} · {org.fmaId} · {org.region}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToOrganIn3D(org, true)}
                        className="hb-btn hb-btn--sm"
                        title={`Isolate ${org.name}`}
                      >
                        <Crosshair className="h-3 w-3" />
                        Isolate
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Studio Utility Controls */}
        <div className="hb-top-actions">
          <button
            type="button"
            onClick={() => setHbTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="hb-btn hb-btn--sm"
            title="Switch Dark / Light Studio Theme"
          >
            {hbTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {hbTheme === 'dark' ? 'Light' : 'Dark'}
          </button>

          {subTab === 'explorer' && (
            <>
              <button
                type="button"
                onClick={() => setShowLandmarks((v) => !v)}
                className={`hb-btn hb-btn--sm ${showLandmarks ? 'hb-btn--accent' : ''}`}
                title="Toggle 3D Landmark Annotations"
              >
                <MapPin className="h-3.5 w-3.5" />
                Labels
              </button>
              <button
                type="button"
                onClick={() => setZenHidden((z) => !z)}
                className={`hb-btn hb-btn--sm ${zenHidden ? 'hb-btn--warm' : ''}`}
                title="Hide / Show HUD Overlay Panels (Shortcut: H)"
              >
                {zenHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {zenHidden ? 'Show HUD' : 'Hide HUD'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hb-btn hb-btn--sm hb-btn--icon"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D Atlas'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D Atlas'}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* ── QUICK PRESETS & BREADCRUMB STRIP (3D ATLAS) ────────────────────────── */}
      {subTab === 'explorer' && (
        <div className="hb-subbar">
          <div className="hb-presets-scroll" aria-label="Quick System Presets">
            <span className="hb-kicker mr-1">Presets</span>
            {ATLAS_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyAtlasPreset(preset)}
                className={`hb-preset-btn ${activePresetId === preset.id ? 'is-active' : ''}`}
                title={preset.description}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="hb-breadcrumb">
            <button
              type="button"
              onClick={resetDissection}
              className="font-semibold text-[var(--hb-ink-2)] hover:text-[var(--hb-accent-ink)]"
            >
              Full Body
            </button>
            <span>›</span>
            <button
              type="button"
              onClick={() => isolateSingleSystem(currentSystem.id)}
              className="font-semibold text-[var(--hb-ink-2)] hover:text-[var(--hb-accent-ink)]"
            >
              {currentSystem.shortName}
            </button>
            <span>›</span>
            <span className="truncate font-bold text-[var(--hb-ink)]">
              {selectedOrgan.name.split('(')[0].trim()}
            </span>
            {activeIsoOrgan && (
              <button
                type="button"
                onClick={() => setIsolatedOrganId(null)}
                className="hb-btn hb-btn--sm hb-btn--warm ml-2"
              >
                <X className="h-3 w-3" />
                Exit Isolate ({activeIsoOrgan.tag})
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 1: INTERACTIVE 3D ATLAS STAGE ─────────────────────────────────── */}
      {subTab === 'explorer' && (
        <section className="hb-stage" aria-label="Interactive 3D Human Body Canvas">
          <div ref={containerRef} className="hb-canvas-wrap" />

          {/* 3D Floating Landmark Pins */}
          {showLandmarks && (
            <div className="hb-pins" aria-hidden="true">
              {visiblePinSpecs.map((org) => {
                const active = org.id === selectedOrganId;
                return (
                  <button
                    key={org.id}
                    ref={(el) => {
                      if (el) pinElMapRef.current.set(org.id, el);
                      else pinElMapRef.current.delete(org.id);
                    }}
                    type="button"
                    onClick={() => jumpToOrganIn3D(org)}
                    className={`hb-pin ${active ? 'is-active' : ''}`}
                    style={{
                      display: 'none',
                      opacity: active ? 1 : 0.88,
                    }}
                  >
                    <span className="hb-pin-dot" style={{ backgroundColor: org.color }} />
                    <span>{org.name.split('(')[0].trim()}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* WebGL Context Loss Guard */}
          {contextLost && (
            <div className="hb-stage-top-center">
              <div className="hb-card-panel p-4 text-center">
                <p className="text-xs font-bold text-[var(--hb-warm)]">
                  3D Graphics Context Reset Required
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setContextLost(false);
                    setSubTab('systems');
                    setTimeout(() => setSubTab('explorer'), 40);
                  }}
                  className="hb-btn hb-btn--sm hb-btn--accent mt-2"
                >
                  Reload 3D Atlas
                </button>
              </div>
            </div>
          )}

          {/* Top-Center Live Hover Label + Live 3D Quiz Banner */}
          <div className="hb-stage-top-center">
            {hoveredOrgan && !quizActive && (
              <div className="hb-hover-badge">
                {hoveredOrgan.name} · <span className="font-mono text-[var(--hb-accent-ink)]">{hoveredOrgan.fmaId}</span>
              </div>
            )}

            {quizActive && currentQuizTarget && (
              <div className="hb-card-panel w-full max-w-md space-y-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="hb-kicker">
                    Live 3D Quiz · {quizIndex + 1}/{quizQueue.length} · Score {quizScore}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuizActive(false)}
                    className="hb-btn hb-btn--sm"
                  >
                    Exit
                  </button>
                </div>
                <div className="text-xs font-semibold leading-snug text-[var(--hb-ink)]">
                  {currentQuizTarget.quizPrompt}
                </div>
                {quizShowHint && (
                  <div className="rounded-lg bg-[var(--hb-accent-soft)] px-2.5 py-1.5 text-[11px] text-[var(--hb-ink)]">
                    <strong>Hint:</strong> {currentQuizTarget.quizHint}
                  </div>
                )}
                {quizFeedback && (
                  <div
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                      quizFeedback.ok
                        ? 'bg-[var(--hb-accent-soft)] text-[var(--hb-accent-ink)]'
                        : 'bg-[var(--hb-warm-soft)] text-[var(--hb-warm)]'
                    }`}
                  >
                    {quizFeedback.msg}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setQuizShowHint((h) => !h)}
                    className="hb-btn hb-btn--sm"
                  >
                    {quizShowHint ? 'Hide Hint' : 'Show Hint'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (quizIndex + 1 >= quizQueue.length) {
                        setQuizActive(false);
                      } else {
                        setQuizIndex((idx) => idx + 1);
                        setQuizFeedback(null);
                        setQuizShowHint(false);
                      }
                    }}
                    className="hb-btn hb-btn--sm"
                  >
                    Skip →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ── LEFT HIERARCHICAL SYSTEMS TREE DRAWER ─────────────────────────── */}
          {!zenHidden &&
            (leftDrawerOpen ? (
              <aside className="hb-left-drawer hb-card-panel" aria-label="Systems and Structures Hierarchy">
                <div className="hb-drawer-head">
                  <div>
                    <div className="text-xs font-bold text-[var(--hb-ink)]">Anatomical Tree</div>
                    <div className="text-[10.5px] text-[var(--hb-mute)]">
                      11 Systems · {ORGANS.length} Structures
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSysVis(ALL_SYSTEMS_ON);
                        setHiddenOrganIds([]);
                        setIsolatedOrganId(null);
                      }}
                      className="hb-btn hb-btn--sm"
                      title="Make all 11 systems visible"
                    >
                      All On
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeftDrawerOpen(false)}
                      className="hb-mini-icon-btn"
                      title="Collapse Tree Drawer"
                      aria-label="Collapse Tree Drawer"
                    >
                      <PanelLeftClose className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {hiddenOrganIds.length > 0 && (
                  <div className="flex items-center justify-between border-b border-[var(--hb-line)] bg-[var(--hb-warm-soft)] px-3 py-1.5 text-[11px]">
                    <span className="font-semibold text-[var(--hb-warm)]">
                      {hiddenOrganIds.length} hidden structure{hiddenOrganIds.length > 1 ? 's' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHiddenOrganIds([])}
                      className="font-bold text-[var(--hb-ink)] underline"
                    >
                      Restore All
                    </button>
                  </div>
                )}

                <div className="hb-tree-scroll">
                  {BODY_SYSTEMS.map((sys) => {
                    const sysOrgans = organsBySystem[sys.id];
                    const visible = sysVis[sys.id];
                    const expanded = expandedSystems[sys.id];
                    const visibleChildCount = visible
                      ? sysOrgans.filter((o) => !hiddenOrganSet.has(o.id)).length
                      : 0;

                    return (
                      <div
                        key={sys.id}
                        className={`hb-tree-sys ${expanded ? 'is-expanded' : ''}`}
                      >
                        <div className={`hb-tree-sys-row ${!visible ? 'is-hidden' : ''}`}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSystems((prev) => ({
                                ...prev,
                                [sys.id]: !prev[sys.id],
                              }))
                            }
                            className="hb-mini-icon-btn"
                            aria-label={`Toggle ${sys.name} structures`}
                          >
                            {expanded ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSystems((prev) => ({
                                ...prev,
                                [sys.id]: !prev[sys.id],
                              }))
                            }
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: sys.color }}
                            />
                            <span className="truncate text-xs font-semibold text-[var(--hb-ink)]">
                              {sys.shortName}
                            </span>
                            <span className="ml-auto font-mono text-[10px] text-[var(--hb-mute)]">
                              {visibleChildCount}/{sysOrgans.length}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSystem(sys.id)}
                            className="hb-mini-icon-btn"
                            title={visible ? `Hide ${sys.name}` : `Show ${sys.name}`}
                            aria-label={visible ? `Hide ${sys.name}` : `Show ${sys.name}`}
                          >
                            {visible ? (
                              <Eye className="h-3.5 w-3.5 text-[var(--hb-accent-ink)]" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {expanded && (
                          <div className="hb-tree-children">
                            {sysOrgans.map((org) => {
                              const isSel = org.id === selectedOrganId;
                              const isIso = org.id === isolatedOrganId;
                              const isHidden = hiddenOrganSet.has(org.id) || !visible;
                              return (
                                <div
                                  key={org.id}
                                  className={`hb-tree-org-row ${isSel ? 'is-selected' : ''} ${
                                    isHidden ? 'is-hidden' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => jumpToOrganIn3D(org)}
                                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                                  >
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full"
                                      style={{ backgroundColor: org.color }}
                                    />
                                    <span className="truncate">
                                      {org.name.split('(')[0].trim()}
                                    </span>
                                  </button>

                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isIso) {
                                          setIsolatedOrganId(null);
                                        } else {
                                          jumpToOrganIn3D(org, true);
                                        }
                                      }}
                                      className="hb-mini-icon-btn"
                                      title={isIso ? 'Exit Isolate' : `Isolate ${org.name}`}
                                    >
                                      <Crosshair
                                        className={`h-3 w-3 ${
                                          isIso ? 'text-[var(--hb-warm)]' : ''
                                        }`}
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => toggleHideOrgan(org.id)}
                                      className="hb-mini-icon-btn"
                                      title={hiddenOrganSet.has(org.id) ? 'Show structure' : 'Hide structure'}
                                    >
                                      {hiddenOrganSet.has(org.id) ? (
                                        <EyeOff className="h-3 w-3" />
                                      ) : (
                                        <Eye className="h-3 w-3" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </aside>
            ) : (
              <div className="hb-drawer-reopen-left">
                <button
                  type="button"
                  onClick={() => setLeftDrawerOpen(true)}
                  className="hb-btn hb-btn--sm"
                >
                  <PanelLeftOpen className="h-3.5 w-3.5" />
                  Tree ({ORGANS.length})
                </button>
              </div>
            ))}

          {/* ── RIGHT INSPECTOR & DISSECTION TOOLS DRAWER ──────────────────────── */}
          {!zenHidden &&
            (rightDrawerOpen ? (
              <aside className="hb-right-drawer hb-card-panel" aria-label="Structure Inspector and Lab Tools">
                <div className="hb-drawer-head">
                  <div className="hb-drawer-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === 'inspect'}
                      onClick={() => setRightTab('inspect')}
                      className={`hb-tab-pill ${rightTab === 'inspect' ? 'is-active' : ''}`}
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={rightTab === 'tools'}
                      onClick={() => setRightTab('tools')}
                      className={`hb-tab-pill ${rightTab === 'tools' ? 'is-active' : ''}`}
                    >
                      <SlidersHorizontal className="mr-1 inline h-3 w-3" />
                      Lab Tools
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRightDrawerOpen(false)}
                    className="hb-mini-icon-btn"
                    title="Collapse Inspector"
                    aria-label="Collapse Inspector"
                  >
                    <PanelRightClose className="h-4 w-4" />
                  </button>
                </div>

                {rightTab === 'inspect' ? (
                  <div className="hb-inspector-scroll space-y-3">
                    <div>
                      <div className="hb-kicker">
                        {currentSystem.shortName} · {selectedOrgan.region} · {selectedOrgan.fmaId}
                      </div>
                      <h3 className="hb-organ-title">{selectedOrgan.name}</h3>
                      <p className="hb-organ-latin">{selectedOrgan.latinName}</p>
                    </div>

                    <div className="hb-action-row">
                      <button
                        type="button"
                        onClick={() =>
                          setIsolatedOrganId((cur) =>
                            cur === selectedOrgan.id ? null : selectedOrgan.id
                          )
                        }
                        className={`hb-btn hb-btn--sm ${
                          isolatedOrganId === selectedOrgan.id ? 'hb-btn--warm' : ''
                        }`}
                      >
                        <Crosshair className="h-3 w-3" />
                        {isolatedOrganId === selectedOrgan.id ? 'Uniso' : 'Isolate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHideOrgan(selectedOrgan.id)}
                        className="hb-btn hb-btn--sm"
                      >
                        {hiddenOrganSet.has(selectedOrgan.id) ? (
                          <Eye className="h-3 w-3" />
                        ) : (
                          <EyeOff className="h-3 w-3" />
                        )}
                        {hiddenOrganSet.has(selectedOrgan.id) ? 'Show' : 'Hide'}
                      </button>
                      <button
                        type="button"
                        onClick={() => viewerRef.current?.focusOrgan(selectedOrgan.id, true)}
                        className="hb-btn hb-btn--sm"
                      >
                        <Focus className="h-3 w-3" />
                        Focus
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubTab('inspector')}
                        className="hb-btn hb-btn--sm hb-btn--accent"
                      >
                        Sheet ↗
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed text-[var(--hb-ink-2)]">
                      {selectedOrgan.summary}
                    </p>

                    <div className="hb-metric-grid">
                      {selectedOrgan.metrics.slice(0, 4).map((m) => (
                        <div key={m.label} className="hb-metric-cell">
                          <div className="font-mono text-[9.5px] uppercase text-[var(--hb-mute)]">
                            {m.label}
                          </div>
                          <div className="mt-0.5 text-[11.5px] font-bold text-[var(--hb-ink)]">
                            {m.value}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="hb-info-block space-y-1.5">
                      <div>
                        <strong className="text-[var(--hb-accent-ink)]">Vascular Supply: </strong>
                        <span>{selectedOrgan.bloodSupply}</span>
                      </div>
                      <div>
                        <strong className="text-[var(--hb-accent-ink)]">Innervation: </strong>
                        <span>{selectedOrgan.innervation}</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--hb-line)] bg-[var(--hb-accent-soft)] p-2.5 text-[11.5px] leading-relaxed text-[var(--hb-ink)]">
                      <strong className="text-[var(--hb-accent-ink)]">Clinical Pearl: </strong>
                      {selectedOrgan.clinicalNotes}
                    </div>

                    {(() => {
                      const subKey =
                        selectedOrgan.id === 'cerebrum' || selectedOrgan.id === 'cerebellum'
                          ? 'brain'
                          : selectedOrgan.id === 'right_lung' || selectedOrgan.id === 'left_lung'
                          ? 'lungs'
                          : selectedOrgan.id === 'small_intestine' || selectedOrgan.id === 'large_intestine'
                          ? 'intestines'
                          : selectedOrgan.id === 'ureters_bladder'
                          ? 'bladder'
                          : selectedOrgan.id === 'trachea_bronchi'
                          ? 'larynx'
                          : selectedOrgan.id;
                      const subModel = ORGAN_SUBSTRUCTURES[subKey];
                      if (!subModel || !subModel.structures.length) return null;
                      return (
                        <div className="hb-info-block space-y-1.5">
                          <div className="font-bold text-[var(--hb-accent-ink)]">
                            {subModel.name} Sub-Structures ({subModel.structures.length})
                          </div>
                          <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                            {subModel.structures.map((st) => (
                              <div
                                key={st.id}
                                className="rounded-lg border border-[var(--hb-line)] bg-[var(--hb-paper)] p-1.5 text-[11px]"
                              >
                                <div className="font-semibold text-[var(--hb-ink)]">
                                  {st.label} · <span className="font-normal text-[var(--hb-mute)]">{st.group}</span>
                                </div>
                                <div className="text-[10.5px] text-[var(--hb-ink-2)]">{st.description}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="hb-inspector-scroll space-y-4">
                    {/* Explode Dissection Slider */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>Explode Dissection</span>
                        <span className="font-mono text-[var(--hb-accent-ink)]">
                          {Math.round(explode * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        aria-label="Explode anatomy percentage"
                        min={0}
                        max={1}
                        step={0.02}
                        value={explode}
                        onChange={(e) => setExplode(Number(e.target.value))}
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        {[0, 0.45, 1].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setExplode(v)}
                            className={`hb-btn hb-btn--sm ${
                              Math.abs(explode - v) < 0.04 ? 'hb-btn--accent' : ''
                            }`}
                          >
                            {Math.round(v * 100)}%
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Visualization Modes */}
                    <div className="space-y-2 border-t border-[var(--hb-line)] pt-3">
                      <div className="hb-kicker">Rendering Modes</div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setXRay((x) => !x)}
                          className={`hb-btn hb-btn--sm ${xray ? 'hb-btn--accent' : ''}`}
                        >
                          X-Ray {xray ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (surfaceVisible) {
                              setSysVis((p) => ({ ...p, integumentary: false }));
                            } else {
                              setSysVis((p) => ({ ...p, integumentary: true }));
                              setHiddenOrganIds((prev) =>
                                prev.filter((id) => id !== 'skin_envelope')
                              );
                            }
                          }}
                          className={`hb-btn hb-btn--sm ${surfaceVisible ? 'hb-btn--accent' : ''}`}
                        >
                          Skin Shell {surfaceVisible ? 'On' : 'Off'}
                        </button>
                      </div>
                    </div>

                    {/* Cross-Section Slicer */}
                    <div className="space-y-2 border-t border-[var(--hb-line)] pt-3">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1.5">
                          <Scissors className="h-3.5 w-3.5 text-[var(--hb-accent-ink)]" />
                          Cross-Section Plane
                        </span>
                        <span className="font-mono text-[10.5px] uppercase text-[var(--hb-mute)]">
                          {sliceAxis}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {(['none', 'sagittal', 'coronal', 'axial'] as SliceAxis[]).map((ax) => (
                          <button
                            key={ax}
                            type="button"
                            onClick={() => setSliceAxis(ax)}
                            className={`hb-btn hb-btn--sm capitalize ${
                              sliceAxis === ax ? 'hb-btn--accent' : ''
                            }`}
                          >
                            {ax === 'none' ? 'Off' : ax.slice(0, 3)}
                          </button>
                        ))}
                      </div>
                      {sliceAxis !== 'none' && (
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-[var(--hb-mute)]">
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

                    {/* Live Physiology BPM */}
                    <div className="space-y-2 border-t border-[var(--hb-line)] pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">Physiology Motion</span>
                        <button
                          type="button"
                          onClick={() => setPhysioPlaying((p) => !p)}
                          className={`hb-btn hb-btn--sm ${physioPlaying ? 'hb-btn--accent' : ''}`}
                        >
                          {physioPlaying ? (
                            <Pause className="h-3 w-3" />
                          ) : (
                            <Play className="h-3 w-3" />
                          )}
                          {physioPlaying ? 'Live' : 'Paused'}
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[var(--hb-mute)]">
                        <span>Cardiac &amp; Lung Cycle</span>
                        <span className="font-mono font-bold text-[var(--hb-ink)]">{bpm} BPM</span>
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

                    <div className="border-t border-[var(--hb-line)] pt-3">
                      <button
                        type="button"
                        onClick={resetDissection}
                        className="hb-btn hb-btn--sm w-full"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset All Lab Controls
                      </button>
                    </div>
                  </div>
                )}
              </aside>
            ) : (
              <div className="hb-drawer-reopen-right">
                <button
                  type="button"
                  onClick={() => setRightDrawerOpen(true)}
                  className="hb-btn hb-btn--sm"
                >
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  Inspector
                </button>
              </div>
            ))}

          {/* ── BOTTOM CAMERA & REGION CONTROL DOCK ────────────────────────────── */}
          {!zenHidden && (
            <div className="hb-bottom-dock" role="toolbar" aria-label="3D Camera Controls">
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
                      activePreset === v ? 'hb-btn--accent' : ''
                    }`}
                  >
                    {v === 'iso' ? 'Iso' : v}
                  </button>
                )
              )}

              <span className="hb-dock-sep" />

              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => viewerRef.current?.zoomStep(0.78)}
                className="hb-btn hb-btn--sm hb-btn--icon"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => viewerRef.current?.zoomStep(1.28)}
                className="hb-btn hb-btn--sm hb-btn--icon"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                className={`hb-btn hb-btn--sm ${autoRotate ? 'hb-btn--accent' : ''}`}
              >
                <RotateCw className="h-3.5 w-3.5" />
                Orbit
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsolatedOrganId(null);
                  viewerRef.current?.setViewPreset('iso', true);
                }}
                className="hb-btn hb-btn--sm"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            </div>
          )}
        </section>
      )}

      {/* ── TAB 2: 11 SYSTEMS DIRECTORY ───────────────────────────────────────── */}
      {subTab === 'systems' && (
        <div className="hb-page-wrap space-y-5">
          <div className="hb-card flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="hb-kicker">01 · Comprehensive Physiological Systems Atlas</span>
              <h2 className="mt-1 font-[var(--hb-serif)] text-2xl font-semibold text-[var(--hb-ink)]">
                Eleven Integrated Organ Systems ({ORGANS.length} Structures)
              </h2>
              <p className="text-xs text-[var(--hb-mute)]">
                Browse each body system with FMA ontology identifiers or isolate any system directly in 3D.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-[var(--hb-mute)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter systems, FMA ID, Latin..."
                className="min-h-[38px] rounded-xl border border-[var(--hb-line-2)] bg-[var(--hb-panel-2)] px-3 text-xs text-[var(--hb-ink)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSystemFilter('all')}
              className={`hb-btn hb-btn--sm ${systemFilter === 'all' ? 'hb-btn--accent' : ''}`}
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
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: sys.color }} />
                {sys.shortName}
              </button>
            ))}
          </div>

          <div className="hb-grid">
            {BODY_SYSTEMS.filter((s) => systemFilter === 'all' || s.id === systemFilter).map(
              (sys) => {
                const sysOrgans = filteredDirectoryOrgans.filter((o) => o.systemId === sys.id);
                if (searchQuery && sysOrgans.length === 0) return null;
                return (
                  <div key={sys.id} className="hb-card flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="hb-kicker">
                          {sys.code} · {sys.fmaRoot}
                        </span>
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: sys.color }}
                        />
                      </div>
                      <h3 className="font-[var(--hb-serif)] text-xl font-semibold text-[var(--hb-ink)]">
                        {sys.name}
                      </h3>
                      <p className="text-xs leading-relaxed text-[var(--hb-ink-2)]">{sys.summary}</p>
                      <div className="hb-metric-grid pt-1">
                        {sys.keyFacts.map((f) => (
                          <div key={f.label} className="hb-metric-cell">
                            <div className="font-mono text-[9.5px] text-[var(--hb-mute)]">
                              {f.label}
                            </div>
                            <div className="text-xs font-bold text-[var(--hb-ink)]">{f.value}</div>
                          </div>
                        ))}
                      </div>
                      <div className="space-y-1 pt-2">
                        {sysOrgans.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => jumpToOrganIn3D(o)}
                            className="flex min-h-[34px] w-full items-center justify-between rounded-lg border border-[var(--hb-line)] bg-[var(--hb-panel-2)] px-2.5 text-left text-xs font-semibold text-[var(--hb-ink)] hover:border-[var(--hb-accent)]"
                          >
                            <span className="truncate">{o.name}</span>
                            <span className="ml-2 shrink-0 font-mono text-[10px] text-[var(--hb-accent-ink)]">
                              {o.fmaId} ↗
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
                      className="hb-btn hb-btn--sm hb-btn--accent w-full"
                    >
                      Isolate {sys.shortName} in 3D
                    </button>
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* ── TAB 3: FULL ORGAN MONOGRAPH SHEET ──────────────────────────────────── */}
      {subTab === 'inspector' && (
        <div className="hb-page-wrap space-y-5">
          <div className="hb-card flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="hb-kicker">
                {selectedOrgan.tag} · {selectedOrgan.fmaId} · {currentSystem.name} ·{' '}
                {selectedOrgan.region}
              </span>
              <h2 className="mt-1 font-[var(--hb-serif)] text-3xl font-semibold text-[var(--hb-ink)]">
                {selectedOrgan.name}
              </h2>
              <p className="font-[var(--hb-serif)] text-sm italic text-[var(--hb-mute)]">
                Terminologia Anatomica: {selectedOrgan.latinName}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Choose anatomical structure"
                value={selectedOrganId}
                onChange={(e) => setSelectedOrganId(e.target.value)}
                className="min-h-[38px] rounded-xl border border-[var(--hb-line-2)] bg-[var(--hb-panel-2)] px-3 text-xs font-semibold text-[var(--hb-ink)]"
              >
                {ORGANS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.tag} · {o.name} ({o.fmaId})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => jumpToOrganIn3D(selectedOrgan)}
                className="hb-btn hb-btn--accent"
              >
                <Focus className="h-4 w-4" />
                Inspect in 3D
              </button>
              <button
                type="button"
                onClick={() => jumpToOrganIn3D(selectedOrgan, true)}
                className="hb-btn"
              >
                <Crosshair className="h-4 w-4" />
                Isolate in 3D
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="hb-card space-y-3">
              <span className="hb-kicker">Anatomical Overview &amp; Metrics</span>
              <p className="text-sm leading-relaxed text-[var(--hb-ink-2)]">
                {selectedOrgan.summary}
              </p>
              <div className="hb-metric-grid">
                {selectedOrgan.metrics.map((m) => (
                  <div key={m.label} className="hb-metric-cell">
                    <div className="font-mono text-[10px] uppercase text-[var(--hb-mute)]">
                      {m.label}
                    </div>
                    <div className="mt-1 text-xs font-bold text-[var(--hb-ink)]">{m.value}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t border-[var(--hb-line)] pt-3 text-xs">
                <div>
                  <strong className="text-[var(--hb-accent-ink)]">Arterial / Vascular Supply: </strong>
                  <span className="text-[var(--hb-ink-2)]">{selectedOrgan.bloodSupply}</span>
                </div>
                <div>
                  <strong className="text-[var(--hb-accent-ink)]">Innervation: </strong>
                  <span className="text-[var(--hb-ink-2)]">{selectedOrgan.innervation}</span>
                </div>
                <div className="rounded-xl bg-[var(--hb-accent-soft)] p-3 text-[var(--hb-ink)]">
                  <strong className="text-[var(--hb-accent-ink)]">Clinical Pearl: </strong>
                  {selectedOrgan.clinicalNotes}
                </div>
              </div>
            </div>

            <div className="hb-card space-y-4">
              <div>
                <span className="hb-kicker">Core Physiological Roles</span>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--hb-ink-2)]">
                  {selectedOrgan.functions.map((fn, idx) => (
                    <li key={idx}>{fn}</li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[var(--hb-line)] pt-3">
                <span className="hb-kicker">Functional Pathway Steps</span>
                <ol className="mt-2 space-y-2">
                  {selectedOrgan.pathwaySteps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-[var(--hb-line)] bg-[var(--hb-panel-2)] p-2.5 text-xs text-[var(--hb-ink)]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--hb-accent)] font-mono text-[11px] font-bold text-white">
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

      {/* ── TAB 4: LIVE 3D ANATOMY QUIZ LAUNCHER ───────────────────────────────── */}
      {subTab === 'quiz' && (
        <div className="hb-page-wrap max-w-3xl space-y-4">
          <div className="hb-card space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--hb-accent)] text-white">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <span className="hb-kicker">Interactive 3D Practical Exam</span>
                <h2 className="font-[var(--hb-serif)] text-2xl font-semibold text-[var(--hb-ink)]">
                  Locate Structures Directly on the 3D Body
                </h2>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[var(--hb-ink-2)]">
              Test your topographical anatomy directly on the live 3D cadaver model. Rotate, explode
              layers, slice cross-sections, or toggle X-Ray mode to tap deep structures cleanly.
            </p>

            <div className="space-y-2">
              <div className="font-mono text-[11px] font-bold uppercase text-[var(--hb-mute)]">
                Choose Quiz Scope
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setQuizSystem('all')}
                  className={`hb-btn hb-btn--sm ${quizSystem === 'all' ? 'hb-btn--accent' : ''}`}
                >
                  All Internal Systems (10 Questions)
                </button>
                {BODY_SYSTEMS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setQuizSystem(s.id)}
                    className={`hb-btn hb-btn--sm ${quizSystem === s.id ? 'hb-btn--accent' : ''}`}
                  >
                    {s.shortName} ({organsBySystem[s.id].length})
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[var(--hb-line)] pt-4">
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
                Return to 3D Atlas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
