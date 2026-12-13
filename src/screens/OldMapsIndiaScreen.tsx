import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Compass,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Filter,
  Hand,
  Layers,
  MapPin,
  Maximize2,
  Mountain,
  Pause,
  PenTool,
  Play,
  Plus,
  RefreshCw,
  Route,
  Search,
  Trash2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  createStylusGuardState,
  hasLockedDrawingPointer,
  initGlobalStylusMonitor,
  isContactOversized,
  isHardwareStylusEvent,
  isPenHoldPalmWindowActive,
  isPointerLockedForDrawing,
  lockPointerForDrawing,
  markHardwareStylusActivity,
  noteStylusHoverEvent,
  releaseLockedPointer,
  resolveCanvasPointerAction,
  touchDrawActivity,
  usePalmSensitivity,
} from '../utils/stylusInput';
import {
  ANDAMAN_NICOBAR_ISLANDS,
  HISTORICAL_ERAS,
  INDIA_BOUNDS,
  INDIA_INTERNAL_SURVEY_LINES,
  INDIA_MODERN_BORDER,
  INDIA_MOUNTAINS,
  INDIA_RIVERS,
  INDIA_SUBCONTINENT_COAST,
  INDIAN_KINGDOM_MAPS,
  IST_MERIDIAN_LON,
  LAKSHADWEEP_ISLANDS,
  SRI_LANKA_COAST,
  TROPIC_OF_CANCER_LAT,
  type GeoPoint,
  type HistoricalSite,
  type IndianKingdomMap,
} from '../data/indiaOldMapsData';
import type { BookItem } from '../types';
import { dbAll } from '../db/studyDb';
import {
  buildPresetExamHits,
  EXAM_CATEGORY_META,
  EXAM_PRESET_PACKS,
  isSocialStudiesBook,
  scanBooksForExamLocations,
  type ExamCategory,
  type ExamLocationHit,
} from '../utils/examGeoPinpointer';
import { getSafeDpr } from '../utils/deviceMemory';

interface OldMapsIndiaScreenProps {
  fingerDraw: boolean;
  onToggleFingerDraw: () => void;
  onToast: (msg: string) => void;
}

interface GeoStroke {
  id: string;
  color: string;
  width: number;
  points: GeoPoint[];
}

interface StackedLayer {
  mapId: string;
  visible: boolean;
  opacity: number;
}

type SidebarTab = 'discover' | 'exam' | 'compare' | 'dossier';
type SortOrder = 'chronological' | 'latest' | 'sites' | 'active-first';

const ANNOTATION_COLORS = ['#ff6b1a', '#0c0c0c', '#15803d', '#1d4ed8', '#c63d2b'];
const TIMELINE_MIN = -3300;
const TIMELINE_MAX = 1947;
const TIMELINE_SPAN = TIMELINE_MAX - TIMELINE_MIN;
const RULER_TICKS = [-3000, -2000, -1000, -500, 0, 500, 1000, 1500, 1947];

// Conformal Spherical Mercator projection helpers -> guarantees true 1:1 local proportions across India
function latToMercY(lat: number): number {
  const clamped = Math.max(-80, Math.min(80, lat));
  return Math.log(Math.tan(Math.PI / 4 + (clamped * Math.PI) / 360));
}

function mercYToLat(y: number): number {
  return ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;
}

const MERC_MIN_Y = latToMercY(INDIA_BOUNDS.minLat);
const MERC_MAX_Y = latToMercY(INDIA_BOUNDS.maxLat);
const MERC_SPAN_Y = MERC_MAX_Y - MERC_MIN_Y;
const LON_SPAN_RAD = ((INDIA_BOUNDS.maxLon - INDIA_BOUNDS.minLon) * Math.PI) / 180;
const GEO_MERC_ASPECT = LON_SPAN_RAD / MERC_SPAN_Y;

function formatYearLabel(year: number): string {
  if (year < 0) return `${Math.abs(year)} BCE`;
  if (year === 0) return '1 CE';
  return `${year} CE`;
}

function projectGeoToNorm(lat: number, lon: number): { nx: number; ny: number } {
  const lonSpan = INDIA_BOUNDS.maxLon - INDIA_BOUNDS.minLon;
  const nx = (lon - INDIA_BOUNDS.minLon) / lonSpan;
  const ny = 1 - (latToMercY(lat) - MERC_MIN_Y) / MERC_SPAN_Y;
  return { nx, ny };
}

