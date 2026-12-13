import React, { useEffect, useMemo, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { LabModuleProps, SubjectLabMeta } from '../types';

export const HUMANITIES_LAB_META: SubjectLabMeta = {
  id: 'humanities',
  shortLabel: 'Humanities',
  fullLabel: 'Humanities: Geography, History & Political Science',
  stream: 'Class 11–12 · CBSE Map-Work & Chronology',
  practicals: [
    {
      id: 'geomap',
      label: 'India & World Geo-History Map',
      classLevel: 'Class 11–12 Map-Work',
      aim: 'Toggle GIS layers for CBSE rivers, soils, minerals, Harappan sites, 1857 centers, and movement milestones.',
    },
    {
      id: 'timeline',
      label: 'Constitutional & History Timeline',
      classLevel: 'Class 11–12 Pol. Sci / Hist.',
      aim: 'Zoom across historical epochs, Freedom Struggle events, and Constitutional milestones.',
    },
  ],
};

type MapLayer = 'rivers' | 'minerals' | 'harappan' | 'freedom' | 'world';

interface MapItem {
  id: string;
  name: string;
  layer: MapLayer;
  region: 'india' | 'world';
  x: number; // SVG coords: India 0..500x540, World 0..760x380
  y: number;
  eraOrType: string;
  significance: string;
}

const MAP_ITEMS: MapItem[] = [
  // Rivers (India)
  { id: 'r-indus', name: 'Indus River System', layer: 'rivers', region: 'india', x: 112, y: 110, eraOrType: 'Himalayan Perennial River', significance: 'Originates near Lake Mansarovar; nourishes Punjab plains & Harappan civilization.' },
  { id: 'r-ganga', name: 'Ganga River Basin', layer: 'rivers', region: 'india', x: 252, y: 165, eraOrType: 'Himalayan Perennial River', significance: 'Alluvial Indo-Gangetic fertile plain; flows Devprayag to Bay of Bengal.' },
  { id: 'r-brahma', name: 'Brahmaputra River', layer: 'rivers', region: 'india', x: 382, y: 145, eraOrType: 'Trans-Himalayan River', significance: 'Known as Tsangpo in Tibet; forms world’s largest delta with Ganga.' },
  { id: 'r-narmada', name: 'Narmada Rift Valley', layer: 'rivers', region: 'india', x: 175, y: 270, eraOrType: 'West-Flowing Peninsular', significance: 'Flows west through Vindhya-Satpura rift valley into Arabian Sea.' },
  { id: 'r-godavari', name: 'Godavari Basin', layer: 'rivers', region: 'india', x: 225, y: 325, eraOrType: 'Dakshin Ganga', significance: 'Largest peninsular river system originating near Nasik, Maharashtra.' },
  { id: 'r-kaveri', name: 'Kaveri Delta', layer: 'rivers', region: 'india', x: 205, y: 445, eraOrType: 'South Peninsular River', significance: 'Receives both SW and NE monsoon rain; historic Chola irrigation heartland.' },

  // Soils & Minerals (India)
  { id: 'm-jharia', name: 'Jharia Coalfield', layer: 'minerals', region: 'india', x: 315, y: 220, eraOrType: 'Bituminous / Coking Coal', significance: 'Jharkhand Damodar Valley belt; prime metallurgical coal reserve in India.' },
  { id: 'm-bailadila', name: 'Bailadila Iron Ore', layer: 'minerals', region: 'india', x: 265, y: 295, eraOrType: 'High-Grade Hematite Ore', significance: 'Bastar (Chhattisgarh); exported via Visakhapatnam port.' },
  { id: 'm-digboi', name: 'Digboi Oilfield', layer: 'minerals', region: 'india', x: 422, y: 155, eraOrType: 'Petroleum Refinery', significance: 'Oldest operating oilfield in Upper Assam (since 1901).' },
  { id: 'm-khetri', name: 'Khetri Copper Belt', layer: 'minerals', region: 'india', x: 152, y: 170, eraOrType: 'Non-Ferrous Copper', significance: 'Jhunjhunu (Rajasthan); supplied copper from Harappan era to modern times.' },
  { id: 'm-deccan', name: 'Deccan Black Regur Soil', layer: 'minerals', region: 'india', x: 162, y: 310, eraOrType: 'Cotton / Volcanic Soil', significance: 'Basalt-derived clayey moisture-retentive soil across Maharashtra & Malwa.' },

  // Harappan Sites (Class 12 History Ch. 1)
  { id: 'h-harappa', name: 'Harappa', layer: 'harappan', region: 'india', x: 118, y: 132, eraOrType: 'Mature Harappan (Ravi)', significance: 'First discovered IVC site (1921); granaries & standardized weights.' },
  { id: 'h-mohenjo', name: 'Mohenjodaro', layer: 'harappan', region: 'india', x: 75, y: 192, eraOrType: 'Mature Harappan (Indus)', significance: 'Great Bath, citadel & lower town grid drainage.' },
  { id: 'h-kalibangan', name: 'Kalibangan', layer: 'harappan', region: 'india', x: 138, y: 162, eraOrType: 'Early & Mature Harappan', significance: 'Rajasthan site showing earliest ploughed agricultural field evidence.' },
  { id: 'h-dholavira', name: 'Dholavira', layer: 'harappan', region: 'india', x: 92, y: 245, eraOrType: 'Kutch Water Reservoirs', significance: 'UNESCO site famous for stepped stone reservoirs & signboard inscription.' },
  { id: 'h-lothal', name: 'Lothal Dockyard', layer: 'harappan', region: 'india', x: 120, y: 268, eraOrType: 'Maritime Trade Port', significance: 'Brick tidal dockyard & bead-making factory in Gulf of Khambhat.' },

  // 1857 Revolt & National Movement (Class 12 History Ch. 10 & 11)
  { id: 'f-meerut', name: 'Meerut & Delhi (1857)', layer: 'freedom', region: 'india', x: 196, y: 155, eraOrType: '1857 Uprising Epicenter', significance: 'May 10, 1857 sepoys marched to Delhi, proclaiming Bahadur Shah Zafar.' },
  { id: 'f-lucknow', name: 'Lucknow & Kanpur (1857)', layer: 'freedom', region: 'india', x: 236, y: 184, eraOrType: '1857 Revolt Centers', significance: 'Led by Begum Hazrat Mahal (Awadh) and Nana Sahib (Kanpur).' },
  { id: 'f-jhansi', name: 'Jhansi (1857)', layer: 'freedom', region: 'india', x: 205, y: 214, eraOrType: '1857 Revolt Center', significance: 'Rani Lakshmibai defended Bundelkhand against Doctrine of Lapse.' },
  { id: 'f-champaran', name: 'Champaran (1917)', layer: 'freedom', region: 'india', x: 295, y: 185, eraOrType: 'First Satyagraha in India', significance: 'Gandhiji protested forced tinkathia indigo cultivation in Bihar.' },
  { id: 'f-amritsar', name: 'Amritsar (1919)', layer: 'freedom', region: 'india', x: 156, y: 118, eraOrType: 'Jallianwala Bagh', significance: 'Anti-Rowlatt protests (April 13, 1919) catalyzed Non-Cooperation.' },
  { id: 'f-dandi', name: 'Dandi (1930)', layer: 'freedom', region: 'india', x: 128, y: 290, eraOrType: 'Salt Satyagraha End', significance: '240-mile march from Sabarmati Ashram launched Civil Disobedience.' },

  // World Geo-History & Pol Sci
  { id: 'w-meso', name: 'Mesopotamia (Uruk & Ur)', layer: 'world', region: 'world', x: 455, y: 148, eraOrType: 'Bronze Age Urbanism', significance: 'Tigris-Euphrates river civilization; earliest cuneiform writing.' },
  { id: 'w-britain', name: 'Manchester & Britain', layer: 'world', region: 'world', x: 356, y: 88, eraOrType: 'Industrial Revolution (1760+)', significance: 'Coal, steam power, and mechanized textile factories reshaped world trade.' },
  { id: 'w-bandung', name: 'Bandung Conference (1955)', layer: 'world', region: 'world', x: 610, y: 222, eraOrType: 'Afro-Asian Solidarity', significance: 'Laid ideological foundations for Non-Aligned Movement (NAM).' },
  { id: 'w-belgrade', name: 'Belgrade Summit (1961)', layer: 'world', region: 'world', x: 405, y: 112, eraOrType: 'First NAM Summit', significance: 'Co-founded by Nehru, Tito, Nasser, Sukarno & Nkrumah during Cold War.' },
  { id: 'w-delhi', name: 'New Delhi (7th NAM 1983)', layer: 'world', region: 'world', x: 540, y: 162, eraOrType: 'Global South Diplomacy', significance: 'India hosted 101-nation Non-Aligned summit advocating disarmament.' },
];

interface TimelineEvent {
  id: string;
  year: number;
  title: string;
  stream: 'History' | 'Political Science' | 'Geography';
  detail: string;
  articleOrRef: string;
}

const TIMELINE_EVENTS: TimelineEvent[] = [
  { id: 't1', year: 1857, title: 'First War of Independence', stream: 'History', detail: 'Sepoy mutiny & civil rebellion across Meerut, Delhi, Awadh, and Jhansi.', articleOrRef: 'Class 12 Hist. Ch. 10' },
  { id: 't2', year: 1917, title: 'Champaran Satyagraha', stream: 'History', detail: 'Mahatma Gandhi’s first organized civil resistance supporting indigo peasants.', articleOrRef: 'Class 12 Hist. Ch. 11' },
  { id: 't3', year: 1930, title: 'Dandi Salt March', stream: 'History', detail: 'Nationwide Civil Disobedience against colonial salt monopoly.', articleOrRef: 'Class 12 Hist. Ch. 11' },
  { id: 't4', year: 1946, title: 'Constituent Assembly First Sitting', stream: 'Political Science', detail: 'Dec 9, 1946 opening session; Objective Resolution moved by Jawaharlal Nehru.', articleOrRef: 'Class 11 Pol. Sci Ch. 1' },
  { id: 't5', year: 1950, title: 'Constitution Enforced (26 Jan)', stream: 'Political Science', detail: 'Sovereign Democratic Republic; Fundamental Rights (Arts 12–35) & DPSP (Arts 36–51).', articleOrRef: 'Preamble · Parts III & IV' },
  { id: 't6', year: 1955, title: 'Bandung Afro-Asian Conference', stream: 'Political Science', detail: '29 newly independent nations articulated Panchsheel & non-alignment.', articleOrRef: 'Class 12 Pol. Sci' },
  { id: 't7', year: 1961, title: 'First NAM Summit (Belgrade)', stream: 'Political Science', detail: 'Institutionalized independent foreign policy outside Cold War military blocs.', articleOrRef: 'Cold War Era' },
  { id: 't8', year: 1973, title: 'Kesavananda Bharati Ruling', stream: 'Political Science', detail: 'Established Basic Structure Doctrine limiting Parliamentary constitutional amendments.', articleOrRef: 'Art. 368 Judicial Review' },
  { id: 't9', year: 1992, title: '73rd & 74th Amendments', stream: 'Political Science', detail: 'Constitutional status to Panchayati Raj & Urban Local Bodies (11th & 12th Schedules).', articleOrRef: 'Part IX & IXA' },
  { id: 't10', year: 2015, title: 'Paris Climate Accord (COP21)', stream: 'Geography', detail: 'Global NDC framework limiting warming well below 2°C; India solar pledges.', articleOrRef: 'Class 12 Geog. & Pol. Sci' },
];

export const HumanitiesLabModule: React.FC<LabModuleProps> = ({
  activePracticalId,
  resetCounter,
  onUpdateInspector,
}) => {
  const [mapRegion, setMapRegion] = useState<'india' | 'world'>('india');
  const [activeLayers, setActiveLayers] = useState<MapLayer[]>(['rivers', 'harappan', 'freedom']);
  const [mapZoom, setMapZoom] = useState(1);
  const [selectedMapItem, setSelectedMapItem] = useState<MapItem>(MAP_ITEMS[11]); // Harappa
  const [discoveredIds, setDiscoveredIds] = useState<string[]>(['h-harappa']);

  // Timeline state
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [timelineFilter, setTimelineFilter] = useState<'ALL' | 'History' | 'Political Science' | 'Geography'>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent>(TIMELINE_EVENTS[4]);

  useEffect(() => {
    setMapRegion('india');
    setActiveLayers(['rivers', 'harappan', 'freedom']);
    setMapZoom(1);
    setSelectedMapItem(MAP_ITEMS[11]);
    setDiscoveredIds(['h-harappa']);
    setTimelineZoom(1);
    setTimelineFilter('ALL');
    setSelectedEvent(TIMELINE_EVENTS[4]);
  }, [resetCounter]);

  const visibleMarkers = useMemo(() => {
    if (mapRegion === 'world') return MAP_ITEMS.filter((m) => m.region === 'world');
    return MAP_ITEMS.filter((m) => m.region === 'india' && activeLayers.includes(m.layer));
  }, [mapRegion, activeLayers]);

  const filteredTimeline = useMemo(
    () =>
      timelineFilter === 'ALL'
        ? TIMELINE_EVENTS
        : TIMELINE_EVENTS.filter((e) => e.stream === timelineFilter),
    [timelineFilter]
  );

  useEffect(() => {
    if (activePracticalId === 'geomap') {
      onUpdateInspector({
        observations: {
          title: `CBSE Map-Work Inventory (${visibleMarkers.length} sites shown)`,
          columns: ['Site / Feature', 'Category', 'Curriculum Note'],
          rows: visibleMarkers.map((m) => [m.name, m.eraOrType, m.significance]),
        },
        summaryNote: `Selected: ${selectedMapItem.name} (${selectedMapItem.eraOrType}). ${discoveredIds.length} sites inspected in session.`,
        formulas: [
          {
            title: 'CBSE Map Identification Strategy',
            formula: 'Drainage Basin · Resource Belt · Historical Center',
            explanation: 'Pair physical geography markers (rivers, regur soil) with historical trade routes (Lothal, Dandi) to remember regional links.',
          },
        ],
      });
    } else {
      onUpdateInspector({
        observations: {
          title: 'Chronology & Constitutional Index',
          columns: ['Year', 'Milestone', 'Domain', 'Ref'],
          rows: filteredTimeline.map((t) => [t.year, t.title, t.stream, t.articleOrRef]),
        },
        summaryNote: `${selectedEvent.year}: ${selectedEvent.title} — ${selectedEvent.detail}`,
        formulas: [
          {
            title: 'Constitutional Amendment Framework',
            formula: 'Article 368 + Basic Structure Doctrine (1973)',
            explanation: 'Parliament can amend constitutional provisions, provided Fundamental Rights balance and Federal/Secular core remain intact.',
          },
        ],
      });
    }
  }, [activePracticalId, visibleMarkers, selectedMapItem, discoveredIds.length, filteredTimeline, selectedEvent, onUpdateInspector]);

  const toggleLayer = (layer: MapLayer) => {
    setActiveLayers((prev) =>
      prev.includes(layer) ? prev.filter((l) => l !== layer) : [...prev, layer]
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {activePracticalId === 'geomap' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0] p-1">
              <button
                type="button"
                onClick={() => setMapRegion('india')}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  mapRegion === 'india' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                }`}
              >
                India CBSE Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setMapRegion('world');
                  setSelectedMapItem(MAP_ITEMS.find((m) => m.region === 'world')!);
                }}
                className={`rounded-md px-3 py-1 text-xs font-semibold ${
                  mapRegion === 'world' ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                }`}
              >
                World Geo-History Map
              </button>
            </div>

            {mapRegion === 'india' && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['rivers', 'Rivers'],
                    ['minerals', 'Soils & Minerals'],
                    ['harappan', 'Harappan Sites'],
                    ['freedom', '1857 & Freedom'],
                  ] as const
                ).map(([l, lbl]) => {
                  const active = activeLayers.includes(l);
                  return (
                    <button
                      key={l}
                      type="button"
                      onClick={() => toggleLayer(l)}
                      className={`rounded border px-2.5 py-1 text-xs font-medium ${
                        active
                          ? 'border-[#0284C7] bg-[#0284C7] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMapZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out map"
                className="rounded border border-[#CBD5E1] bg-white p-1.5 text-[#334155]"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 font-mono text-xs text-[#475569]">{mapZoom.toFixed(2)}×</span>
              <button
                type="button"
                onClick={() => setMapZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in map"
                className="rounded border border-[#CBD5E1] bg-white p-1.5 text-[#334155]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative overflow-auto rounded-lg border border-[#CBD5E1] bg-[#EFF6FF]">
            {mapRegion === 'india' ? (
              <svg
                viewBox="0 0 500 520"
                style={{ width: `${Math.round(mapZoom * 100)}%`, minHeight: 350 }}
                className="mx-auto block max-h-[420px]"
              >
                {/* Clean schematic India outline */}
                <path
                  d="M155,48 L215,52 L245,86 L232,126 L290,152 L356,148 L412,118 L442,155 L418,225 L368,215 L344,248 L286,324 L235,412 L195,488 L158,415 L122,315 L88,282 L66,245 L108,215 L118,162 L138,98 Z"
                  fill="#FFFBEB"
                  stroke="#94A3B8"
                  strokeWidth={2}
                />
                {/* Schematic river paths when river layer active */}
                {activeLayers.includes('rivers') && (
                  <g fill="none" stroke="#0EA5E9" strokeWidth={2.2} strokeLinecap="round">
                    <path d="M185,78 Q130,115 72,205" />
                    <path d="M210,112 Q265,165 348,222" />
                    <path d="M315,120 Q392,135 375,205" />
                    <path d="M238,268 Q175,274 126,282" />
                    <path d="M162,312 Q225,328 272,344" />
                    <path d="M168,425 Q202,442 224,448" />
                  </g>
                )}

                {visibleMarkers.map((m) => {
                  const isSel = m.id === selectedMapItem.id;
                  const col =
                    m.layer === 'harappan'
                      ? '#B45309'
                      : m.layer === 'freedom'
                      ? '#DC2626'
                      : m.layer === 'minerals'
                      ? '#7C3AED'
                      : '#0284C7';
                  return (
                    <g
                      key={m.id}
                      onClick={() => {
                        setSelectedMapItem(m);
                        setDiscoveredIds((p) => (p.includes(m.id) ? p : [...p, m.id]));
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r={isSel ? 9 : 6.5}
                        fill={col}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                      <text
                        x={m.x + 10}
                        y={m.y + 4}
                        fontSize={isSel ? 11.5 : 10}
                        fontWeight={isSel ? 700 : 500}
                        fill="#0F172A"
                      >
                        {m.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg
                viewBox="0 0 760 360"
                style={{ width: `${Math.round(mapZoom * 100)}%`, minHeight: 330 }}
                className="mx-auto block max-h-[400px]"
              >
                {/* Schematic continents */}
                <g fill="#FEFCE8" stroke="#94A3B8" strokeWidth={1.5}>
                  <path d="M70,70 L210,60 L235,140 L170,175 L105,150 Z" />
                  <path d="M180,185 L255,195 L235,310 L185,295 Z" />
                  <path d="M335,62 L445,58 L465,120 L350,132 Z" />
                  <path d="M348,140 L445,142 L435,285 L368,278 Z" />
                  <path d="M445,65 L685,68 L695,180 L555,212 L462,160 Z" />
                  <path d="M585,235 L680,242 L670,310 L580,300 Z" />
                </g>

                {visibleMarkers.map((m) => {
                  const isSel = m.id === selectedMapItem.id;
                  return (
                    <g
                      key={m.id}
                      onClick={() => {
                        setSelectedMapItem(m);
                        setDiscoveredIds((p) => (p.includes(m.id) ? p : [...p, m.id]));
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r={isSel ? 9 : 6.5}
                        fill="#0284C7"
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                      <text
                        x={m.x + 10}
                        y={m.y + 4}
                        fontSize={11}
                        fontWeight={isSel ? 700 : 500}
                        fill="#0F172A"
                      >
                        {m.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="text-xs font-bold text-[#0F172A]">
              {selectedMapItem.name} · <span className="text-[#0284C7]">{selectedMapItem.eraOrType}</span>
            </div>
            <p className="mt-1 text-xs text-[#334155]">{selectedMapItem.significance}</p>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', 'History', 'Political Science', 'Geography'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTimelineFilter(cat)}
                  className={`rounded-md border px-3 py-1 text-xs font-semibold ${
                    timelineFilter === cat
                      ? 'border-[#0284C7] bg-[#0284C7] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#334155]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#334155]">
              <span>Zoom Span: {timelineZoom.toFixed(1)}×</span>
              <input
                type="range"
                min={1}
                max={2.4}
                step={0.2}
                value={timelineZoom}
                onChange={(e) => setTimelineZoom(parseFloat(e.target.value))}
              />
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[#CBD5E1] bg-white p-4">
            <div
              className="relative flex min-h-[160px] items-center gap-4 border-b-2 border-[#0284C7] pb-6"
              style={{ width: `${Math.round(timelineZoom * 100)}%`, minWidth: '640px' }}
            >
              {filteredTimeline.map((ev) => {
                const isSel = ev.id === selectedEvent.id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className={`flex flex-1 flex-col items-start rounded-lg border p-2.5 text-left transition-colors ${
                      isSel
                        ? 'border-[#0284C7] bg-[#F0F9FF]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:bg-white'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold text-[#0284C7]">{ev.year}</span>
                    <span className="mt-0.5 text-xs font-semibold text-[#0F172A]">{ev.title}</span>
                    <span className="mt-1 text-[10px] text-[#64748B]">{ev.stream}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-[#0F172A]">
                {selectedEvent.year} — {selectedEvent.title}
              </span>
              <span className="font-mono text-xs font-semibold text-[#0284C7]">
                {selectedEvent.articleOrRef}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">{selectedEvent.detail}</p>
          </div>
        </>
      )}
    </div>
  );
};
