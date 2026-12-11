import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Pause, Play, RotateCcw, Search } from 'lucide-react';
import { ENRICHED_ELEMENTS, type EnrichedElement } from '../utils/organicChemData';
import { ELEMENT_BONDS_DB, LATTICE_NAMES } from '../utils/periodicTableRichData';
import { LAB_I18N, type LabLocale } from '../utils/newLabsShared';

export type TrendKind =
  | 'en'
  | 'radius'
  | 'ie'
  | 'ea'
  | 'density'
  | 'thermal'
  | 'melt'
  | 'lattice'
  | 'cpk'
  | 'block'
  | 'state';

type InspectorSubTab = 'overview' | 'ionisation' | 'crystalBonds';

interface PeriodicTableUpgradedProps {
  locale: LabLocale;
  selectedZ: number;
  compareZ: number;
  onSelectZ: (z: number) => void;
  onCompareZ: (z: number) => void;
  onTrendMetaChange?: (meta: { trend: TrendKind; label: string }) => void;
}

const BLOCK_COLORS: Record<string, string> = {
  s: '#fecaca',
  p: '#fed7aa',
  d: '#bfdbfe',
  f: '#ddd6fe',
};

const LATTICE_COLORS: Record<string, string> = {
  FCC: '#fde68a',
  BCC: '#bfdbfe',
  HEX: '#bbf7d0',
  DIA: '#e2e8f0',
  CUB: '#fecaca',
  SC: '#fecaca',
  TET: '#ddd6fe',
  ORC: '#fed7aa',
  RHL: '#fbcfe8',
  MCL: '#a5f3fc',
};

export function trendColorForElement(
  el: EnrichedElement,
  trend: TrendKind,
  tempK: number
): { bg: string; label: string } {
  if (trend === 'block') {
    return { bg: BLOCK_COLORS[el.block] || '#e2e8f0', label: `${el.block}-block` };
  }
  if (trend === 'cpk') {
    return { bg: el.cpkHex || '#e5e7eb', label: el.cpkHex || '—' };
  }
  if (trend === 'lattice') {
    if (!el.lattice) return { bg: '#e5e7eb', label: '—' };
    return { bg: LATTICE_COLORS[el.lattice] || '#e2e8f0', label: el.lattice };
  }
  if (trend === 'state') {
    if (el.meltK === null && el.boilK === null) return { bg: '#e5e7eb', label: el.phase || 'Unknown' };
    if (el.boilK !== null && tempK >= el.boilK) return { bg: '#bae6fd', label: 'Gas' };
    if (el.meltK !== null && tempK >= el.meltK) return { bg: '#fde68a', label: 'Liquid' };
    return { bg: '#d1d5db', label: 'Solid' };
  }
  if (trend === 'en') {
    if (!el.en) return { bg: '#e5e7eb', label: '—' };
    const t = Math.max(0, Math.min(1, (el.en - 0.7) / 3.3));
    return { bg: `hsl(${32 - t * 22}, 94%, ${88 - t * 28}%)`, label: el.en.toFixed(2) };
  }
  if (trend === 'radius') {
    const t = Math.max(0, Math.min(1, (el.radiusPm - 25) / 245));
    return { bg: `hsl(${210 - t * 20}, 88%, ${90 - t * 28}%)`, label: `${el.radiusPm} pm` };
  }
  if (trend === 'ie') {
    const t = Math.max(0, Math.min(1, (el.ieKjMol - 370) / 2000));
    return { bg: `hsl(${148 - t * 110}, 82%, ${88 - t * 26}%)`, label: `${el.ieKjMol} kJ` };
  }
  if (trend === 'density') {
    if (el.density === undefined) return { bg: '#e5e7eb', label: '—' };
    const t = Math.max(0, Math.min(1, Math.log10(el.density * 1000 + 1) / 4.4));
    return { bg: `hsl(${230 - t * 40}, 82%, ${90 - t * 32}%)`, label: `${el.density} g/cm³` };
  }
  if (trend === 'thermal') {
    if (el.thermalCond === undefined) return { bg: '#e5e7eb', label: '—' };
    const t = Math.max(0, Math.min(1, Math.log10(el.thermalCond + 1) / 2.7));
    return { bg: `hsl(${18 - t * 15}, 92%, ${90 - t * 30}%)`, label: `${el.thermalCond} W/mK` };
  }
  if (trend === 'melt') {
    if (el.meltK === null) return { bg: '#e5e7eb', label: '—' };
    const t = Math.max(0, Math.min(1, (el.meltK - 14) / 3800));
    return { bg: `hsl(${45 - t * 40}, 92%, ${90 - t * 30}%)`, label: `${el.meltK} K` };
  }
  // ea
  const t = Math.max(0, Math.min(1, el.eaKjMol / 350));
  return {
    bg: el.eaKjMol === 0 ? '#e5e7eb' : `hsl(${280 - t * 40}, 85%, ${89 - t * 26}%)`,
    label: el.eaKjMol === 0 ? '0' : `${el.eaKjMol} kJ`,
  };
}