function unprojectNormToGeo(nx: number, ny: number): GeoPoint {
  const lonSpan = INDIA_BOUNDS.maxLon - INDIA_BOUNDS.minLon;
  const mercY = MERC_MIN_Y + (1 - ny) * MERC_SPAN_Y;
  return {
    lon: INDIA_BOUNDS.minLon + nx * lonSpan,
    lat: mercYToLat(mercY),
  };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Android 8.1 Chrome 61-83 WebView safe rounded rectangle helper (never calls ctx.roundRect)
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getMapGeoBounds(map: IndianKingdomMap): {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
} {
  let minLat = 90;
  let maxLat = -90;
  let minLon = 180;
  let maxLon = -180;
  for (const reg of map.regions) {
    for (const poly of reg.polygons) {
      for (const pt of poly) {
        if (pt.lat < minLat) minLat = pt.lat;
        if (pt.lat > maxLat) maxLat = pt.lat;
        if (pt.lon < minLon) minLon = pt.lon;
        if (pt.lon > maxLon) maxLon = pt.lon;
      }
    }
  }
  for (const s of map.sites) {
    if (s.lat < minLat) minLat = s.lat;
    if (s.lat > maxLat) maxLat = s.lat;
    if (s.lon < minLon) minLon = s.lon;
    if (s.lon > maxLon) maxLon = s.lon;
  }
  return { minLat, maxLat, minLon, maxLon };
}

const INDIA_COAST_SVG_PATH = (() => {
  const pts = INDIA_MODERN_BORDER.map((p) => {
    const n = projectGeoToNorm(p.lat, p.lon);
    const x = n.nx * 52 * GEO_MERC_ASPECT + 6;
    const y = n.ny * 54 + 5;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `M${pts.join(' L')} Z`;
})();

function buildKingdomFootprintPaths(map: IndianKingdomMap): string[] {
  const paths: string[] = [];
  for (const reg of map.regions) {
    for (const poly of reg.polygons) {
      if (poly.length < 3) continue;
      const pts = poly.map((p) => {
        const n = projectGeoToNorm(p.lat, p.lon);
        const x = n.nx * 52 * GEO_MERC_ASPECT + 6;
        const y = n.ny * 54 + 5;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      });
      paths.push(`M${pts.join(' L')} Z`);
    }
  }
  return paths;
}

const MiniIndiaFootprint: React.FC<{ map: IndianKingdomMap; active: boolean }> = ({
  map,
  active,
}) => {
  const footprintPaths = useMemo(() => buildKingdomFootprintPaths(map), [map]);
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-14 w-14 shrink-0 rounded-xl border border-[var(--line)] bg-[var(--bg2)]"
      aria-hidden="true"
    >
      <path
        d={INDIA_COAST_SVG_PATH}
        fill="var(--card)"
        stroke="var(--mute)"
        strokeOpacity={0.55}
        strokeWidth={1.1}
      />
      {footprintPaths.map((d, idx) => (
        <path
          key={idx}
          d={d}
          fill={active ? '#ff6b1a' : map.primaryColor}
          fillOpacity={active ? 0.55 : 0.42}
          stroke={active ? '#ff6b1a' : '#0c0c0c'}
          strokeWidth={1.2}
        />
      ))}
    </svg>
  );
};

export const OldMapsIndiaScreen: React.FC<OldMapsIndiaScreenProps> = ({
  fingerDraw,
  onToggleFingerDraw,
  onToast,
}) => {
  const [palmThreshold] = usePalmSensitivity();
  const [selectedMapId, setSelectedMapId] = useState<string>('maurya-empire');
  const [stackedLayers, setStackedLayers] = useState<StackedLayer[]>([
    { mapId: 'maurya-empire', visible: true, opacity: 0.88 },
  ]);
  const [eraFilter, setEraFilter] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('chronological');
  const [filterByViewport, setFilterByViewport] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);

  const [timelineYear, setTimelineYear] = useState<number>(-250);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState<boolean>(false);

  const [masterOpacity, setMasterOpacity] = useState<number>(0.88);
  const [splitCompare, setSplitCompare] = useState<boolean>(false);
  const [splitRatio, setSplitRatio] = useState<number>(0.54);

  const [showModernBorder, setShowModernBorder] = useState<boolean>(true);
  const [showTerrainRivers, setShowTerrainRivers] = useState<boolean>(true);
  const [showTradeRoutes, setShowTradeRoutes] = useState<boolean>(true);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [sideTab, setSideTab] = useState<SidebarTab>('discover');
  const [selectedSite, setSelectedSite] = useState<HistoricalSite | null>(null);

  // Social Textbook Exam Pinpointer state
  const [textbooks, setTextbooks] = useState<BookItem[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string>('all');
  const [examHits, setExamHits] = useState<ExamLocationHit[]>([]);
  const [examCatFilter, setExamCatFilter] = useState<'all' | ExamCategory>('all');
  const [activeExamPreset, setActiveExamPreset] = useState<string>('');
  const [showExamPins, setShowExamPins] = useState<boolean>(true);
  const [selectedExamHit, setSelectedExamHit] = useState<ExamLocationHit | null>(null);
  const [scanningBooks, setScanningBooks] = useState<boolean>(false);

  // Camera state (centered on India 22.4°N, 82.6°E)
  const [zoom, setZoom] = useState<number>(1.04);
  const [center, setCenter] = useState<{ nx: number; ny: number }>(() =>
    projectGeoToNorm(22.4, 82.6)
  );
  const [cursorGeo, setCursorGeo] = useState<GeoPoint>({ lat: 22.4, lon: 82.6 });
  const lastCursorUpdateRef = useRef<number>(0);

  // Stylus / Finger annotation mode
  const [mapMode, setMapMode] = useState<'explore' | 'annotate'>('explore');
  const [penColor, setPenColor] = useState<string>('#ff6b1a');
  const [strokesByMap, setStrokesByMap] = useState<Record<string, GeoStroke[]>>({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 1024, height: 680 });

  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origCenter: { nx: number; ny: number };
    moved: boolean;
  } | null>(null);
  const wipeDragRef = useRef<{ pointerId: number } | null>(null);
  const activeStrokeRef = useRef<{ pointerId: number; stroke: GeoStroke } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);
  const stylusGuardRef = useRef(createStylusGuardState());

  useEffect(() => {
    initGlobalStylusMonitor();
  }, []);

  // Load Textbooks & Scan Social Textbooks for Exam Pins
  const runTextbookScan = useCallback(
    async (bookFilterId: string = selectedBookId, showToast = false) => {
      setScanningBooks(true);
      try {
        const all = await dbAll<BookItem>('books');
        const tbooks = all
          .filter((b) => b.kind === 'textbook')
          .sort((a, b) => {
            const aSoc = isSocialStudiesBook(a) ? 0 : 1;
            const bSoc = isSocialStudiesBook(b) ? 0 : 1;
            if (aSoc !== bSoc) return aSoc - bSoc;
            return b.addedAt - a.addedAt;
          });
        setTextbooks(tbooks);

        // Prefer social textbooks automatically if "all" selected and social books exist
        const socBooks = tbooks.filter(isSocialStudiesBook);
        const scanPool =
          bookFilterId === 'all' && socBooks.length > 0 ? socBooks : tbooks;
        const hits = scanBooksForExamLocations(scanPool, bookFilterId);
        setActiveExamPreset('');
        setExamHits(hits);
        if (showToast) {
          onToast(
            hits.length > 0
              ? `Pinned ${hits.length} exam locations from textbooks`
              : 'No matching Social Studies places yet — import a History/Geography PDF or try Exam Presets'
          );
        }
      } finally {
        setScanningBooks(false);
      }
    },
    [onToast, selectedBookId]
  );

  useEffect(() => {
    runTextbookScan('all', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedMap: IndianKingdomMap = useMemo(
    () => INDIAN_KINGDOM_MAPS.find((m) => m.id === selectedMapId) || INDIAN_KINGDOM_MAPS[2],
    [selectedMapId]
  );

  // Ensure active map stays synced in compare stack if user clicks from Discover when single-layer mode
  const selectAndInspectMap = useCallback(
    (map: IndianKingdomMap, openDossier = false) => {
      setSelectedMapId(map.id);
      setSelectedSite(null);
      setTimelineYear(Math.round((map.startYear + map.endYear) / 2));
      setCenter(projectGeoToNorm(map.focusCenter.lat, map.focusCenter.lon));
      setZoom(map.focusZoom);
      setStackedLayers((prev) => {
        if (prev.some((l) => l.mapId === map.id)) {
          return prev.map((l) => (l.mapId === map.id ? { ...l, visible: true } : l));
        }
        // Keep compare stack updated: replace bottom primary if stack has 1 item, else append
        if (prev.length <= 1) {
          return [{ mapId: map.id, visible: true, opacity: masterOpacity }];
        }
        return [{ mapId: map.id, visible: true, opacity: 0.85 }, ...prev];
      });
      if (openDossier) setSideTab('dossier');
    },
    [masterOpacity]
  );

  const toggleStackLayer = useCallback(
    (map: IndianKingdomMap) => {
      setStackedLayers((prev) => {
        const exists = prev.some((l) => l.mapId === map.id);
        if (exists) {
          if (prev.length === 1) {
            onToast('Keep at least one map visible in Compare Stack');
            return prev;
          }
          const next = prev.filter((l) => l.mapId !== map.id);
          if (selectedMapId === map.id && next[0]) {
            setSelectedMapId(next[0].mapId);
          }
          onToast(`Removed ${map.shortTitle} from Compare Stack`);
          return next;
        }
        onToast(`Pinned ${map.shortTitle} to Compare Stack`);
        return [{ mapId: map.id, visible: true, opacity: 0.78 }, ...prev];
      });
    },
    [onToast, selectedMapId]
  );

  // Playback sweep through Indian history
  useEffect(() => {
    if (!isPlayingTimeline) return;
    const timer = window.setInterval(() => {
      setTimelineYear((prev) => {
        const step = prev < -500 ? 100 : prev < 1200 ? 50 : 25;
        const next = prev + step;
        return next > TIMELINE_MAX ? TIMELINE_MIN : next;
      });
    }, 380);
    return () => window.clearInterval(timer);
  }, [isPlayingTimeline]);

  // Coordinate conversions using Conformal Mercator 1:1 proportions
  const getProjectionBox = useCallback(
    (w: number, h: number) => {
      const geoAspect = GEO_MERC_ASPECT;
      const boxAspect = w / Math.max(1, h);

      let baseW = w * 0.88;
      let baseH = baseW / geoAspect;
      if (boxAspect < geoAspect) {
        baseW = w * 0.90;
        baseH = baseW / geoAspect;
      } else {
        baseH = h * 0.86;
        baseW = baseH * geoAspect;
      }
      return { baseW, baseH };
    },
    []
  );

  const geoToPixel = useCallback(
    (lat: number, lon: number, w: number, h: number) => {
      const { baseW, baseH } = getProjectionBox(w, h);
      const { nx, ny } = projectGeoToNorm(lat, lon);
      return {
        x: w / 2 + (nx - center.nx) * baseW * zoom,
        y: h / 2 + (ny - center.ny) * baseH * zoom,
      };
    },
    [center, getProjectionBox, zoom]
  );

  const pixelToGeo = useCallback(
    (px: number, py: number, w: number, h: number): GeoPoint => {
      const { baseW, baseH } = getProjectionBox(w, h);
      const nx = center.nx + (px - w / 2) / (baseW * zoom);
      const ny = center.ny + (py - h / 2) / (baseH * zoom);
      return unprojectNormToGeo(nx, ny);
    },
    [center, getProjectionBox, zoom]
  );

  // Current visible India bounding box for OldMapsOnline spatial filtering ("Visible in map view")
  const viewportGeoBounds = useMemo(() => {
    const tl = pixelToGeo(0, 0, canvasSize.width, canvasSize.height);
    const br = pixelToGeo(canvasSize.width, canvasSize.height, canvasSize.width, canvasSize.height);
    return {
      minLat: Math.min(tl.lat, br.lat),
      maxLat: Math.max(tl.lat, br.lat),
      minLon: Math.min(tl.lon, br.lon),
      maxLon: Math.max(tl.lon, br.lon),
    };
  }, [canvasSize.height, canvasSize.width, pixelToGeo]);

  const mapGeoBoundsLookup = useMemo(() => {
    const out: Record<string, { minLat: number; maxLat: number; minLon: number; maxLon: number }> =
      {};
    for (const m of INDIAN_KINGDOM_MAPS) {
      out[m.id] = getMapGeoBounds(m);
    }
    return out;
  }, []);

  const isMapVisibleInView = useCallback(
    (map: IndianKingdomMap) => {
      const b = mapGeoBoundsLookup[map.id];
      if (!b) return true;
      return !(
        b.maxLat < viewportGeoBounds.minLat ||
        b.minLat > viewportGeoBounds.maxLat ||
        b.maxLon < viewportGeoBounds.minLon ||
        b.minLon > viewportGeoBounds.maxLon
      );
    },
    [mapGeoBoundsLookup, viewportGeoBounds]
  );

  // Discover filtered + spatially filtered + sorted maps
  const discoverMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = INDIAN_KINGDOM_MAPS.filter((m) => {
      if (eraFilter !== 'all' && m.eraGroup !== eraFilter) return false;
      if (filterByViewport && !q && !isMapVisibleInView(m)) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.periodLabel.toLowerCase().includes(q) ||
        m.capitalSummary.toLowerCase().includes(q) ||
        m.keyRulers.some((r) => r.toLowerCase().includes(q)) ||
        m.sites.some(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.historicalName || '').toLowerCase().includes(q)
        )
      );
    });

    const sorted = [...list];
    if (sortOrder === 'chronological') {
      sorted.sort((a, b) => a.startYear - b.startYear);
    } else if (sortOrder === 'latest') {
      sorted.sort((a, b) => b.endYear - a.endYear);
    } else if (sortOrder === 'sites') {
      sorted.sort((a, b) => b.sites.length - a.sites.length);
    } else if (sortOrder === 'active-first') {
      sorted.sort((a, b) => {
        const aOn = timelineYear >= a.startYear && timelineYear <= a.endYear ? 0 : 1;
        const bOn = timelineYear >= b.startYear && timelineYear <= b.endYear ? 0 : 1;
        if (aOn !== bOn) return aOn - bOn;
        return a.startYear - b.startYear;
      });
    }
    return sorted;
  }, [eraFilter, filterByViewport, isMapVisibleInView, searchQuery, sortOrder, timelineYear]);

  // Quick Place / City Search matches across all Indian historical maps
  const matchingPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{ site: HistoricalSite; map: IndianKingdomMap }> = [];
    for (const map of INDIAN_KINGDOM_MAPS) {
      for (const site of map.sites) {
        if (
          site.name.toLowerCase().includes(q) ||
          (site.historicalName || '').toLowerCase().includes(q) ||
          site.note.toLowerCase().includes(q)
        ) {
          hits.push({ site, map });
        }
      }
    }
    return hits.slice(0, 8);
  }, [searchQuery]);

  const handleTimelineScrub = useCallback(
    (year: number) => {
      setTimelineYear(year);
      const activeAtYear = INDIAN_KINGDOM_MAPS.filter(
        (m) => year >= m.startYear && year <= m.endYear
      );
      if (activeAtYear.length > 0 && !activeAtYear.some((m) => m.id === selectedMapId)) {
        const pick = activeAtYear[0];
        setSelectedMapId(pick.id);
        setSelectedSite(null);
        setStackedLayers((prev) =>
          prev.length <= 1 ? [{ mapId: pick.id, visible: true, opacity: masterOpacity }] : prev
        );
      } else if (activeAtYear.length === 0) {
        let nearest = INDIAN_KINGDOM_MAPS[0];
        let bestDist = Infinity;
        for (const m of INDIAN_KINGDOM_MAPS) {
          const mid = (m.startYear + m.endYear) / 2;
          const d = Math.abs(year - mid);
          if (d < bestDist) {
            bestDist = d;
            nearest = m;
          }
        }
        setSelectedMapId(nearest.id);
        setStackedLayers((prev) =>
          prev.length <= 1 ? [{ mapId: nearest.id, visible: true, opacity: masterOpacity }] : prev
        );
      }
    },
    [masterOpacity, selectedMapId]
  );

  // Sync primary map selection when timeline plays forward
  useEffect(() => {
    if (!isPlayingTimeline) return;
    handleTimelineScrub(timelineYear);
  }, [handleTimelineScrub, isPlayingTimeline, timelineYear]);

  const focusOnSite = useCallback(
    (site: HistoricalSite, ownerMap?: IndianKingdomMap) => {
      if (ownerMap && ownerMap.id !== selectedMapId) {
        setSelectedMapId(ownerMap.id);
        setStackedLayers((prev) =>
          prev.some((l) => l.mapId === ownerMap.id)
            ? prev
            : [{ mapId: ownerMap.id, visible: true, opacity: masterOpacity }, ...prev.slice(0, 3)]
        );
      }
      setSelectedSite(site);
      setSideTab('dossier');
      setCenter(projectGeoToNorm(site.lat, site.lon));
      setZoom((z) => Math.max(z, 2.3));
      setSearchOpen(false);
    },
    [masterOpacity, selectedMapId]
  );

  const resetFitIndia = useCallback(() => {
    setCenter(projectGeoToNorm(22.4, 82.6));
    setZoom(1.04);
  }, []);

  const filteredExamHits = useMemo(
    () =>
      examHits.filter(
        (h) => examCatFilter === 'all' || h.place.category === examCatFilter
      ),
    [examCatFilter, examHits]
  );

  const focusOnExamHit = useCallback((hit: ExamLocationHit) => {
    setSelectedSite(null);
    setSelectedExamHit(hit);
    setShowExamPins(true);
    setSideTab('exam');
    setCenter(projectGeoToNorm(hit.place.lat, hit.place.lon));
    setZoom((z) => Math.max(z, 2.35));
  }, []);

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setCanvasSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Cartographic Canvas Renderer (Slate Monochrome + Safety Orange Aesthetic)
  const renderMap = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width: w, height: h } = canvasSize;
    const dpr = getSafeDpr(1.5);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawPolygon = (pts: GeoPoint[]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const p = geoToPixel(pt.lat, pt.lon, w, h);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
    };

    const wipeX = Math.round(w * splitRatio);

    const drawBaseLayer = (mode: 'modern' | 'historical') => {
      ctx.save();
      // Slate-toned sea gradient (Modern crisp architectural slate vs Warm archival drafting paper)
      const seaGrad = ctx.createRadialGradient(
        w * 0.52,
        h * 0.48,
        40,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.78
      );
      if (mode === 'historical' && masterOpacity > 0.15) {
        seaGrad.addColorStop(0, '#eae8e1');
        seaGrad.addColorStop(1, '#d8d5cc');
      } else {
        seaGrad.addColorStop(0, '#e3e7ea');
        seaGrad.addColorStop(1, '#cfd7dd');
      }
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, w, h);

      // Clean graticule grid
      ctx.strokeStyle =
        mode === 'historical' ? 'rgba(12, 12, 12, 0.08)' : 'rgba(12, 12, 12, 0.07)';
      ctx.lineWidth = 1;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(12, 12, 12, 0.45)';

      for (let lon = 64; lon <= 96; lon += 4) {
        const pTop = geoToPixel(INDIA_BOUNDS.maxLat, lon, w, h);
        const pBot = geoToPixel(INDIA_BOUNDS.minLat, lon, w, h);
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y);
        ctx.stroke();
        if (pTop.x > 60 && pTop.x < w - 60) {
          ctx.fillText(`${lon}°E`, pTop.x + 4, 16);
        }
      }
      for (let lat = 8; lat <= 36; lat += 4) {
        const pLeft = geoToPixel(lat, INDIA_BOUNDS.minLon, w, h);
        const pRight = geoToPixel(lat, INDIA_BOUNDS.maxLon, w, h);
        ctx.beginPath();
        ctx.moveTo(pLeft.x, pLeft.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.stroke();
        if (pLeft.y > 70 && pLeft.y < h - 90) {
          ctx.fillText(`${lat}°N`, w - 42, pLeft.y - 4);
        }
      }

      // Tropic of Cancer (23.437°N) & IST Meridian (82.5°E) subtle drafting lines
      const tropicY = geoToPixel(TROPIC_OF_CANCER_LAT, INDIA_BOUNDS.minLon, w, h).y;
      if (tropicY > 50 && tropicY < h - 80) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(255, 107, 26, 0.36)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, tropicY);
        ctx.lineTo(w, tropicY);
        ctx.stroke();
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(255, 107, 26, 0.82)';
        ctx.fillText('TROPIC OF CANCER 23°26′N', Math.max(18, w * 0.68), tropicY - 4);
        ctx.restore();
      }
      const istX = geoToPixel(INDIA_BOUNDS.maxLat, IST_MERIDIAN_LON, w, h).x;
      if (istX > 60 && istX < w - 60) {
        ctx.save();
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = 'rgba(12, 12, 12, 0.22)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(istX, 0);
        ctx.lineTo(istX, h);
        ctx.stroke();
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(12, 12, 12, 0.55)';
        ctx.fillText('IST 82°30′E', istX + 4, 34);
        ctx.restore();
      }

      // Indian Subcontinent + Island Territories + Sri Lanka land fills
      const landFill = mode === 'historical' ? '#f9f9f6' : '#f4f6f5';
      drawPolygon(INDIA_SUBCONTINENT_COAST);
      ctx.fillStyle = landFill;
      ctx.fill();
      ctx.lineWidth = 1.45;
      ctx.strokeStyle = '#333330';
      ctx.stroke();

      // Andaman & Nicobar Islands
      for (const poly of ANDAMAN_NICOBAR_ISLANDS) {
        drawPolygon(poly);
        ctx.fillStyle = '#fff9f2';
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = '#1d1d1b';
        ctx.stroke();
      }

      // Lakshadweep Coral Atolls
      for (const isl of LAKSHADWEEP_ISLANDS) {
        const ip = geoToPixel(isl.lat, isl.lon, w, h);
        ctx.beginPath();
        ctx.arc(ip.x, ip.y, Math.max(2.2, zoom * 1.6), 0, Math.PI * 2);
        ctx.fillStyle = '#ff6b1a';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#0c0c0c';
        ctx.stroke();
      }

      drawPolygon(SRI_LANKA_COAST);
      ctx.fillStyle = landFill;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#333330';
      ctx.stroke();

      // Island territory caption at moderate zoom
      const pbPt = geoToPixel(11.3, 92.8, w, h);
      const lkPt = geoToPixel(10.5, 72.1, w, h);
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(12, 12, 12, 0.58)';
      ctx.fillText('Andaman & Nicobar', pbPt.x - 42, pbPt.y - 18);
      ctx.fillText('Lakshadweep', lkPt.x - 68, lkPt.y + 14);

      // Sea labels
      ctx.save();
      ctx.font = 'italic 600 12px Georgia, serif';
      ctx.fillStyle = 'rgba(12, 12, 12, 0.34)';
      ctx.textAlign = 'center';
      const arabian = geoToPixel(15.5, 67.5, w, h);
      const bengal = geoToPixel(15.0, 88.2, w, h);
      const ocean = geoToPixel(7.2, 72.5, w, h);
      ctx.fillText('ARABIAN SEA  (Sindhu Sagara)', arabian.x, arabian.y);
      ctx.fillText('BAY OF BENGAL  (Mahodadhi)', bengal.x, bengal.y);
      ctx.fillText('INDIAN OCEAN', ocean.x, ocean.y);
      ctx.restore();

      // Terrain & Rivers
      if (showTerrainRivers) {
        for (const m of INDIA_MOUNTAINS) {
          ctx.save();
          ctx.strokeStyle = 'rgba(12, 12, 12, 0.14)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          m.points.forEach((pt, idx) => {
            const p = geoToPixel(pt.lat, pt.lon, w, h);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = 'rgba(12, 12, 12, 0.34)';
          m.points.forEach((pt) => {
            const p = geoToPixel(pt.lat, pt.lon, w, h);
            ctx.beginPath();
            ctx.moveTo(p.x - 4.5, p.y + 3.5);
            ctx.lineTo(p.x, p.y - 4.5);
            ctx.lineTo(p.x + 4.5, p.y + 3.5);
            ctx.stroke();
          });
          ctx.restore();
        }

        for (const r of INDIA_RIVERS) {
          ctx.save();
          ctx.strokeStyle = 'rgba(37, 99, 148, 0.5)';
          ctx.lineWidth = 1.75;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          r.points.forEach((pt, idx) => {
            const p = geoToPixel(pt.lat, pt.lon, w, h);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();

          if (zoom >= 1.25 && r.points.length >= 2) {
            const mid = r.points[Math.floor(r.points.length / 2)];
            const mp = geoToPixel(mid.lat, mid.lon, w, h);
            ctx.font = 'italic 500 10px Georgia, serif';
            ctx.fillStyle = 'rgba(26, 75, 118, 0.78)';
            ctx.fillText(
              r.ancientName === r.name ? r.name : `${r.name} (${r.ancientName})`,
              mp.x + 4,
              mp.y - 3
            );
          }
          ctx.restore();
        }
      }

      // Modern India Reference Border + Internal Survey Regional Lines
      if (showModernBorder) {
        ctx.save();
        // Faint internal state/geographical reference dividers
        ctx.strokeStyle =
          mode === 'modern' ? 'rgba(12, 12, 12, 0.22)' : 'rgba(12, 12, 12, 0.14)';
        ctx.lineWidth = 0.9;
        ctx.setLineDash([2, 3]);
        for (const arc of INDIA_INTERNAL_SURVEY_LINES) {
          if (arc.length < 2) continue;
          ctx.beginPath();
          arc.forEach((pt, idx) => {
            const p = geoToPixel(pt.lat, pt.lon, w, h);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }

        // Sharp outer International Border of Republic of India
        drawPolygon(INDIA_MODERN_BORDER);
        ctx.setLineDash(mode === 'modern' ? [] : [6, 3]);
        ctx.lineWidth = mode === 'modern' ? 2.1 : 1.65;
        ctx.strokeStyle = mode === 'modern' ? '#0c0c0c' : 'rgba(12, 12, 12, 0.58)';
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };

    const drawStackedKingdomOverlays = () => {
      // Draw bottom-to-top so top item in Compare Stack renders cleanly above
      const ordered = [...stackedLayers].reverse();
      for (const layer of ordered) {
        if (!layer.visible) continue;
        const map = INDIAN_KINGDOM_MAPS.find((m) => m.id === layer.mapId);
        if (!map) continue;
        const alpha = Math.max(0, Math.min(1, layer.opacity * masterOpacity));
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = alpha;
        for (const reg of map.regions) {
          for (const poly of reg.polygons) {
            drawPolygon(poly);
            ctx.fillStyle = reg.color;
            ctx.fill();
            ctx.lineWidth = map.id === selectedMapId ? 2.4 : 1.7;
            ctx.strokeStyle = map.id === selectedMapId ? '#ff6b1a' : reg.strokeColor;
            ctx.stroke();
          }

          const lbl = geoToPixel(reg.labelLat, reg.labelLon, w, h);
          ctx.font = 'italic 700 13.5px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.fillText(reg.name, lbl.x + 1, lbl.y + 1);
          ctx.fillStyle = '#0c0c0c';
          ctx.fillText(reg.name, lbl.x, lbl.y);
        }
        ctx.restore();

        // Historical Trade Routes
        if (showTradeRoutes && map.routes) {
          for (const route of map.routes) {
            ctx.save();
            ctx.globalAlpha = Math.min(1, alpha + 0.12);
            ctx.setLineDash(route.kind === 'maritime' ? [5, 5] : [8, 4]);
            ctx.lineWidth = 2;
            ctx.strokeStyle = route.kind === 'maritime' ? '#15803d' : '#ff6b1a';
            ctx.beginPath();
            route.points.forEach((pt, idx) => {
              const p = geoToPixel(pt.lat, pt.lon, w, h);
              if (idx === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            });
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };

    ctx.save();
    ctx.scale(dpr, dpr);

    if (splitCompare) {
      // Left Half: Clean Modern Subcontinent & Rivers Reference
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, wipeX, h);
      ctx.clip();
      drawBaseLayer('modern');
      ctx.restore();

      // Right Half: Historical Kingdoms & Routes Overlay
      ctx.save();
      ctx.beginPath();
      ctx.rect(wipeX, 0, w - wipeX, h);
      ctx.clip();
      drawBaseLayer('historical');
      drawStackedKingdomOverlays();
      ctx.restore();
    } else {
      drawBaseLayer('historical');
      drawStackedKingdomOverlays();
    }

    // Draw Capitals, Ports, Forts & Learning Centers from visible stacked layers (or selectedMap)
    const activeVisibleMaps = stackedLayers
      .filter((l) => l.visible)
      .map((l) => INDIAN_KINGDOM_MAPS.find((m) => m.id === l.mapId))
      .filter((m): m is IndianKingdomMap => Boolean(m));
    const siteSourceMaps = activeVisibleMaps.length > 0 ? activeVisibleMaps : [selectedMap];
    const seenSiteIds = new Set<string>();

    for (const map of siteSourceMaps) {
      for (const site of map.sites) {
        if (seenSiteIds.has(site.id)) continue;
        seenSiteIds.add(site.id);
        const p = geoToPixel(site.lat, site.lon, w, h);
        const isSelected = selectedSite?.id === site.id;
        const isPrimaryMap = map.id === selectedMap.id;
        const radius = isSelected ? 8.5 : site.kind === 'capital' ? 6 : 4.5;

        ctx.save();
        ctx.globalAlpha = isPrimaryMap || isSelected ? 1 : 0.72;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius + 3, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? 'rgba(255, 107, 26, 0.28)' : 'rgba(249, 249, 247, 0.85)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle =
          isSelected || site.kind === 'capital'
            ? '#ff6b1a'
            : site.kind === 'port'
            ? '#15803d'
            : site.kind === 'learning'
            ? '#0c0c0c'
            : '#52524e';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Crisp Slate label badge
        ctx.font =
          site.kind === 'capital'
            ? '700 11.5px "Plus Jakarta Sans", sans-serif'
            : '600 10.5px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(site.name).width;
        const lx = p.x + radius + 6;
        const ly = p.y - 9;
        ctx.fillStyle = isSelected ? '#0c0c0c' : 'rgba(249, 249, 247, 0.94)';
        ctx.strokeStyle = isSelected ? '#ff6b1a' : 'rgba(12, 12, 12, 0.18)';
        ctx.lineWidth = 1;
        traceRoundedRect(ctx, lx - 4, ly, tw + 8, 18, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSelected ? '#f9f9f7' : '#0c0c0c';
        ctx.fillText(site.name, lx, ly + 12.5);
        ctx.restore();
      }
    }

    // Textbook Exam Location Pins (diamond callouts extracted from user's Social/History/Geo textbooks)
    if (showExamPins && filteredExamHits.length > 0) {
      for (const hit of filteredExamHits) {
        if (!hit.pinned) continue;
        const p = geoToPixel(hit.place.lat, hit.place.lon, w, h);
        const meta = EXAM_CATEGORY_META[hit.place.category];
        const isSelected = selectedExamHit?.place.id === hit.place.id;
        const sz = isSelected ? 10 : 7.5;

        ctx.save();
        // Halo pulse for active or textbook-matched exam pin
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz + 5, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? 'rgba(255, 107, 26, 0.34)' : 'rgba(255, 255, 255, 0.85)';
        ctx.fill();

        // Crisp Diamond Pin Marker
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - sz);
        ctx.lineTo(p.x + sz, p.y);
        ctx.lineTo(p.x, p.y + sz);
        ctx.lineTo(p.x - sz, p.y);
        ctx.closePath();
        ctx.fillStyle = isSelected ? '#0c0c0c' : meta.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = isSelected ? '#ff6b1a' : '#ffffff';
        ctx.stroke();

        // Page + Exam Place Label Pill
        const pageTag = hit.pagesFound.length > 0 ? ` · p.${hit.pagesFound[0]}` : '';
        const text = `${hit.place.name}${pageTag}`;
        ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(text).width;
        const lx = p.x - tw / 2;
        const ly = p.y - sz - 24;
        ctx.fillStyle = isSelected ? '#0c0c0c' : 'rgba(255, 248, 240, 0.96)';
        ctx.strokeStyle = isSelected ? '#ff6b1a' : meta.color;
        ctx.lineWidth = 1.25;
        traceRoundedRect(ctx, lx - 5, ly, tw + 10, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isSelected ? '#ff6b1a' : '#0c0c0c';
        ctx.fillText(text, lx, ly + 12.5);
        ctx.restore();
      }
    }

    // Geo-anchored Stylus Annotations
    const allStrokes = [
      ...(strokesByMap[selectedMap.id] || []),
      ...(activeStrokeRef.current ? [activeStrokeRef.current.stroke] : []),
    ];
    for (const s of allStrokes) {
      if (s.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      s.points.forEach((pt, idx) => {
        const p = geoToPixel(pt.lat, pt.lon, w, h);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Split Compare Vertical Wipe Curtain Divider (drawn directly over map just like OldMapsOnline)
    if (splitCompare) {
      ctx.save();
      ctx.strokeStyle = '#0c0c0c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wipeX, 0);
      ctx.lineTo(wipeX, h);
      ctx.stroke();

      // Side pills
      ctx.font = '700 10px "JetBrains Mono", monospace';
      traceRoundedRect(ctx, Math.max(12, wipeX - 118), 72, 108, 24, 12);
      ctx.fillStyle = 'rgba(12, 12, 12, 0.86)';
      ctx.fill();
      ctx.fillStyle = '#f9f9f7';
      ctx.fillText('MODERN INDIA', Math.max(20, wipeX - 106), 88);

      traceRoundedRect(ctx, Math.min(w - 134, wipeX + 10), 72, 124, 24, 12);
      ctx.fillStyle = '#ff6b1a';
      ctx.fill();
      ctx.fillStyle = '#0c0c0c';
      ctx.fillText('HISTORICAL MAP', Math.min(w - 122, wipeX + 20), 88);

      // Drag handle grip
      const gripY = Math.round(h * 0.48);
      ctx.beginPath();
      ctx.arc(wipeX, gripY, 20, 0, Math.PI * 2);
      ctx.fillStyle = '#0c0c0c';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ff6b1a';
      ctx.stroke();
      ctx.fillStyle = '#f9f9f7';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('↔', wipeX, gripY + 4.5);
      ctx.restore();
    }

    // Minimalist Slate Compass Rose (bottom right above timeline)
    ctx.save();
    ctx.translate(w - 38, h - 132);
    ctx.fillStyle = 'rgba(249, 249, 247, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 12, 12, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#ff6b1a';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0c0c0c';
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -22);
    ctx.restore();

    // Dynamic Haversine Kilometer Scale Bar + Live Lat/Lon Readout (bottom-right above timeline)
    ctx.save();
    const midGeo = pixelToGeo(w / 2, h / 2, w, h);
    const ptLeft = pixelToGeo(w / 2 - 50, h / 2, w, h);
    const ptRight = pixelToGeo(w / 2 + 50, h / 2, w, h);
    const kmPer100Px = Math.max(1, haversineKm(ptLeft.lat, ptLeft.lon, ptRight.lat, ptRight.lon));
    const scaleCandidates = [20, 50, 100, 200, 300, 500, 750, 1000];
    let targetKm = 500;
    for (const cKm of scaleCandidates) {
      const pxLen = (cKm / kmPer100Px) * 100;
      if (pxLen >= 68 && pxLen <= 145) {
        targetKm = cKm;
        break;
      }
    }
    const barPx = Math.max(55, Math.min(155, (targetKm / kmPer100Px) * 100));
    const barX = w - barPx - 78;
    const barY = h - 132;
    traceRoundedRect(ctx, barX - 8, barY - 16, barPx + 16, 32, 8);
    ctx.fillStyle = 'rgba(249, 249, 247, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 12, 12, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = '#0c0c0c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(barX, barY + 4);
    ctx.lineTo(barX, barY + 9);
    ctx.lineTo(barX + barPx, barY + 9);
    ctx.lineTo(barX + barPx, barY + 4);
    ctx.stroke();

    ctx.fillStyle = '#0c0c0c';
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`0`, barX, barY);
    ctx.textAlign = 'right';
    ctx.fillText(`${targetKm} km`, barX + barPx, barY);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(12, 12, 12, 0.56)';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.fillText(`${midGeo.lat.toFixed(1)}°N · ${midGeo.lon.toFixed(1)}°E`, barX + barPx / 2, barY + 13);
    ctx.restore();

    ctx.restore();
  }, [
    canvasSize,
    filteredExamHits,
    geoToPixel,
    masterOpacity,
    pixelToGeo,
    selectedExamHit,
    selectedMap,
    selectedMapId,
    selectedSite,
    showExamPins,
    showModernBorder,
    showTerrainRivers,
    showTradeRoutes,
    splitCompare,
    splitRatio,
    stackedLayers,
    strokesByMap,
    zoom,
  ]);

  useEffect(() => {
    renderMap();
  }, [renderMap]);

  // Pointer & Stylus / Wipe Curtain event handling
  const handlePointerHover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Split wipe handle hit test
    if (splitCompare) {
      const wipeX = rect.width * splitRatio;
      if (Math.abs(px - wipeX) <= 28) {
        wipeDragRef.current = { pointerId: e.pointerId };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (mapMode === 'annotate') {
      if (isContactOversized(e.nativeEvent, palmThreshold)) {
        if (activeStrokeRef.current && activeStrokeRef.current.pointerId === e.pointerId) {
          releaseLockedPointer(stylusGuardRef.current, e.pointerId);
          activeStrokeRef.current = null;
          renderMap();
        }
        return;
      }

      if (
        hasLockedDrawingPointer(stylusGuardRef.current) &&
        !isPointerLockedForDrawing(stylusGuardRef.current, e.pointerId)
      ) {
        return;
      }

      const action = resolveCanvasPointerAction(
        e.nativeEvent,
        fingerDraw,
        stylusGuardRef.current,
        Date.now(),
        palmThreshold
      );
      if (action === 'ignore') return;
      if (action === 'pan') {
        panRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origCenter: { ...center },
          moved: false,
        };
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      if (!lockPointerForDrawing(stylusGuardRef.current, e.nativeEvent)) {
        return;
      }

      const isPen = isHardwareStylusEvent(e.nativeEvent);
      const gp = pixelToGeo(px, py, rect.width, rect.height);
      const stroke: GeoStroke = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        color: penColor,
        width: isPen ? 3 : 3.5,
        points: [gp],
      };
      activeStrokeRef.current = { pointerId: e.pointerId, stroke };
      canvas.setPointerCapture(e.pointerId);
      renderMap();
      return;
    }

    if (isPenHoldPalmWindowActive(stylusGuardRef.current) && !isHardwareStylusEvent(e.nativeEvent)) {
      return;
    }

    panRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origCenter: { ...center },
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    noteStylusHoverEvent(e.nativeEvent, stylusGuardRef.current);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (wipeDragRef.current && wipeDragRef.current.pointerId === e.pointerId) {
      const nextRatio = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
      setSplitRatio(nextRatio);
      return;
    }

    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      if (activeStrokeRef.current && activeStrokeRef.current.pointerId === e.pointerId) {
        releaseLockedPointer(stylusGuardRef.current, e.pointerId);
        activeStrokeRef.current = null;
        renderMap();
      }
      if (panRef.current && panRef.current.pointerId === e.pointerId) {
        panRef.current = null;
      }
      return;
    }

    if (
      activeStrokeRef.current &&
      activeStrokeRef.current.pointerId === e.pointerId &&
      isPointerLockedForDrawing(stylusGuardRef.current, e.pointerId)
    ) {
      touchDrawActivity(stylusGuardRef.current);
      if (isHardwareStylusEvent(e.nativeEvent)) {
        markHardwareStylusActivity(stylusGuardRef.current);
      }
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const gp = pixelToGeo(px, py, rect.width, rect.height);
      activeStrokeRef.current.stroke.points.push(gp);
      renderMap();
      return;
    }

    const pxMove = e.clientX - rect.left;
    const pyMove = e.clientY - rect.top;
    if (rect.width > 0 && rect.height > 0) {
      const nowMs = performance.now();
      if (nowMs - lastCursorUpdateRef.current >= 140) {
        lastCursorUpdateRef.current = nowMs;
        setCursorGeo(pixelToGeo(pxMove, pyMove, rect.width, rect.height));
      }
    }

    if (panRef.current && panRef.current.pointerId === e.pointerId) {
      const dx = e.clientX - panRef.current.startX;
      const dy = e.clientY - panRef.current.startY;
      if (Math.hypot(dx, dy) > 5) panRef.current.moved = true;

      const { baseW, baseH } = getProjectionBox(rect.width, rect.height);
      const nextNx = Math.max(
        0.05,
        Math.min(0.95, panRef.current.origCenter.nx - dx / (baseW * zoom))
      );
      const nextNy = Math.max(
        0.05,
        Math.min(0.95, panRef.current.origCenter.ny - dy / (baseH * zoom))
      );
      setCenter({ nx: nextNx, ny: nextNy });
    }
  };

  const cancelMapStroke = (pointerId?: number) => {
    if (pointerId !== undefined && panRef.current && panRef.current.pointerId === pointerId) {
      panRef.current = null;
    }
    if (pointerId !== undefined && wipeDragRef.current && wipeDragRef.current.pointerId === pointerId) {
      wipeDragRef.current = null;
    }
    const matchesPointer =
      pointerId === undefined ||
      (activeStrokeRef.current && activeStrokeRef.current.pointerId === pointerId) ||
      isPointerLockedForDrawing(stylusGuardRef.current, pointerId);
    if (!matchesPointer) return;

    releaseLockedPointer(stylusGuardRef.current, pointerId);
    activeStrokeRef.current = null;
    renderMap();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelMapStroke(e.pointerId);
      return;
    }

    if (wipeDragRef.current && wipeDragRef.current.pointerId === e.pointerId) {
      wipeDragRef.current = null;
      return;
    }

    if (activeStrokeRef.current && activeStrokeRef.current.pointerId === e.pointerId) {
      if (stylusGuardRef.current.activePointerKind === 'pen' || isHardwareStylusEvent(e.nativeEvent)) {
        markHardwareStylusActivity(stylusGuardRef.current);
      }
      releaseLockedPointer(stylusGuardRef.current, e.pointerId);
      const finished = activeStrokeRef.current.stroke;
      activeStrokeRef.current = null;
      if (finished.points.length >= 2) {
        setStrokesByMap((prev) => ({
          ...prev,
          [selectedMap.id]: [...(prev[selectedMap.id] || []), finished],
        }));
      } else {
        renderMap();
      }
      return;
    }

    if (panRef.current && panRef.current.pointerId === e.pointerId) {
      const wasTap = !panRef.current.moved;
      panRef.current = null;
      if (wasTap && canvas) {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;

        // First check Exam Pin hit target if visible
        if (showExamPins && filteredExamHits.length > 0) {
          let nearestExam: ExamLocationHit | null = null;
          let bestExamDist = 28;
          for (const hit of filteredExamHits) {
            if (!hit.pinned) continue;
            const ep = geoToPixel(hit.place.lat, hit.place.lon, rect.width, rect.height);
            const d = Math.hypot(ep.x - px, ep.y - py);
            if (d < bestExamDist) {
              bestExamDist = d;
              nearestExam = hit;
            }
          }
          if (nearestExam) {
            setSelectedSite(null);
            setSelectedExamHit(nearestExam);
            setSideTab('exam');
            setSidebarOpen(true);
            return;
          }
        }

        let nearest: HistoricalSite | null = null;
        let bestDist = 30;
        for (const site of selectedMap.sites) {
          const sp = geoToPixel(site.lat, site.lon, rect.width, rect.height);
          const d = Math.hypot(sp.x - px, sp.y - py);
          if (d < bestDist) {
            bestDist = d;
            nearest = site;
          }
        }
        if (nearest) {
          setSelectedExamHit(null);
          setSelectedSite(nearest);
          setSideTab('dossier');
          setSidebarOpen(true);
        }
      }
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    cancelMapStroke(e.pointerId);
  };

  const handleLostPointerCapture = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isContactOversized(e.nativeEvent, palmThreshold)) {
      cancelMapStroke(e.pointerId);
      return;
    }
    handlePointerUp(e);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (
      hasLockedDrawingPointer(stylusGuardRef.current) ||
      activeStrokeRef.current ||
      isPenHoldPalmWindowActive(stylusGuardRef.current)
    ) {
      return;
    }
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i] as React.Touch & { radiusX?: number; radiusY?: number };
      if ((t.radiusX || 0) * 2 > palmThreshold || (t.radiusY || 0) * 2 > palmThreshold) {
        return;
      }
    }
    if (e.touches.length < 2) {
      pinchRef.current = null;
      return;
    }
    if (e.touches.length === 2) {
      panRef.current = null;
      wipeDragRef.current = null;
      const dist = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY
      );
      pinchRef.current = { dist, zoom };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dist = Math.hypot(
        e.touches[1].clientX - e.touches[0].clientX,
        e.touches[1].clientY - e.touches[0].clientY
      );
      const ratio = dist / Math.max(12, pinchRef.current.dist);
      setZoom(Math.min(4.2, Math.max(0.85, +(pinchRef.current.zoom * ratio).toFixed(2))));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length < 2) pinchRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.min(4.2, Math.max(0.85, +(z * delta).toFixed(2))));
  };

  const handleUndoAnnotation = () => {
    setStrokesByMap((prev) => {
      const list = prev[selectedMap.id] || [];
      if (list.length === 0) return prev;
      return { ...prev, [selectedMap.id]: list.slice(0, -1) };
    });
  };

  const handleClearAnnotations = () => {
    setStrokesByMap((prev) => ({ ...prev, [selectedMap.id]: [] }));
    onToast('Cleared map annotations');
  };

  const handleExportPlate = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedMap.id}-india-old-map.png`;
    a.click();
    onToast(`Saved ${selectedMap.shortTitle} plate PNG`);
  };

  const activeAtTimeline = useMemo(
    () =>
      INDIAN_KINGDOM_MAPS.filter(
        (m) => timelineYear >= m.startYear && timelineYear <= m.endYear
      ),
    [timelineYear]
  );

  const yearCursorPct = ((timelineYear - TIMELINE_MIN) / TIMELINE_SPAN) * 100;

  return (
    <div
      ref={containerRef}
      className="relative h-full min-h-[600px] w-full overflow-hidden bg-[var(--bg)]"
    >
      {/* Full-Bleed Interactive Map Stage (exact OldMapsOnline map-first architecture) */}
      <canvas
        ref={canvasRef}
        onPointerEnter={handlePointerHover}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onContextMenu={(e) => e.preventDefault()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onWheel={handleWheel}
        className="stylus-canvas block h-full w-full"
        style={{
          touchAction: 'none',
          cursor: mapMode === 'annotate' ? 'crosshair' : 'grab',
        }}
      />

      {/* TOP FLOATING SEARCH & PLACE BAR (OldMapsOnline top bar re-themed in Slate) */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-start justify-between gap-2.5">
        <div className="pointer-events-auto flex w-full max-w-[540px] flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)]/95 p-1.5 shadow-lg backdrop-blur-md">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              title={sidebarOpen ? 'Hide Explorer Panel' : 'Show Explorer Panel'}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap shrink-0 transition ${
                sidebarOpen ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              {sidebarOpen ? (
                <ChevronLeft className="h-4 w-4 text-[var(--or)]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[var(--or)]" />
              )}
              <span className="hidden sm:inline">{sidebarOpen ? 'Hide' : 'Maps'}</span>
            </button>

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--mute)]" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search Indian place, kingdom, or ruler..."
                className="slate-input min-h-[44px] w-full pr-8 pl-9 text-sm font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--mute)] hover:bg-[var(--card2)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFilterByViewport((v) => !v)}
              title="Filter map list by current zoomed area of India"
              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                filterByViewport ? 'slate-btn-or' : 'slate-btn'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {filterByViewport ? 'In View Only' : 'All India'}
              </span>
            </button>
          </div>

          {/* Search Auto-Jump Dropdown (Cities / Kingdoms) */}
          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="max-h-72 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--card)]/98 p-2 shadow-xl backdrop-blur-md">
              {matchingPlaces.length > 0 && (
                <div className="mb-2">
                  <div className="px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--or)]">
                    Indian Capitals, Ports &amp; Sites
                  </div>
                  {matchingPlaces.map(({ site, map }) => (
                    <button
                      key={`${map.id}-${site.id}`}
                      type="button"
                      onClick={() => focusOnSite(site, map)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left hover:bg-[var(--card2)]"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--ink)]">
                          {site.name}
                          {site.historicalName ? ` (${site.historicalName})` : ''}
                        </div>
                        <div className="truncate text-xs text-[var(--mute)]">
                          {map.shortTitle} · {site.note}
                        </div>
                      </div>
                      <MapPin className="h-4 w-4 shrink-0 text-[var(--or)]" />
                    </button>
                  ))}
                </div>
              )}

              <div>
                <div className="px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--mute)]">
                  Matching Kingdom Maps ({discoverMaps.length})
                </div>
                {discoverMaps.slice(0, 5).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      selectAndInspectMap(m, false);
                      setSearchOpen(false);
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left hover:bg-[var(--card2)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--ink)]">
                        {m.title}
                      </div>
                      <div className="truncate text-xs text-[var(--mute)]">{m.periodLabel}</div>
                    </div>
                    <span className="font-mono text-[10px] font-bold text-[var(--or)]">
                      {m.archivalPlateId}
                    </span>
                  </button>
                ))}
                {matchingPlaces.length === 0 && discoverMaps.length === 0 && (
                  <div className="p-3 text-center text-xs text-[var(--mute)]">
                    No Indian place or dynasty matches &ldquo;{searchQuery}&rdquo;.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* TOP-RIGHT COMPACT MAP & STYLUS CONTROLS */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--card)]/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setSplitCompare((v) => !v)}
            title="Split Screen Swipe Compare (Modern India vs Historical)"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              splitCompare ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Columns2 className="h-4 w-4" />
            <span className="hidden sm:inline">Split Compare</span>
          </button>

          <button
            type="button"
            onClick={() => setMapMode((m) => (m === 'annotate' ? 'explore' : 'annotate'))}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              mapMode === 'annotate' ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <PenTool className="h-4 w-4" />
            <span className="hidden sm:inline">
              {mapMode === 'annotate' ? 'Drawing' : 'Stylus Markup'}
            </span>
          </button>

          {mapMode === 'annotate' && (
            <div className="flex items-center gap-1 px-1">
              {ANNOTATION_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Markup color ${c}`}
                  onClick={() => setPenColor(c)}
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    penColor === c ? 'scale-110 border-[var(--ink)]' : 'border-white'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <button
                type="button"
                onClick={handleUndoAnnotation}
                aria-label="Undo annotation"
                className="slate-btn flex h-10 w-10 items-center justify-center rounded-xl"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleClearAnnotations}
                aria-label="Clear annotations"
                className="slate-btn flex h-10 w-10 items-center justify-center rounded-xl"
              >
                <Eraser className="h-4 w-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleFingerDraw}
            title="Toggle Stylus Palm Rejection vs Finger Drawing"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
              fingerDraw ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Hand className="h-4 w-4" />
            <span className="hidden md:inline">{fingerDraw ? 'Finger' : 'Stylus'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPlate}
            title="Save PNG plate"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-2.5 text-xs font-semibold"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* FLOATING LEFT EXPLORER SIDEBAR (OldMapsOnline Discover / Compare Stack / Dossier) */}
      {sidebarOpen && (
        <aside className="absolute top-[74px] bottom-[122px] left-3 z-20 flex w-[calc(100%-24px)] max-w-[365px] flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--card)]/96 shadow-xl backdrop-blur-md">
          {/* Active Kingdom Banner Strip */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--inv)] px-3.5 py-2.5 text-[var(--invt)]">
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--or)]">
                India Historical Atlas · {selectedMap.periodLabel}
              </div>
              <div className="font-serif-display truncate text-sm font-bold">
                {selectedMap.title}
              </div>
            </div>
            <Compass className="h-4 w-4 shrink-0 text-[var(--or)]" />
          </div>

          {/* 4 Sidebar Explorer Tabs: Maps, Exam Pins (Social Textbook Scanner), Compare, Details */}
          <div className="grid grid-cols-4 gap-1 border-b border-[var(--line)] p-1.5">
            <button
              type="button"
              onClick={() => setSideTab('discover')}
              className={`min-h-[40px] rounded-xl px-1.5 text-[11px] font-bold transition ${
                sideTab === 'discover' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              Maps ({discoverMaps.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('exam')}
              className={`min-h-[40px] rounded-xl px-1.5 text-[11px] font-bold transition ${
                sideTab === 'exam' ? 'slate-btn-or' : 'slate-btn'
              }`}
            >
              Exam ({examHits.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('compare')}
              className={`min-h-[40px] rounded-xl px-1.5 text-[11px] font-bold transition ${
                sideTab === 'compare' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              Stack ({stackedLayers.length})
            </button>
            <button
              type="button"
              onClick={() => setSideTab('dossier')}
              className={`min-h-[40px] rounded-xl px-1.5 text-[11px] font-bold transition ${
                sideTab === 'dossier' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              Info
            </button>
          </div>

          {sideTab === 'discover' && (
            <>
              {/* Era Chips & Sort Bar */}
              <div className="space-y-2 border-b border-[var(--line)] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--mute)]">
                    {filterByViewport
                      ? `${discoverMaps.length} visible in map area`
                      : `${discoverMaps.length} of ${INDIAN_KINGDOM_MAPS.length} India maps`}
                  </span>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                    aria-label="Sort historical maps"
                    className="slate-input min-h-[34px] px-2 text-xs font-semibold"
                  >
                    <option value="chronological">Chronological</option>
                    <option value="active-first">Active Year First</option>
                    <option value="latest">Latest First</option>
                    <option value="sites">Most Cities</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {HISTORICAL_ERAS.map((era) => {
                    const active = eraFilter === era.id;
                    return (
                      <button
                        key={era.id}
                        type="button"
                        onClick={() => {
                          setEraFilter(era.id);
                          if (era.id !== 'all') handleTimelineScrub(era.jumpYear);
                        }}
                        className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          active ? 'slate-btn-or' : 'slate-btn'
                        }`}
                      >
                        {era.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Discover Map Cards with Mini Footprint Thumbnails */}
              <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
                {discoverMaps.map((map) => {
                  const isActive = map.id === selectedMap.id;
                  const inStack = stackedLayers.some((l) => l.mapId === map.id);
                  const activeNow =
                    timelineYear >= map.startYear && timelineYear <= map.endYear;

                  return (
                    <div
                      key={map.id}
                      className={`rounded-2xl border p-2.5 transition ${
                        isActive
                          ? 'border-[var(--or)] bg-[var(--or-soft)]'
                          : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--ink)]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => selectAndInspectMap(map, false)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        >
                          <MiniIndiaFootprint map={map} active={isActive} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-[var(--or)]">
                                {map.periodLabel}
                              </span>
                              {activeNow && (
                                <span className="rounded bg-[var(--inv)] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--invt)]">
                                  IN ERA
                                </span>
                              )}
                            </div>
                            <div className="font-serif-display mt-0.5 truncate text-sm font-bold text-[var(--ink)]">
                              {map.title}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[var(--mute)]">
                              {map.capitalSummary}
                            </div>
                          </div>
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-[var(--line)] pt-2">
                        <span className="truncate font-mono text-[10px] text-[var(--mute)]">
                          {map.archivalPlateId} · {map.sites.length} places
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => selectAndInspectMap(map, true)}
                            className="slate-btn min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold"
                          >
                            Info
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStackLayer(map)}
                            className={`flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold ${
                              inStack ? 'slate-btn-inv' : 'slate-btn-or'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            {inStack ? 'Stacked' : 'Compare'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {discoverMaps.length === 0 && (
                  <div className="space-y-2 py-10 text-center text-xs text-[var(--mute)]">
                    <p>No Indian kingdom maps intersect this zoomed region.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilterByViewport(false);
                        setEraFilter('all');
                        setSearchQuery('');
                        resetFitIndia();
                      }}
                      className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                    >
                      Show All India Maps
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {sideTab === 'exam' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="space-y-2 border-b border-[var(--line)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink)]">
                    <BookOpenCheck className="h-4 w-4 text-[var(--or)]" />
                    <span>Social Textbook Exam Pinpointer</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExamPins((v) => !v)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                      showExamPins ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {showExamPins ? 'Pins On' : 'Pins Off'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedBookId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedBookId(nextId);
                      runTextbookScan(nextId, true);
                    }}
                    aria-label="Choose Social Studies textbook to scan"
                    className="slate-input min-h-[38px] flex-1 px-2.5 text-xs font-medium"
                  >
                    <option value="all">
                      Auto-Scan Imported Textbooks ({textbooks.length})
                    </option>
                    {textbooks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {isSocialStudiesBook(b) ? '★ ' : ''}
                        {b.title} ({b.totalPages}p)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => runTextbookScan(selectedBookId, true)}
                    disabled={scanningBooks}
                    aria-label="Rescan textbooks"
                    className="slate-btn flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${scanningBooks ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setExamCatFilter('all')}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      examCatFilter === 'all' ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    All ({examHits.length})
                  </button>
                  {(Object.keys(EXAM_CATEGORY_META) as ExamCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setExamCatFilter(cat)}
                      className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                        examCatFilter === cat ? 'slate-btn-or' : 'slate-btn'
                      }`}
                    >
                      {EXAM_CATEGORY_META[cat].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
                {filteredExamHits.length === 0 ? (
                  <div className="space-y-3 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card2)] p-3.5 text-xs">
                    <p className="font-semibold text-[var(--ink)]">
                      No Social History or Geography textbook locations detected yet.
                    </p>
                    <p className="leading-relaxed text-[var(--mute)]">
                      Import any History, Geography, or Social Science PDF in <b>Textbooks</b> (or via USB / Bluetooth) and tap Refresh to auto-pin every chapter city with page numbers — or practice Board Exam map packs right now:
                    </p>
                    <div className="space-y-1.5">
                      {EXAM_PRESET_PACKS.map((pk) => (
                        <button
                          key={pk.id}
                          type="button"
                          onClick={() => {
                            const presetHits = buildPresetExamHits(pk.id);
                            setActiveExamPreset(pk.id);
                            setExamCatFilter('all');
                            setExamHits(presetHits);
                            setShowExamPins(true);
                            resetFitIndia();
                            onToast(`Loaded ${presetHits.length} exam pins: ${pk.label}`);
                          }}
                          className="slate-btn-inv flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-left text-xs font-semibold"
                        >
                          <span>{pk.label}</span>
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--or)]" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {activeExamPreset && (
                      <div className="flex items-center justify-between rounded-xl border border-[var(--or)]/40 bg-[var(--or-soft)] px-2.5 py-1.5 text-[11px]">
                        <span className="font-semibold text-[var(--ink)]">
                          Exam Practice Pack Active
                        </span>
                        <button
                          type="button"
                          onClick={() => runTextbookScan(selectedBookId, true)}
                          className="font-bold text-[var(--or)] underline"
                        >
                          Scan Books
                        </button>
                      </div>
                    )}
                    {filteredExamHits.map((hit) => {
                      const meta = EXAM_CATEGORY_META[hit.place.category];
                      const active = selectedExamHit?.place.id === hit.place.id;
                      return (
                        <div
                          key={hit.place.id}
                          className={`rounded-2xl border p-2.5 transition ${
                            active
                              ? 'border-[var(--or)] bg-[var(--or-soft)]'
                              : 'border-[var(--line)] bg-[var(--card2)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => focusOnExamHit(hit)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className="inline-block h-2.5 w-2.5 rounded-sm"
                                  style={{ backgroundColor: meta.color }}
                                />
                                <span className="font-mono text-[10px] font-bold uppercase text-[var(--or)]">
                                  {meta.badge}
                                </span>
                                <span className="font-mono text-[10px] text-[var(--mute)]">
                                  · {hit.place.stateOrRegion}
                                </span>
                              </div>
                              <div className="font-serif-display mt-0.5 text-sm font-bold text-[var(--ink)]">
                                {hit.place.name}
                              </div>
                              <p className="mt-0.5 text-[11px] leading-snug text-[var(--mute)]">
                                {hit.place.examNote}
                              </p>
                              {hit.pagesFound.length > 0 && (
                                <div className="mt-1.5 rounded-lg bg-[var(--bg2)] px-2 py-1 text-[10.5px] text-[var(--ink)]">
                                  <span className="font-bold">{hit.bookTitle}</span> · Pages:{' '}
                                  <span className="font-mono font-bold text-[var(--or)]">
                                    {hit.pagesFound.slice(0, 8).join(', ')}
                                    {hit.pagesFound.length > 8 ? '…' : ''}
                                  </span>
                                  {hit.excerpts[0] && (
                                    <div className="mt-0.5 italic text-[var(--mute)]">
                                      &ldquo;{hit.excerpts[0].snippet}&rdquo;
                                    </div>
                                  )}
                                </div>
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label={hit.pinned ? 'Hide exam pin' : 'Show exam pin'}
                              onClick={() =>
                                setExamHits((prev) =>
                                  prev.map((item) =>
                                    item.place.id === hit.place.id
                                      ? { ...item, pinned: !item.pinned }
                                      : item
                                  )
                                )
                              }
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                hit.pinned ? 'slate-btn-inv' : 'slate-btn'
                              }`}
                            >
                              {hit.pinned ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </div>
          )}

          {sideTab === 'compare' && (
            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--card2)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2 font-semibold text-[var(--ink)]">
                  <span>Overlay &amp; Split Wipe Mode</span>
                  <button
                    type="button"
                    onClick={() => setSplitCompare((v) => !v)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                      splitCompare ? 'slate-btn-or' : 'slate-btn-inv'
                    }`}
                  >
                    {splitCompare ? 'Wipe Active' : 'Enable Wipe'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[var(--mute)]">
                  Stack multiple Indian kingdoms from any century to compare borders directly, or drag the vertical Split curtain across India.
                </p>
                {splitCompare && (
                  <label className="mt-2.5 block">
                    <div className="flex justify-between font-mono text-[10px] font-bold text-[var(--or)]">
                      <span>CURTAIN POSITION</span>
                      <span>{Math.round(splitRatio * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={88}
                      value={Math.round(splitRatio * 100)}
                      onChange={(e) => setSplitRatio(Number(e.target.value) / 100)}
                    />
                  </label>
                )}
              </div>

              <div className="space-y-2">
                {stackedLayers.map((layer, index) => {
                  const map = INDIAN_KINGDOM_MAPS.find((m) => m.id === layer.mapId);
                  if (!map) return null;
                  return (
                    <div
                      key={layer.mapId}
                      className="rounded-2xl border border-[var(--line)] bg-[var(--card2)] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => selectAndInspectMap(map, false)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="font-mono text-[10px] font-bold text-[var(--or)]">
                            {map.periodLabel}
                          </div>
                          <div className="truncate text-sm font-bold text-[var(--ink)]">
                            {map.title}
                          </div>
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Move layer up"
                            disabled={index === 0}
                            onClick={() =>
                              setStackedLayers((prev) => {
                                if (index <= 0) return prev;
                                const next = [...prev];
                                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                return next;
                              })
                            }
                            className="slate-btn flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move layer down"
                            disabled={index === stackedLayers.length - 1}
                            onClick={() =>
                              setStackedLayers((prev) => {
                                if (index >= prev.length - 1) return prev;
                                const next = [...prev];
                                [next[index + 1], next[index]] = [next[index], next[index + 1]];
                                return next;
                              })
                            }
                            className="slate-btn flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                            onClick={() =>
                              setStackedLayers((prev) =>
                                prev.map((l) =>
                                  l.mapId === layer.mapId ? { ...l, visible: !l.visible } : l
                                )
                              )
                            }
                            className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                              layer.visible ? 'slate-btn-inv' : 'slate-btn'
                            }`}
                          >
                            {layer.visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          {stackedLayers.length > 1 && (
                            <button
                              type="button"
                              aria-label="Remove layer"
                              onClick={() => toggleStackLayer(map)}
                              className="slate-btn flex h-9 w-9 items-center justify-center rounded-lg text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <label className="mt-2 block">
                        <div className="flex justify-between font-mono text-[10px] text-[var(--mute)]">
                          <span>Layer Opacity</span>
                          <span className="tabular-nums">{Math.round(layer.opacity * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={Math.round(layer.opacity * 100)}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value) / 100;
                            setStackedLayers((prev) =>
                              prev.map((l) =>
                                l.mapId === layer.mapId ? { ...l, opacity: nextVal } : l
                              )
                            );
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {sideTab === 'dossier' && (
            <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--or)]">
                    {selectedMap.archivalPlateId} · {selectedMap.periodLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleStackLayer(selectedMap)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                      stackedLayers.some((l) => l.mapId === selectedMap.id)
                        ? 'slate-btn-inv'
                        : 'slate-btn-or'
                    }`}
                  >
                    {stackedLayers.some((l) => l.mapId === selectedMap.id)
                      ? 'In Compare Stack'
                      : '+ Add to Compare'}
                  </button>
                </div>
                <h2 className="font-serif-display mt-1 text-xl font-bold leading-snug text-[var(--ink)]">
                  {selectedMap.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--ink)]/90">
                  {selectedMap.historicalNote}
                </p>
              </div>

              <dl className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3 py-1 text-xs">
                <div className="py-2">
                  <dt className="font-mono text-[10px] font-semibold uppercase text-[var(--mute)]">
                    Cartographic Source
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--ink)]">
                    {selectedMap.archivalSource}
                  </dd>
                </div>
                <div className="py-2">
                  <dt className="font-mono text-[10px] font-semibold uppercase text-[var(--mute)]">
                    Dynasty / Authority
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--ink)]">
                    {selectedMap.dynastyOrCartographer}
                  </dd>
                </div>
                <div className="py-2">
                  <dt className="font-mono text-[10px] font-semibold uppercase text-[var(--mute)]">
                    Extent Across India
                  </dt>
                  <dd className="mt-0.5 font-medium text-[var(--ink)]">
                    {selectedMap.extentSummary}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--mute)]">
                  Key Rulers &amp; Cartographers
                </h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selectedMap.keyRulers.map((ruler) => (
                    <span
                      key={ruler}
                      className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)]"
                    >
                      {ruler}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--mute)]">
                  Tap Capital, Port or Fort to Locate ({selectedMap.sites.length})
                </h3>
                <div className="mt-1.5 space-y-1.5">
                  {selectedMap.sites.map((site) => (
                    <button
                      key={site.id}
                      type="button"
                      onClick={() => focusOnSite(site, selectedMap)}
                      className={`flex min-h-[48px] w-full items-start justify-between gap-2 rounded-xl border p-2.5 text-left transition ${
                        selectedSite?.id === site.id
                          ? 'border-[var(--or)] bg-[var(--or-soft)]'
                          : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--ink)]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-[var(--ink)]">
                          {site.name}
                          {site.historicalName ? ` · ${site.historicalName}` : ''}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--mute)]">{site.note}</div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-[var(--or)]">
                        {site.kind}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* RIGHT FLOATING MAP ZOOM & BASE LAYER CONTROLS (OldMapsOnline right rail) */}
      <div className="absolute top-[74px] right-3 z-20 flex flex-col gap-2">
        <div className="flex flex-col gap-1 rounded-2xl border border-[var(--line)] bg-[var(--card)]/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4.2, +(z + 0.35).toFixed(2)))}
            aria-label="Zoom in map"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <div className="text-center font-mono text-[10px] font-bold text-[var(--ink)] tabular-nums">
            {Math.round(zoom * 100)}%
          </div>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.35).toFixed(2)))}
            aria-label="Zoom out map"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetFitIndia}
            title="Fit entire Indian Subcontinent"
            aria-label="Fit entire India"
            className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-1 rounded-2xl border border-[var(--line)] bg-[var(--card)]/95 p-1.5 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setShowModernBorder((v) => !v)}
            title="Modern Republic of India comparison border"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${
              showModernBorder ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Layers className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowTerrainRivers((v) => !v)}
            title="Sacred rivers & Himalayan/Ghat terrain"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${
              showTerrainRivers ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Mountain className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowTradeRoutes((v) => !v)}
            title="Historical land & maritime trade routes"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${
              showTradeRoutes ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Route className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowExamPins((v) => !v)}
            title="Toggle Social Textbook Exam Pins"
            className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl ${
              showExamPins ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)]/95 px-2 py-1 text-center font-mono text-[9.5px] font-bold text-[var(--mute)] tabular-nums shadow">
          {cursorGeo.lat.toFixed(1)}°N
          <br />
          {cursorGeo.lon.toFixed(1)}°E
        </div>
      </div>

      {/* FLOATING SITE / EXAM LOCATION DETAIL POPOVER WHEN TAPPING A PIN ON MAP */}
      {selectedExamHit && (
        <div
          className={`absolute bottom-[122px] z-20 max-w-sm rounded-2xl border border-[var(--or)] bg-[var(--card)]/96 p-3 shadow-xl backdrop-blur-md ${
            sidebarOpen ? 'left-[390px] hidden lg:block' : 'left-3'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--or)]">
                {EXAM_CATEGORY_META[selectedExamHit.place.category].badge} ·{' '}
                {selectedExamHit.place.lat.toFixed(2)}°N, {selectedExamHit.place.lon.toFixed(2)}°E
              </div>
              <div className="font-serif-display text-sm font-bold text-[var(--ink)]">
                {selectedExamHit.place.name} · {selectedExamHit.place.stateOrRegion}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedExamHit(null)}
              className="slate-btn min-h-[32px] rounded-lg px-2 text-xs font-semibold"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs leading-snug text-[var(--ink)]">
            {selectedExamHit.place.examNote}
          </p>
          {selectedExamHit.pagesFound.length > 0 && (
            <div className="mt-1.5 rounded-lg bg-[var(--bg2)] p-2 text-[11px] text-[var(--ink)]">
              <div className="font-semibold">
                {selectedExamHit.bookTitle} · Page(s):{' '}
                <span className="font-mono text-[var(--or)]">
                  {selectedExamHit.pagesFound.slice(0, 6).join(', ')}
                </span>
              </div>
              {selectedExamHit.excerpts[0] && (
                <p className="mt-0.5 italic text-[var(--mute)]">
                  &ldquo;{selectedExamHit.excerpts[0].snippet}&rdquo;
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {selectedSite && !selectedExamHit && (
        <div
          className={`absolute bottom-[122px] z-20 max-w-sm rounded-2xl border border-[var(--or)] bg-[var(--card)]/96 p-3 shadow-xl backdrop-blur-md ${
            sidebarOpen ? 'left-[390px] hidden lg:block' : 'left-3'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--or)]">
                {selectedSite.kind} · {selectedSite.lat.toFixed(2)}°N, {selectedSite.lon.toFixed(2)}°E
              </div>
              <div className="font-serif-display text-sm font-bold text-[var(--ink)]">
                {selectedSite.name}
                {selectedSite.historicalName ? ` (${selectedSite.historicalName})` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSite(null)}
              className="slate-btn min-h-[32px] rounded-lg px-2 text-xs font-semibold"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-xs leading-snug text-[var(--mute)]">{selectedSite.note}</p>
        </div>
      )}

      {/* BOTTOM FULL-WIDTH CHRONOLOGICAL TIMELINE RULER (OldMapsOnline signature timeline bar) */}
      <div className="absolute right-3 bottom-3 left-3 z-20 rounded-2xl border border-[var(--line)] bg-[var(--card)]/96 px-3.5 py-2.5 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Chronology Transport + Active Year */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleTimelineScrub(Math.max(TIMELINE_MIN, timelineYear - 50))}
              className="slate-btn flex min-h-[40px] items-center rounded-xl px-2.5 text-xs font-semibold"
            >
              −50y
            </button>
            <button
              type="button"
              onClick={() => setIsPlayingTimeline((v) => !v)}
              aria-label={isPlayingTimeline ? 'Pause history sweep' : 'Play history sweep'}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
                isPlayingTimeline ? 'slate-btn-or' : 'slate-btn-inv'
              }`}
            >
              {isPlayingTimeline ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlayingTimeline ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleTimelineScrub(Math.min(TIMELINE_MAX, timelineYear + 50))}
              className="slate-btn flex min-h-[40px] items-center rounded-xl px-2.5 text-xs font-semibold"
            >
              +50y
            </button>

            <div className="ml-1 flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card2)] px-3 py-1.5">
              <span className="font-mono text-sm font-bold text-[var(--or)] tabular-nums">
                {formatYearLabel(timelineYear)}
              </span>
              <span className="text-[11px] font-medium text-[var(--mute)]">
                ({activeAtTimeline.length} active)
              </span>
            </div>
          </div>

          {/* Interactive Timeline Ruler + Overlapping Kingdom Span Bars */}
          <div className="relative min-w-[240px] flex-1 pt-1">
            {/* Kingdom span indicator tracks */}
            <div className="relative mb-1 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg2)]">
              {INDIAN_KINGDOM_MAPS.map((m) => {
                const leftPct = Math.max(0, ((m.startYear - TIMELINE_MIN) / TIMELINE_SPAN) * 100);
                const widthPct = Math.max(
                  1.5,
                  ((m.endYear - m.startYear) / TIMELINE_SPAN) * 100
                );
                const isSelected = m.id === selectedMap.id;
                const isActive = timelineYear >= m.startYear && timelineYear <= m.endYear;
                return (
                  <button
                    key={m.id}
                    type="button"
                    title={`${m.shortTitle} (${m.periodLabel})`}
                    onClick={() => selectAndInspectMap(m, false)}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className={`absolute top-0 bottom-0 transition-opacity ${
                      isSelected
                        ? 'z-10 bg-[var(--or)] opacity-100'
                        : isActive
                        ? 'bg-[var(--ink)] opacity-65'
                        : 'bg-[var(--mute)] opacity-30 hover:opacity-70'
                    }`}
                  />
                );
              })}
              {/* Needle marker */}
              <div
                style={{ left: `${Math.max(0, Math.min(99.5, yearCursorPct))}%` }}
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-[var(--or)]"
              />
            </div>

            <input
              type="range"
              aria-label="Historical India Year Timeline"
              min={TIMELINE_MIN}
              max={TIMELINE_MAX}
              step={25}
              value={timelineYear}
              onChange={(e) => handleTimelineScrub(Number(e.target.value))}
            />

            <div className="hidden justify-between font-mono text-[9.5px] font-semibold text-[var(--mute)] sm:flex">
              {RULER_TICKS.map((tick) => (
                <button
                  key={tick}
                  type="button"
                  onClick={() => handleTimelineScrub(tick)}
                  className="hover:text-[var(--or)]"
                >
                  {formatYearLabel(tick)}
                </button>
              ))}
            </div>
          </div>

          {/* Master Blend Opacity Control */}
          <label className="flex w-full items-center gap-2 sm:w-44">
            <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-[var(--mute)]">
              Overlay
            </span>
            <input
              type="range"
              aria-label="Historical overlay transparency"
              min={0}
              max={100}
              value={Math.round(masterOpacity * 100)}
              onChange={(e) => setMasterOpacity(Number(e.target.value) / 100)}
            />
            <span className="w-8 shrink-0 text-right font-mono text-[11px] font-bold text-[var(--ink)] tabular-nums">
              {Math.round(masterOpacity * 100)}%
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
