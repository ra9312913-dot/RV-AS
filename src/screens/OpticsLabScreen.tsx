import React, { useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { RouteEntry } from '../types';
import {
  buildSubjectStub,
  exportObservationCsv,
  LAB_I18N,
  saveLabToPracticalRecords,
  type LabLocale,
} from '../utils/newLabsShared';
import {
  LabLocaleSwitcher,
  ObservationTableCard,
  VerifyResultCard,
  VivaAndNoviCard,
} from '../components/NewLabSharedUi';
import {
  LENS_PRESETS,
  MIRROR_PRESETS,
  OPTICS_VIVA,
  PRISM_MATERIALS,
} from '../utils/opticsLabData';

type OpticsTab = 'lenses' | 'prism' | 'microscope' | 'mirrors';
type WavelengthMode = 'white' | 'red' | 'yellow' | 'violet';

interface OpticsLabScreenProps {
  onNavigate?: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
}

function rndJitter(span: number, decimals = 2): number {
  return +((Math.random() * 2 - 1) * span).toFixed(decimals);
}

export const OpticsLabScreen: React.FC<OpticsLabScreenProps> = ({ onNavigate, onToast }) => {
  const [locale, setLocale] = useState<LabLocale>('en');
  const [activeTab, setActiveTab] = useState<OpticsTab>('lenses');

  // ---------- 1. LENSES STATE ----------
  const [lensPresetId, setLensPresetId] = useState<string>('convex-15');
  const [lensTrueF, setLensTrueF] = useState<number>(15.0);
  const [uLens, setULens] = useState<number>(30);
  const [screenPos, setScreenPos] = useState<number>(30);
  const [showRayDiagram, setShowRayDiagram] = useState<boolean>(true);
  const [showF2F, setShowF2F] = useState<boolean>(true);
  const [blurOn, setBlurOn] = useState<boolean>(true);
  const [hiddenFaultOn, setHiddenFaultOn] = useState<boolean>(false);
  const [faultOffsetCm, setFaultOffsetCm] = useState<number>(0);

  // ---------- 2. PRISM STATE ----------
  const [prismMatId, setPrismMatId] = useState<string>('crown');
  const [prismTrueMu, setPrismTrueMu] = useState<number>(1.52);
  const [prismApexA, setPrismApexA] = useState<number>(60);
  const [incidenceI, setIncidenceI] = useState<number>(48);
  const [waveMode, setWaveMode] = useState<WavelengthMode>('white');

  // ---------- 3. TRAVELLING MICROSCOPE STATE ----------
  const [slabTrueMu, setSlabTrueMu] = useState<number>(1.50);
  const [slabThickness] = useState<number>(1.20); // cm
  const [baseMarkPos] = useState<number>(2.150); // R1
  const [microTarget, setMicroTarget] = useState<'r1' | 'r2' | 'r3'>('r1');
  const [microScrewCm, setMicroScrewCm] = useState<number>(2.142);
  const prevDirRef = useRef<number>(0);
  const [backlashWarn, setBacklashWarn] = useState<boolean>(false);
  const [loggedMicroR, setLoggedMicroR] = useState<{ r1?: number; r2?: number; r3?: number }>({});

  // ---------- 4. MIRRORS STATE ----------
  const [mirrorPresetId, setMirrorPresetId] = useState<string>('concave-m15');
  const [mirrorTrueF, setMirrorTrueF] = useState<number>(15.0);
  const [uMirror, setUMirror] = useState<number>(30);
  const [pinVMirror, setPinVMirror] = useState<number>(28.5);
  const [showMirrorRays, setShowMirrorRays] = useState<boolean>(true);

  // ---------- SHARED OBSERVATION / VERIFY ----------
  const [rows, setRows] = useState<string[][]>([]);
  const [verifyInput, setVerifyInput] = useState<string>('');
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savingPractical, setSavingPractical] = useState<boolean>(false);

  const lensPreset = LENS_PRESETS.find((p) => p.id === lensPresetId) || LENS_PRESETS[0];
  const prismMat = PRISM_MATERIALS.find((p) => p.id === prismMatId) || PRISM_MATERIALS[0];
  const mirrorPreset = MIRROR_PRESETS.find((p) => p.id === mirrorPresetId) || MIRROR_PRESETS[0];

  const resetCurrentTab = () => {
    setRows([]);
    setVerifyInput('');
    setVerifyFeedback(null);
    if (activeTab === 'lenses') {
      const f =
        lensPreset.kind === 'combination' && lensPreset.f2
          ? +((lensPreset.baseF * lensPreset.f2) / (lensPreset.baseF + lensPreset.f2)).toFixed(1)
          : +(lensPreset.baseF + rndJitter(0.6, 1)).toFixed(1);
      setLensTrueF(f);
      const nextU = Math.abs(f) * 2;
      setULens(Math.min(55, Math.max(12, Math.round(nextU))));
      setScreenPos(Math.min(75, Math.max(12, Math.round(Math.abs(f) * 2))));
      if (hiddenFaultOn) setFaultOffsetCm(rndJitter(1.2, 1) || 0.9);
      else setFaultOffsetCm(0);
    } else if (activeTab === 'prism') {
      const mu = +(prismMat.muYellow + (prismMat.id === 'unknown' ? rndJitter(0.12, 3) : rndJitter(0.01, 3))).toFixed(3);
      setPrismTrueMu(mu);
      setIncidenceI(48);
    } else if (activeTab === 'microscope') {
      setSlabTrueMu(+(1.46 + Math.random() * 0.14).toFixed(3));
      setLoggedMicroR({});
      setMicroTarget('r1');
      setMicroScrewCm(2.142);
      setBacklashWarn(false);
    } else {
      const mf = +(mirrorPreset.baseF + rndJitter(0.6, 1)).toFixed(1);
      setMirrorTrueF(mf);
      setUMirror(30);
      setPinVMirror(28.5);
    }
    onToast('Optical bench reset with fresh calibration');
  };

  // ---------- LENS MATH ----------
  const lensIdealV = useMemo(() => {
    const f = lensTrueF;
    const uSigned = -uLens; // Cartesian convention: u < 0
    const invV = 1 / f + 1 / uSigned;
    if (Math.abs(invV) < 1e-6) return Infinity;
    return 1 / invV;
  }, [lensTrueF, uLens]);

  const lensIsReal = Number.isFinite(lensIdealV) && lensIdealV > 0;
  const lensScaleObservedV = lensIsReal ? +(screenPos + faultOffsetCm).toFixed(1) : NaN;
  const defocusDist = lensIsReal ? Math.abs(screenPos - lensIdealV) : 20;
  const sharpnessPct = lensIsReal ? Math.max(8, Math.round(100 - defocusDist * 7.5)) : 0;
  const magnification = Number.isFinite(lensIdealV) ? lensIdealV / -uLens : 0;

  // ---------- PRISM MATH ----------
  const solvePrismRay = (mu: number, iDeg: number, Adeg: number) => {
    const rad = Math.PI / 180;
    const sinR1 = Math.sin(iDeg * rad) / mu;
    const r1 = Math.asin(Math.min(1, Math.max(-1, sinR1))) / rad;
    const r2 = Adeg - r1;
    const critDeg = Math.asin(1 / mu) / rad;
    const tir = r2 >= critDeg;
    const sinE = tir ? 1 : mu * Math.sin(r2 * rad);
    const e = tir ? NaN : Math.asin(Math.min(1, Math.max(-1, sinE))) / rad;
    const delta = tir ? NaN : iDeg + e - Adeg;
    return { r1, r2, e, delta, tir, critDeg };
  };

  const activeMuForWave =
    waveMode === 'red'
      ? prismTrueMu - prismMat.dispersionSlope * 0.45
      : waveMode === 'violet'
      ? prismTrueMu + prismMat.dispersionSlope * 0.55
      : prismTrueMu;

  const prismRay = useMemo(
    () => solvePrismRay(activeMuForWave, incidenceI, prismApexA),
    [activeMuForWave, incidenceI, prismApexA]
  );

  // Theoretical i-delta curve and delta_min
  const prismCurve = useMemo(() => {
    const pts: Array<{ i: number; d: number }> = [];
    let minD = 999;
    let minI = 48;
    for (let i = 28; i <= 80; i += 2) {
      const sol = solvePrismRay(activeMuForWave, i, prismApexA);
      if (!sol.tir && Number.isFinite(sol.delta)) {
        pts.push({ i, d: sol.delta });
        if (sol.delta < minD) {
          minD = sol.delta;
          minI = i;
        }
      }
    }
    return { pts, minD, minI };
  }, [activeMuForWave, prismApexA]);

  // ---------- TRAVELLING MICROSCOPE MATH ----------
  const trueR1 = baseMarkPos;
  const trueR3 = +(baseMarkPos + slabThickness).toFixed(3);
  const trueR2 = +(trueR3 - slabThickness / slabTrueMu).toFixed(3);
  const activeTargetVal = microTarget === 'r1' ? trueR1 : microTarget === 'r2' ? trueR2 : trueR3;
  const microFocusErr = +(microScrewCm - activeTargetVal).toFixed(3);
  const microSharp = Math.abs(microFocusErr) <= 0.004;
  const msrCm = Math.floor(microScrewCm / 0.05) * 0.05;
  const vsdCount = Math.round((microScrewCm - msrCm) / 0.001);

  const nudgeMicro = (delta: number) => {
    const dir = Math.sign(delta);
    if (prevDirRef.current !== 0 && dir !== 0 && dir !== prevDirRef.current) {
      setBacklashWarn(true);
    } else {
      setBacklashWarn(false);
    }
    if (dir !== 0) prevDirRef.current = dir;
    setMicroScrewCm((v) => Math.max(0.5, Math.min(5.0, +(v + delta).toFixed(3))));
  };

  // ---------- MIRROR MATH ----------
  const mirrorIdealV = useMemo(() => {
    if (mirrorPreset.kind === 'convex') {
      // Virtual erect behind mirror
      const f = mirrorTrueF; // negative
      const u = -uMirror;
      return 1 / (1 / f - 1 / u);
    }
    if (uMirror <= mirrorTrueF + 0.8) return 110;
    return +((uMirror * mirrorTrueF) / (uMirror - mirrorTrueF)).toFixed(1);
  }, [mirrorPreset.kind, mirrorTrueF, uMirror]);

  const mirrorParallaxDiff =
    mirrorPreset.kind === 'concave' ? +(pinVMirror - mirrorIdealV).toFixed(1) : 0;
  const mirrorAligned = mirrorPreset.kind === 'concave' && Math.abs(mirrorParallaxDiff) <= 0.6;

  // ---------- RECORD & VERIFY ----------
  const tableHeaders = useMemo(() => {
    if (activeTab === 'lenses') return ['u (cm)', 'v (cm)', '1/v − 1/u', 'f (cm)'];
    if (activeTab === 'prism') return ['i (°)', 'e (°)', 'δ (°)', 'μ est.'];
    if (activeTab === 'microscope') return ['Plane', 'MSR (cm)', 'VSR×LC', 'Reading (cm)'];
    return ['u (cm)', 'v (cm)', 'm', 'f (cm)'];
  }, [activeTab]);

  const handleRecord = () => {
    if (activeTab === 'lenses') {
      if (!lensIsReal) {
        onToast('Virtual image cannot be caught on a screen; move u > f.');
        return;
      }
      if (blurOn && sharpnessPct < 82) {
        onToast('Focus screen sharply (≥ 82%) before recording!');
        return;
      }
      const vUse = lensScaleObservedV;
      const calcF = +((uLens * vUse) / (uLens + vUse)).toFixed(2);
      setRows((p) => [
        ...p,
        [
          `-${uLens.toFixed(1)}`,
          `+${vUse.toFixed(1)}`,
          `${(1 / calcF).toFixed(4)}`,
          calcF.toFixed(2),
        ],
      ]);
      onToast(`Recorded lens trial f = ${calcF} cm`);
    } else if (activeTab === 'prism') {
      if (prismRay.tir || !Number.isFinite(prismRay.delta)) {
        onToast('Total internal reflection! Increase angle i.');
        return;
      }
      const muEst =
        Math.sin(((prismApexA + prismRay.delta) * Math.PI) / 360) /
        Math.sin((prismApexA * Math.PI) / 360);
      setRows((p) => [
        ...p,
        [
          incidenceI.toFixed(1),
          prismRay.e.toFixed(1),
          prismRay.delta.toFixed(2),
          muEst.toFixed(3),
        ],
      ]);
      onToast(`Recorded i=${incidenceI}°, δ=${prismRay.delta.toFixed(1)}°`);
    } else if (activeTab === 'microscope') {
      if (!microSharp) {
        onToast('Focus crosswire sharply on target before recording!');
        return;
      }
      const label = microTarget === 'r1' ? 'R₁ (Mark)' : microTarget === 'r2' ? 'R₂ (Apparent)' : 'R₃ (Top Dust)';
      setLoggedMicroR((prev) => ({ ...prev, [microTarget]: microScrewCm }));
      setRows((p) => [
        ...p,
        [label, msrCm.toFixed(2), (vsdCount * 0.001).toFixed(3), microScrewCm.toFixed(3)],
      ]);
      onToast(`Recorded ${label} = ${microScrewCm.toFixed(3)} cm`);
    } else {
      if (mirrorPreset.kind === 'convex') {
        setRows((p) => [
          ...p,
          [`-${uMirror}`, `${mirrorIdealV.toFixed(1)} (V)`, `+${(Math.abs(mirrorIdealV) / uMirror).toFixed(2)}`, `${mirrorTrueF.toFixed(1)}`],
        ]);
        return;
      }
      if (!mirrorAligned) {
        onToast('Eliminate parallax shift in the 4× loupe before recording!');
        return;
      }
      const fCalc = +((uMirror * pinVMirror) / (uMirror + pinVMirror)).toFixed(2);
      setRows((p) => [
        ...p,
        [
          uMirror.toFixed(1),
          pinVMirror.toFixed(1),
          `-${(pinVMirror / uMirror).toFixed(2)}`,
          fCalc.toFixed(2),
        ],
      ]);
    }
  };

  const handleCheckVerify = () => {
    const val = parseFloat(verifyInput);
    if (!Number.isFinite(val)) return;
    const target =
      activeTab === 'lenses'
        ? lensTrueF
        : activeTab === 'prism'
        ? activeMuForWave
        : activeTab === 'microscope'
        ? slabTrueMu
        : mirrorTrueF;
    const errPct = (Math.abs(val - target) / Math.abs(target)) * 100;
    const ok = errPct <= 5.0;
    setVerifyFeedback({
      ok,
      msg: ok
        ? `${LAB_I18N[locale].verifyOk} True value = ${target.toFixed(2)} (${errPct.toFixed(1)}% error).`
        : `${LAB_I18N[locale].verifyRetry} Expected ≈ ${target.toFixed(2)} (your error: ${errPct.toFixed(1)}%).`,
    });
  };

  const handleSavePractical = async () => {
    setSavingPractical(true);
    try {
      await saveLabToPracticalRecords({
        subjectId: 'phy',
        title: `Optics Lab (${activeTab})`,
        aim: 'To verify ray-optics laws, focal length, minimum deviation, or refractive index.',
        apparatus: 'Optical Bench, Lens/Prism/Mirror Mounts, Travelling Microscope (LC = 0.001 cm)',
        theory: '1/v − 1/u = 1/f  ·  μ = sin((A+δm)/2)/sin(A/2)  ·  μ = real/apparent depth',
        procedure: '1. Adjust optical element & focus.\n2. Record 4–5 accurate readings.\n3. Verify calculated unknown against tolerance.',
        headers: tableHeaders,
        rows,
        calculations: `Logged ${rows.length} readings.`,
        result: verifyFeedback?.msg || `Experiment completed in Optics Lab (${activeTab}).`,
        precautions: 'Remove parallax eye error and turn micrometer screw in one direction to avoid backlash.',
      });
      onToast(LAB_I18N[locale].savedPracticalMsg);
    } finally {
      setSavingPractical(false);
    }
  };

  const handleAskNovi = () => {
    if (!onNavigate) return;
    onNavigate({
      name: 'ai',
      title: 'Novi AI',
      subject: buildSubjectStub('phy'),
      initialPrompt: `Help me with Class 12 Ray Optics (${activeTab}): explain formula, sign convention, precautions, and ask 1 CBSE practical viva question.`,
    });
  };

  // Lens coordinates in SVG 600x255
  const LENS_X = 250;
  const PX_PER_CM = 4.0;
  const objX = Math.max(25, LENS_X - uLens * PX_PER_CM);
  const scrX = Math.min(570, LENS_X + screenPos * PX_PER_CM);
  const imgIdealX = LENS_X + lensIdealV * PX_PER_CM;
  const objH = 44;
  const imgH = Number.isFinite(lensIdealV) ? Math.min(96, objH * Math.abs(magnification)) : 44;
  const blurRadius = blurOn ? Math.min(7, defocusDist * 0.45) : 0;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--mute)]">
          <span className="font-mono font-bold text-[var(--or)]">Lab 03</span>
          <span className="mx-1.5">·</span>
          <span>Class 12</span>
          <span className="mx-1.5">·</span>
          <span>Ray Optics</span>
        </div>
        <LabLocaleSwitcher locale={locale} onChange={setLocale} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--ink)]">
            {activeTab === 'lenses'
              ? 'Convex & Concave Lens: Focal Length by u–v Method'
              : activeTab === 'prism'
              ? 'Prism Spectrometer: i–δ Deviation Curve & Refractive Index'
              : activeTab === 'microscope'
              ? 'Travelling Microscope: Apparent Depth & Vernier Precision'
              : 'Spherical Mirrors: u–v Method & 4× Parallax Alignment'}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--mute)]">
            Adjust object positions, inspect optical focus or prism rays, record readings, and verify within ±5% error.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--ink)]">
          {activeTab === 'lenses'
            ? '1/v − 1/u = 1/f'
            : activeTab === 'prism'
            ? 'μ = sin((A+δm)/2) / sin(A/2)'
            : activeTab === 'microscope'
            ? 'μ = Real Depth / Apparent Depth'
            : '1/v + 1/u = 1/f'}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'lenses', label: 'Lenses (u–v)' },
            { id: 'prism', label: 'Prism (i–δ)' },
            { id: 'microscope', label: 'Travelling Microscope' },
            { id: 'mirrors', label: 'Mirrors' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setVerifyFeedback(null);
            }}
            className={`min-h-[40px] rounded-full px-4 text-xs font-semibold transition whitespace-nowrap ${
              activeTab === tab.id ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Workbench */}
      <div className="grid gap-4 lg:grid-cols-[1.18fr_1fr]">
        {/* LEFT APPARATUS STAGE */}
        <div className="chem-stage flex flex-col justify-between gap-4 p-5">
          {activeTab === 'lenses' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={lensPresetId}
                  onChange={(e) => {
                    const p = LENS_PRESETS.find((x) => x.id === e.target.value) || LENS_PRESETS[0];
                    setLensPresetId(p.id);
                    const f =
                      p.kind === 'combination' && p.f2
                        ? +((p.baseF * p.f2) / (p.baseF + p.f2)).toFixed(1)
                        : p.baseF;
                    setLensTrueF(f);
                    setScreenPos(Math.min(75, Math.max(15, Math.abs(f) * 2)));
                  }}
                  className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
                >
                  {LENS_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const next = !hiddenFaultOn;
                    setHiddenFaultOn(next);
                    setFaultOffsetCm(next ? 1.1 : 0);
                    onToast(next ? 'Hidden zero-error fault injected (+1.1 cm)' : 'Bench zero-error calibrated');
                  }}
                  className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                    hiddenFaultOn ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  {hiddenFaultOn ? 'Fault Active' : 'Fault Mode'}
                </button>
                <button
                  type="button"
                  onClick={resetCurrentTab}
                  className="chem-stage-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {LAB_I18N[locale].reset}
                </button>
              </div>

              {/* Optical Bench SVG */}
              <svg viewBox="0 0 600 250" className="w-full select-none rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]">
                <defs>
                  <filter id="imgDefocus">
                    <feGaussianBlur stdDeviation={blurRadius.toFixed(1)} />
                  </filter>
                </defs>
                {/* Principal Axis */}
                <line x1="12" y1="125" x2="588" y2="125" stroke="#94a3b8" strokeDasharray="4 3" strokeWidth="1.2" />

                {/* F and 2F markers */}
                {showF2F && (
                  <g fill="var(--mute)" fontSize="10" fontWeight="700" textAnchor="middle">
                    <circle cx={LENS_X - Math.abs(lensTrueF) * PX_PER_CM} cy="125" r="3" fill="#ff6b1a" />
                    <text x={LENS_X - Math.abs(lensTrueF) * PX_PER_CM} y="142">F</text>
                    <circle cx={LENS_X + Math.abs(lensTrueF) * PX_PER_CM} cy="125" r="3" fill="#ff6b1a" />
                    <text x={LENS_X + Math.abs(lensTrueF) * PX_PER_CM} y="142">F</text>
                    <text x={LENS_X - Math.abs(lensTrueF) * 2 * PX_PER_CM} y="142">2F</text>
                    <text x={LENS_X + Math.abs(lensTrueF) * 2 * PX_PER_CM} y="142">2F</text>
                  </g>
                )}

                {/* Lens Symbol */}
                {lensTrueF > 0 ? (
                  <ellipse cx={LENS_X} cy="125" rx="9" ry="70" fill="rgba(56,189,248,0.28)" stroke="#0284c7" strokeWidth="2.2" />
                ) : (
                  <path
                    d={`M ${LENS_X - 10},55 Q ${LENS_X},125 ${LENS_X - 10},195 L ${LENS_X + 10},195 Q ${LENS_X},125 ${LENS_X + 10},55 Z`}
                    fill="rgba(56,189,248,0.28)"
                    stroke="#0284c7"
                    strokeWidth="2"
                  />
                )}

                {/* Object Arrow */}
                <line x1={objX} y1="125" x2={objX} y2={125 - objH} stroke="#ff6b1a" strokeWidth="4" />
                <polygon points={`${objX},${125 - objH - 6} ${objX - 5},${125 - objH + 3} ${objX + 5},${125 - objH + 3}`} fill="#ff6b1a" />

                {/* Ray Diagram */}
                {showRayDiagram && lensIsReal && imgIdealX < 620 && (
                  <g stroke="rgba(255,107,26,0.55)" strokeWidth="1.4" fill="none">
                    <line x1={objX} y1={125 - objH} x2={LENS_X} y2={125 - objH} />
                    <line x1={LENS_X} y1={125 - objH} x2={imgIdealX} y2={125 + imgH} />
                    <line x1={objX} y1={125 - objH} x2={imgIdealX} y2={125 + imgH} />
                  </g>
                )}

                {/* Movable Screen & Projected Image (blurred if out of focus!) */}
                <rect x={scrX - 2} y="38" width="6" height="174" rx="2" fill="#475569" />
                {lensIsReal && (
                  <line
                    x1={scrX - 4}
                    y1="125"
                    x2={scrX - 4}
                    y2={125 + imgH}
                    stroke="#16a34a"
                    strokeWidth="4"
                    filter={blurRadius > 0.3 ? 'url(#imgDefocus)' : undefined}
                  />
                )}
              </svg>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between font-mono text-xs">
                    <span>Object distance u</span>
                    <span className="font-bold text-[var(--or)]">{uLens} cm</span>
                  </div>
                  <input type="range" min={8} max={60} step={1} value={uLens} onChange={(e) => setULens(+e.target.value)} className="w-full accent-[var(--or)]" />
                </div>
                <div>
                  <div className="flex justify-between font-mono text-xs">
                    <span>Screen position v</span>
                    <span className="font-bold text-[var(--or)]">{screenPos.toFixed(1)} cm</span>
                  </div>
                  <input type="range" min={10} max={90} step={0.5} value={screenPos} onChange={(e) => setScreenPos(+e.target.value)} className="w-full accent-[var(--or)]" />
                </div>
              </div>

              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  IMAGE READOUT {hiddenFaultOn ? '· CHECK ZERO OFFSET!' : ''}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                  {lensIsReal ? `${lensScaleObservedV.toFixed(1)} cm` : 'Virtual / ∞'}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-300">
                  {lensIsReal
                    ? `Real · Inverted · m = ${magnification.toFixed(2)} · Focus Sharpness ${sharpnessPct}%`
                    : `Virtual · Erect · Cannot be caught on screen`}
                </div>
              </div>

              <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
                <button
                  type="button"
                  onClick={() => {
                    if (lensIsReal) {
                      setScreenPos(+Math.min(90, Math.max(10, lensIdealV)).toFixed(1));
                      onToast('Screen focused cleanly on sharp image!');
                    }
                  }}
                  className="slate-btn-inv min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                >
                  Auto-Focus Screen
                </button>
                {[20, 25, 30, 40].map((uVal) => (
                  <button
                    key={uVal}
                    type="button"
                    onClick={() => setULens(uVal)}
                    className={`min-h-[40px] rounded-xl px-2.5 font-mono text-xs font-semibold ${
                      uLens === uVal ? 'slate-btn-or' : 'chem-stage-btn'
                    }`}
                  >
                    u={uVal}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowRayDiagram((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-2.5 text-xs font-semibold ${showRayDiagram ? 'slate-btn-or' : 'chem-stage-btn'}`}
                >
                  Rays
                </button>
                <button
                  type="button"
                  onClick={() => setShowF2F((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-2.5 text-xs font-semibold ${showF2F ? 'slate-btn-or' : 'chem-stage-btn'}`}
                >
                  F, 2F
                </button>
                <button
                  type="button"
                  onClick={() => setBlurOn((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-2.5 text-xs font-semibold ${blurOn ? 'slate-btn-or' : 'chem-stage-btn'}`}
                >
                  Blur {blurOn ? 'ON' : 'OFF'}
                </button>
              </div>
            </>
          )}

          {activeTab === 'prism' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={prismMatId}
                  onChange={(e) => {
                    const p = PRISM_MATERIALS.find((x) => x.id === e.target.value) || PRISM_MATERIALS[0];
                    setPrismMatId(p.id);
                    setPrismTrueMu(p.muYellow);
                  }}
                  className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
                >
                  {PRISM_MATERIALS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={resetCurrentTab}
                  className="chem-stage-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {LAB_I18N[locale].reset}
                </button>
              </div>

              <svg viewBox="0 0 600 245" className="w-full select-none rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]">
                {/* Equilateral Prism */}
                <polygon points="300,34 212,202 388,202" fill="rgba(56,189,248,0.18)" stroke="#0284c7" strokeWidth="2.4" />
                <text x="300" y="220" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="var(--mute)">
                  A = {prismApexA}° · Critical Angle θc = {prismRay.critDeg.toFixed(1)}°
                </text>

                {/* Incident Ray hitting left face */}
                {(() => {
                  const rad = Math.PI / 180;
                  const hitX = 256;
                  const hitY = 118;
                  const incAng = (180 - 30 - incidenceI) * rad;
                  const startX = hitX + Math.cos(incAng) * 145;
                  const startY = hitY - Math.sin(incAng) * 145;
                  const exitX = 344;
                  const exitY = 118 + Math.tan((prismRay.r1 - prismApexA / 2) * rad) * 44;

                  if (waveMode === 'white' && !prismRay.tir) {
                    const bands = [
                      { color: '#dc2626', off: -4 },
                      { color: '#f97316', off: -1 },
                      { color: '#eab308', off: 2 },
                      { color: '#16a34a', off: 5 },
                      { color: '#2563eb', off: 8 },
                      { color: '#7c3aed', off: 11 },
                    ];
                    return (
                      <g>
                        <line x1={startX} y1={startY} x2={hitX} y2={hitY} stroke="#111" strokeWidth="3" />
                        {bands.map((b, idx) => (
                          <g key={idx}>
                            <line x1={hitX} y1={hitY} x2={exitX} y2={exitY + b.off * 0.45} stroke={b.color} strokeWidth="1.6" />
                            <line x1={exitX} y1={exitY + b.off * 0.45} x2="545" y2={exitY + 34 + b.off * 3.1} stroke={b.color} strokeWidth="2" />
                          </g>
                        ))}
                        <rect x="546" y="65" width="8" height="145" rx="2" fill="#334155" />
                      </g>
                    );
                  }

                  const rayColor =
                    waveMode === 'red' ? '#dc2626' : waveMode === 'violet' ? '#7c3aed' : '#f59e0b';
                  return (
                    <g>
                      <line x1={startX} y1={startY} x2={hitX} y2={hitY} stroke={rayColor} strokeWidth="2.8" />
                      {prismRay.tir ? (
                        <>
                          <line x1={hitX} y1={hitY} x2={exitX} y2={exitY} stroke={rayColor} strokeWidth="2.4" />
                          <line x1={exitX} y1={exitY} x2="295" y2="200" stroke="#ef4444" strokeDasharray="4 3" strokeWidth="2.4" />
                          <text x="455" y="120" fontSize="12" fontWeight="700" fill="#dc2626">
                            TOTAL INTERNAL REFLECTION
                          </text>
                        </>
                      ) : (
                        <>
                          <line x1={hitX} y1={hitY} x2={exitX} y2={exitY} stroke={rayColor} strokeWidth="2.4" />
                          <line
                            x1={exitX}
                            y1={exitY}
                            x2={exitX + 165}
                            y2={exitY + Math.tan((prismRay.delta - 15) * rad) * 145}
                            stroke={rayColor}
                            strokeWidth="2.8"
                          />
                        </>
                      )}
                    </g>
                  );
                })()}
              </svg>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between font-mono text-xs">
                    <span>Incidence Angle i</span>
                    <span className="font-bold text-[var(--or)]">{incidenceI}°</span>
                  </div>
                  <input type="range" min={25} max={82} step={1} value={incidenceI} onChange={(e) => setIncidenceI(+e.target.value)} className="w-full accent-[var(--or)]" />
                </div>
                <div>
                  <div className="flex justify-between font-mono text-xs">
                    <span>Prism Apex Angle A</span>
                    <span className="font-bold text-[var(--or)]">{prismApexA}°</span>
                  </div>
                  <input type="range" min={45} max={75} step={1} value={prismApexA} onChange={(e) => setPrismApexA(+e.target.value)} className="w-full accent-[var(--or)]" />
                </div>
              </div>

              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  ANGLE OF DEVIATION δ = i + e − A
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                  {prismRay.tir ? 'TIR (No Emergence)' : `${prismRay.delta.toFixed(2)}°`}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-300">
                  r₁ = {prismRay.r1.toFixed(1)}° · r₂ = {prismRay.r2.toFixed(1)}° ·{' '}
                  {prismRay.tir ? 'r₂ > θc' : `e = ${prismRay.e.toFixed(1)}° · δmin ≈ ${prismCurve.minD.toFixed(2)}° at i=${prismCurve.minI}°`}
                </div>
              </div>

              <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
                <button
                  type="button"
                  onClick={() => setIncidenceI(prismCurve.minI)}
                  className="slate-btn-inv min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                >
                  Find Minimum Deviation (δm)
                </button>
                {(
                  [
                    { id: 'white', label: 'White (VIBGYOR)' },
                    { id: 'red', label: 'Red 656nm' },
                    { id: 'yellow', label: 'Yellow 589nm' },
                    { id: 'violet', label: 'Violet 405nm' },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWaveMode(w.id)}
                    className={`min-h-[40px] rounded-xl px-2.5 font-mono text-xs font-semibold ${
                      waveMode === w.id ? 'slate-btn-or' : 'chem-stage-btn'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {activeTab === 'microscope' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'r1', label: 'R₁: Ink Mark Only' },
                      { id: 'r2', label: 'R₂: Through Glass Slab' },
                      { id: 'r3', label: 'R₃: Lycopodium Top' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setMicroTarget(t.id)}
                      className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
                        microTarget === t.id ? 'slate-btn-inv' : 'chem-stage-btn'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={resetCurrentTab}
                  className="chem-stage-btn flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              <div className="grid items-center gap-4 sm:grid-cols-2">
                {/* Crosswire Eyepiece 4x Focus View */}
                <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-3">
                  <span className="mb-1.5 font-mono text-[10px] font-bold text-[var(--mute)]">
                    EYEPIECE CROSSWIRE (LC = 0.001 cm)
                  </span>
                  <svg viewBox="0 0 120 120" className="h-[120px] w-[120px] rounded-full border-2 border-[#334155] bg-[#f8fafc]">
                    <defs>
                      <filter id="microBlur">
                        <feGaussianBlur stdDeviation={Math.min(4.5, Math.abs(microFocusErr) * 90).toFixed(1)} />
                      </filter>
                    </defs>
                    <g filter={!microSharp ? 'url(#microBlur)' : undefined}>
                      {microTarget === 'r3' ? (
                        <g fill="#d97706">
                          <circle cx="48" cy="58" r="3" />
                          <circle cx="64" cy="64" r="2.5" />
                          <circle cx="56" cy="52" r="2.8" />
                        </g>
                      ) : (
                        <path d="M 42 75 L 78 45 M 42 45 L 78 75" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
                      )}
                    </g>
                    <line x1="60" y1="6" x2="60" y2="114" stroke="#ef4444" strokeWidth="1" />
                    <line x1="6" y1="60" x2="114" y2="60" stroke="#ef4444" strokeWidth="1" />
                  </svg>
                  <span className={`mt-1.5 font-mono text-[11px] font-bold ${microSharp ? 'text-[var(--ok)]' : 'text-[var(--or)]'}`}>
                    {microSharp ? 'CRISP FOCUS!' : `Defocus Δ = ${microFocusErr.toFixed(3)} cm`}
                  </span>
                </div>

                {/* 4x Vernier Coincidence Scale Loupe */}
                <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-3">
                  <span className="mb-1.5 font-mono text-[10px] font-bold text-[var(--mute)]">
                    VERNIER SCALE LOUPE (4×)
                  </span>
                  <svg viewBox="0 0 180 100" className="h-[100px] w-full rounded-xl border border-[var(--line)] bg-[#f8fafc]">
                    <line x1="12" y1="45" x2="168" y2="45" stroke="#334155" strokeWidth="1.5" />
                    {Array.from({ length: 11 }, (_, i) => (
                      <g key={i}>
                        <line x1={22 + i * 14} y1="26" x2={22 + i * 14} y2="45" stroke="#334155" strokeWidth={i % 5 === 0 ? 1.8 : 1} />
                        <line x1={22 + i * 13.7 + (vsdCount % 10) * 0.3} y1="45" x2={22 + i * 13.7 + (vsdCount % 10) * 0.3} y2="64" stroke="#ff6b1a" strokeWidth="1.2" />
                      </g>
                    ))}
                    <text x="90" y="84" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1e293b" className="font-mono">
                      MSR={msrCm.toFixed(2)} + VSR={vsdCount}×0.001
                    </text>
                  </svg>
                  {backlashWarn && (
                    <span className="mt-1.5 font-mono text-[10.5px] font-bold text-[var(--danger)]">
                      Backlash Warning: screw reversed!
                    </span>
                  )}
                </div>
              </div>

              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  MICROMETER HEIGHT READING
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                  {microScrewCm.toFixed(3)} cm
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-300">
                  R₁={loggedMicroR.r1?.toFixed(3) ?? '—'} · R₂={loggedMicroR.r2?.toFixed(3) ?? '—'} · R₃={loggedMicroR.r3?.toFixed(3) ?? '—'}
                </div>
              </div>

              <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
                <button
                  type="button"
                  onClick={() => setMicroScrewCm(activeTargetVal)}
                  className="slate-btn-inv min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                >
                  Focus Sharp on {microTarget.toUpperCase()}
                </button>
                {[-0.02, -0.002, 0.002, 0.02].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => nudgeMicro(d)}
                    className="chem-stage-btn min-h-[40px] rounded-xl px-2.5 font-mono text-xs font-semibold"
                  >
                    {d > 0 ? `+${d}` : d}
                  </button>
                ))}
              </div>
            </>
          )}

          {activeTab === 'mirrors' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={mirrorPresetId}
                  onChange={(e) => {
                    const p = MIRROR_PRESETS.find((x) => x.id === e.target.value) || MIRROR_PRESETS[0];
                    setMirrorPresetId(p.id);
                    setMirrorTrueF(p.baseF);
                  }}
                  className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
                >
                  {MIRROR_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <button type="button" onClick={resetCurrentTab} className="chem-stage-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold">
                  <RotateCcw className="h-3.5 w-3.5" />
                  {LAB_I18N[locale].reset}
                </button>
              </div>

              <div className="grid items-center gap-3 sm:grid-cols-[1fr_140px]">
                <svg viewBox="0 0 320 185" className="w-full select-none rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]">
                  <line x1="12" y1="90" x2="305" y2="90" stroke="#94a3b8" strokeDasharray="4 3" />
                  <path
                    d={mirrorPreset.kind === 'concave' ? 'M 270 30 Q 288 90 270 150' : 'M 276 30 Q 258 90 276 150'}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth="4"
                  />
                  {(() => {
                    const mx = 272;
                    const ox = Math.max(24, mx - uMirror * 3.1);
                    const vx = mirrorPreset.kind === 'concave' ? Math.max(24, mx - pinVMirror * 3.1) : Math.min(308, mx + Math.abs(mirrorIdealV) * 2.5);
                    return (
                      <g>
                        <line x1={ox} y1="150" x2={ox} y2="56" stroke="#ff6b1a" strokeWidth="3" />
                        {showMirrorRays && mirrorPreset.kind === 'concave' && (
                          <g stroke="#f59e0b" strokeWidth="1.2">
                            <line x1={ox} y1="56" x2={mx} y2="56" />
                            <line x1={mx} y1="56" x2={vx} y2="118" />
                          </g>
                        )}
                        <line x1={vx} y1="150" x2={vx} y2="90" stroke="#0284c7" strokeWidth="2.4" />
                        <circle cx={vx} cy="118" r="3.5" fill={mirrorAligned ? '#16a34a' : '#ef4444'} />
                      </g>
                    );
                  })()}
                </svg>

                {/* 4x Parallax Loupe */}
                <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5">
                  <span className="mb-1 font-mono text-[9.5px] font-bold text-[var(--mute)]">PARALLAX 4×</span>
                  <svg viewBox="0 0 100 100" className="h-[96px] w-[96px] rounded-full border-2 border-[#334155] bg-[#f8fafc]">
                    <line x1="12" y1="50" x2="88" y2="50" stroke="#cbd5e1" strokeDasharray="3 2" />
                    <line
                      x1={50 + Math.max(-22, Math.min(22, mirrorParallaxDiff * 2.4))}
                      y1="10"
                      x2={50 + Math.max(-22, Math.min(22, mirrorParallaxDiff * 2.4))}
                      y2="50"
                      stroke="#ef4444"
                      strokeWidth="3"
                    />
                    <line x1="50" y1="50" x2="50" y2="90" stroke="#0f172a" strokeWidth="3" />
                  </svg>
                  <span className={`mt-1 font-mono text-[10px] font-bold ${mirrorAligned ? 'text-[var(--ok)]' : 'text-[var(--or)]'}`}>
                    {mirrorPreset.kind === 'convex' ? 'Virtual Erect' : mirrorAligned ? 'ZERO PARALLAX' : `Shift ${mirrorParallaxDiff} cm`}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between font-mono text-xs">
                    <span>Object Pin u</span>
                    <span className="font-bold text-[var(--or)]">{uMirror} cm</span>
                  </div>
                  <input type="range" min={18} max={60} step={1} value={uMirror} onChange={(e) => setUMirror(+e.target.value)} className="w-full accent-[var(--or)]" />
                </div>
                {mirrorPreset.kind === 'concave' && (
                  <div>
                    <div className="flex justify-between font-mono text-xs">
                      <span>Image Pin v</span>
                      <span className="font-bold text-[var(--or)]">{pinVMirror.toFixed(1)} cm</span>
                    </div>
                    <input type="range" min={12} max={85} step={0.5} value={pinVMirror} onChange={(e) => setPinVMirror(+e.target.value)} className="w-full accent-[var(--or)]" />
                  </div>
                )}
              </div>

              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">MIRROR BENCH</div>
                <div className="mt-0.5 font-mono text-xl font-bold text-amber-400 tabular-nums">
                  u = {uMirror} cm · v = {mirrorPreset.kind === 'concave' ? pinVMirror.toFixed(1) : mirrorIdealV.toFixed(1)} cm
                </div>
              </div>

              <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
                {mirrorPreset.kind === 'concave' && (
                  <button
                    type="button"
                    onClick={() => setPinVMirror(Math.min(85, Math.max(12, mirrorIdealV)))}
                    className="slate-btn-inv min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                  >
                    Align Zero Parallax
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowMirrorRays((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${showMirrorRays ? 'slate-btn-or' : 'chem-stage-btn'}`}
                >
                  Ray Diagram
                </button>
              </div>
            </>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div className="flex flex-col gap-4">
          <ObservationTableCard
            locale={locale}
            note={
              activeTab === 'lenses'
                ? 'Record 5 sharp (u, v) pairs with Blur ON.'
                : activeTab === 'prism'
                ? 'Vary incidence i from 30° to 70° to plot i–δ.'
                : activeTab === 'microscope'
                ? 'Record focused R₁, R₂, R₃ values to compute μ.'
                : 'Align zero parallax in 4× loupe, then record.'
            }
            headers={tableHeaders}
            rows={rows}
            onRecord={handleRecord}
            onUndo={() => setRows((p) => p.slice(0, -1))}
            onClear={() => setRows([])}
            onExportCsv={() => exportObservationCsv(`optics-lab-${activeTab}.csv`, tableHeaders, rows)}
            onSavePractical={handleSavePractical}
            savingPractical={savingPractical}
          >
            {/* Auto-plotted Mini 1/u vs 1/v or i-delta Graph */}
            {rows.length > 0 && (activeTab === 'lenses' || activeTab === 'prism') && (
              <div className="slate-subcard p-2.5">
                <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--mute)]">
                  <span>{activeTab === 'lenses' ? '1/v vs 1/u LINEARITY PLOT' : 'i vs δ DEVIATION CURVE'}</span>
                  <span className="font-mono text-[var(--or)]">
                    {activeTab === 'prism' ? `δmin ≈ ${prismCurve.minD.toFixed(1)}°` : 'Linear Intercept = 1/f'}
                  </span>
                </div>
                <svg viewBox="0 0 260 90" className="h-[84px] w-full">
                  <line x1="28" y1="76" x2="245" y2="76" stroke="var(--mute)" strokeWidth="1" />
                  <line x1="28" y1="10" x2="28" y2="76" stroke="var(--mute)" strokeWidth="1" />
                  {activeTab === 'prism' && (
                    <>
                      <path
                        d={prismCurve.pts
                          .map((pt, idx) => {
                            const x = 28 + ((pt.i - 25) / 58) * 210;
                            const y = 76 - Math.min(1, Math.max(0, (pt.d - 30) / 35)) * 60;
                            return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
                          })
                          .join(' ')}
                        fill="none"
                        stroke="rgba(255,107,26,0.4)"
                        strokeWidth="1.5"
                      />
                      {rows.map((r, idx) => {
                        const iv = parseFloat(r[0]);
                        const dv = parseFloat(r[2]);
                        if (!Number.isFinite(iv) || !Number.isFinite(dv)) return null;
                        const x = 28 + ((iv - 25) / 58) * 210;
                        const y = 76 - Math.min(1, Math.max(0, (dv - 30) / 35)) * 60;
                        return <circle key={idx} cx={x} cy={y} r="3.5" fill="var(--or)" />;
                      })}
                    </>
                  )}
                  {activeTab === 'lenses' &&
                    rows.map((r, idx) => {
                      const uAbs = Math.abs(parseFloat(r[0]));
                      const vAbs = Math.abs(parseFloat(r[1]));
                      if (!Number.isFinite(uAbs) || !Number.isFinite(vAbs)) return null;
                      const x = 28 + Math.min(1, (1 / uAbs) / 0.1) * 210;
                      const y = 76 - Math.min(1, (1 / vAbs) / 0.1) * 60;
                      return <circle key={idx} cx={x} cy={y} r="3.5" fill="var(--or)" />;
                    })}
                </svg>
              </div>
            )}
          </ObservationTableCard>

          <VerifyResultCard
            locale={locale}
            title={
              activeTab === 'lenses'
                ? 'Verify Focal Length f (cm)'
                : activeTab === 'prism'
                ? 'Verify Refractive Index μ'
                : activeTab === 'microscope'
                ? 'Verify Slab Refractive Index μ'
                : 'Verify Mirror Focal Length f (cm)'
            }
            placeholder={
              activeTab === 'lenses' || activeTab === 'mirrors'
                ? 'Enter mean f (cm)'
                : 'Enter calculated μ (e.g. 1.52)'
            }
            unit={activeTab === 'lenses' || activeTab === 'mirrors' ? 'cm' : undefined}
            formulaHint={
              activeTab === 'lenses'
                ? '1/v − 1/u = 1/f (with u negative) ⇒ in magnitudes f = (u·v)/(u+v)'
                : activeTab === 'prism'
                ? 'μ = sin((A + δm)/2) / sin(A/2)'
                : activeTab === 'microscope'
                ? 'μ = Real Thickness (R₃ − R₁) / Apparent Thickness (R₃ − R₂)'
                : '1/v + 1/u = 1/f ⇒ in magnitudes f = (u·v)/(u+v)'
            }
            value={verifyInput}
            onChange={setVerifyInput}
            onCheck={handleCheckVerify}
            feedback={verifyFeedback}
          />

          <VivaAndNoviCard
            locale={locale}
            vivaItems={OPTICS_VIVA[activeTab]}
            onAskNovi={handleAskNovi}
          />
        </div>
      </div>
    </div>
  );
};