function renderAufbauBoxes(z: number): Array<{ subshell: string; orbitals: Array<[boolean, boolean]> }> {
  const order: Array<[string, number]> = [
    ['1s', 1], ['2s', 1], ['2p', 3], ['3s', 1], ['3p', 3], ['4s', 1], ['3d', 5], ['4p', 3],
  ];
  let rem = Math.min(36, z);
  const out: Array<{ subshell: string; orbitals: Array<[boolean, boolean]> }> = [];
  for (const [name, cap] of order) {
    if (rem <= 0) break;
    const count = Math.min(cap * 2, rem);
    rem -= count;
    const orbs: Array<[boolean, boolean]> = Array.from({ length: cap }, (_, i) => [
      i < count,
      i + cap < count,
    ]);
    out.push({ subshell: name, orbitals: orbs });
  }
  return out;
}

const BohrShellMini: React.FC<{ el: EnrichedElement }> = ({ el }) => {
  const shells = el.shells.length > 0 ? el.shells : [el.z];
  const count = shells.length;
  const maxR = 42;
  const minR = 14;
  return (
    <svg viewBox="0 0 100 100" className="h-24 w-24 shrink-0 select-none">
      <circle cx="50" cy="50" r="9" fill="#ff6b1a" />
      <text x="50" y="53" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff">
        {el.sym}
      </text>
      {shells.map((elec, idx) => {
        const r = count === 1 ? 26 : minR + ((maxR - minR) * idx) / (count - 1);
        const showDots = Math.min(elec, 18);
        return (
          <g key={idx}>
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke="var(--line)"
              strokeWidth="1"
            />
            {Array.from({ length: showDots }).map((_, di) => {
              const ang = (di * 2 * Math.PI) / showDots - Math.PI / 2;
              return (
                <circle
                  key={di}
                  cx={50 + Math.cos(ang) * r}
                  cy={50 + Math.sin(ang) * r}
                  r={1.7}
                  fill="#0284c7"
                />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
};

export const PeriodicTableUpgraded: React.FC<PeriodicTableUpgradedProps> = ({
  locale,
  selectedZ,
  compareZ,
  onSelectZ,
  onCompareZ,
  onTrendMetaChange,
}) => {
  const [trend, setTrend] = useState<TrendKind>('en');
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [highlightAxis, setHighlightAxis] = useState<'none' | 'period' | 'group'>('none');
  const [animPeriod, setAnimPeriod] = useState<boolean>(false);
  const [tempK, setTempK] = useState<number>(298);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [inspectorTab, setInspectorTab] = useState<InspectorSubTab>('overview');

  const selectedEl = useMemo(
    () => ENRICHED_ELEMENTS.find((e) => e.z === selectedZ) || ENRICHED_ELEMENTS[7],
    [selectedZ]
  );
  const compareEl = useMemo(
    () => ENRICHED_ELEMENTS.find((e) => e.z === compareZ) || ENRICHED_ELEMENTS[6],
    [compareZ]
  );

  const periodicSlots = useMemo(() => {
    const map = new Map<string, EnrichedElement>();
    for (const el of ENRICHED_ELEMENTS) {
      map.set(`${el.period}-${el.group}`, el);
    }
    return map;
  }, []);

  const elementBonds = useMemo(
    () =>
      ELEMENT_BONDS_DB.filter((b) => b.a === selectedEl.sym || b.b === selectedEl.sym).slice(0, 14),
    [selectedEl.sym]
  );

  const activeSelVal = trendColorForElement(selectedEl, trend, tempK).label;

  useEffect(() => {
    onTrendMetaChange?.({ trend, label: activeSelVal });
  }, [trend, activeSelVal, onTrendMetaChange]);

  useEffect(() => {
    if (!animPeriod) return;
    const pElements = ENRICHED_ELEMENTS.filter(
      (e) => e.period === (selectedEl.period <= 7 ? selectedEl.period : 2)
    );
    const timer = window.setInterval(() => {
      const idx = pElements.findIndex((x) => x.z === selectedZ);
      onSelectZ(pElements[(idx + 1) % pElements.length].z);
    }, 650);
    return () => clearInterval(timer);
  }, [animPeriod, selectedEl.period, selectedZ, onSelectZ]);

  const queryNorm = searchQuery.trim().toLowerCase();
  const matchedZSet = useMemo(() => {
    if (!queryNorm) return null;
    const set = new Set<number>();
    for (const el of ENRICHED_ELEMENTS) {
      if (
        el.name.toLowerCase().includes(queryNorm) ||
        el.sym.toLowerCase() === queryNorm ||
        String(el.z) === queryNorm ||
        el.cat.toLowerCase().includes(queryNorm) ||
        (el.lattice && el.lattice.toLowerCase().includes(queryNorm))
      ) {
        set.add(el.z);
      }
    }
    return set;
  }, [queryNorm]);

  const handleElementClick = (z: number) => {
    setAnimPeriod(false);
    if (compareMode && z !== selectedZ) {
      onCompareZ(z);
    } else {
      onSelectZ(z);
    }
  };

  const resetPeriodic = () => {
    setAnimPeriod(false);
    setHighlightAxis('none');
    setSearchQuery('');
    setTrend('en');
    setTempK(298);
    onSelectZ(8);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Trend & Search Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={trend}
          onChange={(e) => setTrend(e.target.value as TrendKind)}
          className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
        >
          <option value="en">Trend: Electronegativity (Pauling)</option>
          <option value="radius">Trend: Atomic Radius (pm)</option>
          <option value="ie">Trend: 1st Ionisation Energy (kJ/mol)</option>
          <option value="ea">Trend: Electron Affinity (kJ/mol)</option>
          <option value="density">Physical: Density (g/cm³)</option>
          <option value="thermal">Physical: Thermal Conductivity (W/m·K)</option>
          <option value="melt">Physical: Melting Point (K)</option>
          <option value="state">Matter State @ Temperature (K)</option>
          <option value="lattice">Crystal Lattice (FCC / BCC / HEX / DIA)</option>
          <option value="block">Subshell Block (s / p / d / f)</option>
          <option value="cpk">Standard CPK Atom Colors</option>
        </select>

        <div className="relative flex min-w-[140px] items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--mute)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              const v = e.target.value;
              setSearchQuery(v);
              const q = v.trim().toLowerCase();
              if (q) {
                const exact = ENRICHED_ELEMENTS.find(
                  (el) => el.sym.toLowerCase() === q || el.name.toLowerCase() === q || String(el.z) === q
                );
                if (exact) onSelectZ(exact.z);
              }
            }}
            placeholder="Find Fe, 26, BCC..."
            className="slate-input min-h-[40px] w-full pl-8 pr-2.5 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={resetPeriodic}
          className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {LAB_I18N[locale].reset}
        </button>
      </div>

      {trend === 'state' && (
        <div>
          <div className="flex justify-between font-mono text-xs tabular-nums">
            <span>Experimental Temperature (Bowserinator / mat3ra Melt &amp; Boil K)</span>
            <span className="font-bold text-[var(--or)]">
              {tempK} K ({tempK - 273} °C)
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={4500}
            step={20}
            value={tempK}
            onChange={(e) => setTempK(+e.target.value)}
            className="w-full accent-[var(--or)]"
          />
        </div>
      )}

      {/* Full 118-Element Periodic Grid */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px] space-y-1">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((row) => (
            <div
              key={row}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(18, minmax(0, 1fr))', gap: '3px' }}
              className={row === 8 ? 'pt-2' : ''}
            >
              {Array.from({ length: 18 }, (_, i) => i + 1).map((col) => {
                const el = periodicSlots.get(`${row}-${col}`);
                if (!el) return <div key={`empty-${row}-${col}`} />;
                const { bg } = trendColorForElement(el, trend, tempK);
                const isSel = el.z === selectedZ;
                const isCmp = compareMode && el.z === compareZ;
                const dimmedByAxis =
                  (highlightAxis === 'period' && el.period !== selectedEl.period) ||
                  (highlightAxis === 'group' && el.group !== selectedEl.group);
                const dimmedBySearch = matchedZSet !== null && !matchedZSet.has(el.z);
                const dimmed = dimmedByAxis || dimmedBySearch;

                return (
                  <button
                    key={`el-${el.z}`}
                    type="button"
                    onClick={() => handleElementClick(el.z)}
                    style={{ background: bg, opacity: dimmed ? 0.24 : 1 }}
                    title={`${el.name} (Z=${el.z}) · ${trendColorForElement(el, trend, tempK).label}`}
                    className={`flex aspect-square flex-col items-center justify-center rounded-md border text-[9px] font-bold leading-none text-[#111] transition ${
                      isSel
                        ? 'border-2 border-[#ff6b1a] ring-2 ring-[#ff6b1a]/40 scale-110 z-10'
                        : isCmp
                        ? 'border-2 border-sky-600 ring-2 ring-sky-400/50 scale-105 z-10'
                        : 'border-black/10 hover:scale-105'
                    }`}
                  >
                    <span className="text-[7px] opacity-65">{el.z}</span>
                    <span className="text-[10.5px]">{el.sym}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Upgraded Multi-Tab Element Inspector Card */}
      <div className="rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2">
          <div className="flex items-center gap-2">
            {selectedEl.cpkHex && (
              <span
                className="inline-block h-3.5 w-3.5 rounded-full border border-black/20"
                style={{ backgroundColor: selectedEl.cpkHex }}
                title={`CPK Color ${selectedEl.cpkHex}`}
              />
            )}
            <span className="font-mono text-sm font-bold text-[var(--or)]">
              {selectedEl.z} · {selectedEl.sym}
            </span>
            <span className="font-bold text-[var(--ink)]">{selectedEl.name}</span>
            <span className="rounded bg-[var(--card2)] px-1.5 py-0.5 font-mono text-[10px] capitalize text-[var(--mute)]">
              {selectedEl.catLabel}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {(
              [
                { id: 'overview', label: 'Shells & Info' },
                { id: 'ionisation', label: 'IE Series & Radii' },
                { id: 'crystalBonds', label: 'Crystal & Bonds' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setInspectorTab(st.id)}
                className={`min-h-[30px] rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap ${
                  inspectorTab === st.id ? 'slate-btn-inv' : 'chem-stage-btn'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {inspectorTab === 'overview' && (
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex flex-col items-center rounded-xl border border-[var(--line)] bg-[var(--card2)] p-1.5">
              <BohrShellMini el={selectedEl} />
              <span className="font-mono text-[10px] font-bold text-[var(--mute)] tabular-nums">
                Shells: {selectedEl.shells.join(' · ') || '—'}
              </span>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums">
                <span>
                  Mass: <strong className="text-[var(--ink)]">{selectedEl.mass} u</strong>
                </span>
                <span>
                  Phase: <strong className="text-[var(--ink)]">{selectedEl.phase}</strong>
                </span>
                <span>
                  Ox: <strong className="text-[var(--or)]">{selectedEl.oxStates}</strong>
                </span>
                <span>
                  Config: <strong className="text-[var(--ink)]">{selectedEl.config}</strong>
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--mute)]">{selectedEl.uses}</p>

              {(selectedEl.appearance || selectedEl.discoveredBy) && (
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-[var(--mute)]">
                  {selectedEl.appearance && <span>Appearance: {selectedEl.appearance}</span>}
                  {selectedEl.discoveredBy && <span>Discovered by: {selectedEl.discoveredBy}</span>}
                </div>
              )}

              {selectedEl.z <= 36 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {renderAufbauBoxes(selectedEl.z).map((sub) => (
                    <div key={sub.subshell} className="flex items-center gap-0.5">
                      <span className="mr-0.5 font-mono text-[10px] font-semibold text-[var(--mute)]">
                        {sub.subshell}
                      </span>
                      {sub.orbitals.map(([up, down], oi) => (
                        <span
                          key={oi}
                          className="inline-flex h-5 w-5 items-center justify-center rounded border border-[var(--line)] bg-[var(--card2)] font-mono text-[9px] font-bold"
                        >
                          {up ? '↑' : ''}
                          {down ? '↓' : ''}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {inspectorTab === 'ionisation' && (
          <div className="mt-2.5 space-y-2.5">
            <div>
              <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
                <span className="font-bold text-[var(--ink)]">
                  Successive Ionisation Energies (kJ/mol)
                </span>
                <span className="text-[var(--mute)]">
                  EA: {selectedEl.eaKjMol} kJ/mol · EN: {selectedEl.en ?? '—'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {selectedEl.ieSeries.map((val, idx) => {
                  const maxLog = Math.log10(Math.max(...selectedEl.ieSeries, 1000));
                  const pct = Math.max(15, Math.round((Math.log10(Math.max(val, 10)) / maxLog) * 100));
                  return (
                    <div
                      key={idx}
                      className="flex flex-col justify-between rounded-lg border border-[var(--line)] bg-[var(--card2)] p-1.5 font-mono text-[10px] tabular-nums"
                    >
                      <span className="text-[var(--mute)]">IE{idx + 1}</span>
                      <div className="my-1 h-1.5 w-full overflow-hidden rounded bg-[var(--line)]">
                        <div className="h-full bg-[var(--or)]" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-bold text-[var(--ink)]">{Math.round(val)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Atomic Radius</div>
                <div className="font-bold text-[var(--ink)]">{selectedEl.radiusPm} pm</div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Covalent Radius</div>
                <div className="font-bold text-[var(--ink)]">
                  {selectedEl.covalentPm ? `${selectedEl.covalentPm} pm` : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Van der Waals</div>
                <div className="font-bold text-[var(--ink)]">
                  {selectedEl.vdwPm ? `${selectedEl.vdwPm} pm` : '—'}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Ionic Radius</div>
                <div className="font-bold text-[var(--ink)]">
                  {selectedEl.ionicPm || '—'}
                </div>
              </div>
            </div>
          </div>
        )}

        {inspectorTab === 'crystalBonds' && (
          <div className="mt-2.5 space-y-2.5">
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Crystal Lattice</div>
                <div className="font-bold text-[var(--or)]">
                  {selectedEl.lattice ? LATTICE_NAMES[selectedEl.lattice] || selectedEl.lattice : '—'}
                </div>
                {selectedEl.latticeAng && (
                  <div className="text-[10px] text-[var(--mute)]">a = {selectedEl.latticeAng} Å</div>
                )}
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Melt / Boil (K)</div>
                <div className="font-bold text-[var(--ink)]">
                  {selectedEl.meltK ?? '—'} / {selectedEl.boilK ?? '—'}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Density · Thermal k</div>
                <div className="font-bold text-[var(--ink)]">
                  {selectedEl.density ?? '—'} · {selectedEl.thermalCond ?? '—'} W/mK
                </div>
              </div>
              <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] p-2">
                <div className="text-[10px] text-[var(--mute)]">Atomic Vol / Heat</div>
                <div className="font-bold text-[var(--ink)]">
                  {selectedEl.atomicVol ?? '—'} cm³ · {selectedEl.molarHeat ?? '—'} J
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 font-mono text-[11px] font-bold text-[var(--ink)]">
                Covalent Bond Lengths &amp; Energies with {selectedEl.sym} (mat3ra database)
              </div>
              {elementBonds.length === 0 ? (
                <div className="rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2.5 py-2 text-[11px] text-[var(--mute)]">
                  No standard diatomic covalent bond entries catalogued for {selectedEl.sym}. Try C, H, N, O, F, Cl, S, or P.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {elementBonds.map((b, bi) => {
                    const symBond = b.order === 3 ? '≡' : b.order === 2 ? '=' : '—';
                    return (
                      <div
                        key={bi}
                        className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--card2)] px-2 py-1 font-mono text-[10.5px] tabular-nums"
                      >
                        <span className="font-bold text-[var(--ink)]">
                          {b.a}
                          {symBond}
                          {b.b}
                        </span>
                        <span className="text-[var(--mute)]">
                          {b.lenAng}Å · <strong className="text-[var(--or)]">{b.energyKj} kJ</strong>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {compareMode && (
          <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-[var(--line)] pt-2 font-mono text-[11px] tabular-nums sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--or)]/30 bg-[var(--card2)] p-2">
              <div className="font-bold text-[var(--or)]">
                A: {selectedEl.sym} ({selectedEl.name})
              </div>
              <div>
                EN {selectedEl.en ?? '—'} · r={selectedEl.radiusPm}pm · IE₁={selectedEl.ieKjMol} kJ
              </div>
              <div>
                Melt {selectedEl.meltK ?? '—'}K · ρ={selectedEl.density ?? '—'} · {selectedEl.lattice || '—'}
              </div>
            </div>
            <div className="rounded-lg border border-sky-500/30 bg-[var(--card2)] p-2">
              <div className="font-bold text-sky-600">
                B: {compareEl.sym} ({compareEl.name})
              </div>
              <div>
                EN {compareEl.en ?? '—'} · r={compareEl.radiusPm}pm · IE₁={compareEl.ieKjMol} kJ
              </div>
              <div>
                Melt {compareEl.meltK ?? '—'}K · ρ={compareEl.density ?? '—'} · {compareEl.lattice || '—'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live LCD Readout */}
      <div className="chem-lcd p-3 text-center">
        <div className="text-[10px] font-semibold tracking-wider text-slate-400">
          SELECTED · {selectedEl.name.toUpperCase()} ({selectedEl.sym})
        </div>
        <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
          {activeSelVal}
        </div>
        <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
          Period {selectedEl.period} · Group {selectedEl.group} · {selectedEl.block}-block · Mass{' '}
          {selectedEl.mass} u · {selectedEl.lattice ? `${selectedEl.lattice} crystal` : selectedEl.phase}
        </div>
      </div>

      {/* Bench Action Strip */}
      <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
        <button
          type="button"
          onClick={() => setAnimPeriod((v) => !v)}
          className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
            animPeriod ? 'slate-btn-or' : 'slate-btn-inv'
          }`}
        >
          {animPeriod ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {animPeriod ? 'Pause Period' : 'Animate Period'}
        </button>
        <button
          type="button"
          onClick={() => setHighlightAxis((a) => (a === 'group' ? 'none' : 'group'))}
          className={`flex min-h-[40px] items-center gap-1 rounded-xl px-3 font-mono text-xs font-semibold ${
            highlightAxis === 'group' ? 'slate-btn-or' : 'chem-stage-btn'
          }`}
        >
          Group <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setHighlightAxis((a) => (a === 'period' ? 'none' : 'period'))}
          className={`flex min-h-[40px] items-center gap-1 rounded-xl px-3 font-mono text-xs font-semibold ${
            highlightAxis === 'period' ? 'slate-btn-or' : 'chem-stage-btn'
          }`}
        >
          Period <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setCompareMode((c) => !c)}
          className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
            compareMode ? 'slate-btn-or' : 'chem-stage-btn'
          }`}
        >
          Compare 2
        </button>
      </div>
    </div>
  );
};
