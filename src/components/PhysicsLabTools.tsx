import React, { useEffect, useState } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';

export const PhysicsLabTools: React.FC = () => {
  // 1. Digital Stopwatch with Laps
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);

  useEffect(() => {
    if (!swRunning) return;
    const t0 = performance.now() - swMs;
    const id = window.setInterval(() => {
      setSwMs(performance.now() - t0);
    }, 30);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swRunning]);

  // 2. Vernier / Screw Practice Calculator
  const [msrMm, setMsrMm] = useState(14);
  const [vsd, setVsd] = useState(6);
  const [zeMm, setZeMm] = useState(0.2);

  // 3. Digital Multimeter Ohm's Calculator
  const [volt, setVolt] = useState(4.5);
  const [ohmR, setOhmR] = useState(15);
  const currentA = volt / Math.max(0.1, ohmR);
  const powerW = volt * currentA;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {/* Stopwatch Tool */}
      <div className="slate-card flex flex-col justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--or)]">
            Timing Instrument
          </p>
          <h3 className="mt-1 text-base font-bold">Lab Stopwatch &amp; Lap Timer</h3>
          <p className="mt-1 text-xs text-[var(--mute)]">
            Time pendulum cycles, reaction intervals, or cooling curves with lap splits.
          </p>
        </div>

        <div className="chem-lcd p-4 text-center">
          <div className="font-mono text-3xl font-bold text-amber-400 tabular-nums">
            {(swMs / 1000).toFixed(2)} <span className="text-xs text-slate-400">s</span>
          </div>
          {laps.length > 0 && (
            <div className="mt-2 max-h-24 space-y-1 overflow-y-auto text-left font-mono text-[11px] text-slate-300">
              {laps.map((l, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>Lap #{laps.length - idx}</span>
                  <span>{(l / 1000).toFixed(2)} s</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSwRunning((r) => !r)}
            className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
              swRunning ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            {swRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {swRunning ? 'Pause' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => setLaps((prev) => [swMs, ...prev.slice(0, 7)])}
            className="slate-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
          >
            <Flag className="h-3.5 w-3.5" />
            Lap
          </button>
          <button
            type="button"
            onClick={() => {
              setSwRunning(false);
              setSwMs(0);
              setLaps([]);
            }}
            className="slate-btn flex min-h-[40px] items-center justify-center rounded-xl px-3 text-xs"
            aria-label="Reset stopwatch"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Vernier Scale Converter */}
      <div className="slate-card flex flex-col justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--or)]">
            Linear Metrology
          </p>
          <h3 className="mt-1 text-base font-bold">Vernier Reading Verifier</h3>
          <p className="mt-1 text-xs text-[var(--mute)]">
            Verify corrected reading with LC = 0.01 cm (0.1 mm) and signed zero error.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Main Scale (mm)</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{msrMm} mm</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              value={msrMm}
              onChange={(e) => setMsrMm(Number(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Coinciding Vernier Div</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{vsd}</span>
            </div>
            <input
              type="range"
              min={0}
              max={9}
              value={vsd}
              onChange={(e) => setVsd(Number(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Zero Error (mm)</span>
              <span className="font-mono text-[var(--or)] tabular-nums">
                {zeMm >= 0 ? '+' : ''}
                {zeMm.toFixed(1)} mm
              </span>
            </div>
            <input
              type="range"
              min={-0.6}
              max={0.6}
              step={0.1}
              value={zeMm}
              onChange={(e) => setZeMm(Number(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </label>
        </div>

        <div className="chem-lcd p-3 text-center">
          <div className="text-[10px] font-semibold tracking-wider text-slate-400">
            CORRECTED DIMENSION
          </div>
          <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {((msrMm + vsd * 0.1 - zeMm) / 10).toFixed(2)}{' '}
            <span className="text-xs text-slate-400">cm</span>
          </div>
        </div>
      </div>

      {/* Digital Multimeter */}
      <div className="slate-card flex flex-col justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--or)]">
            Circuit Diagnostics
          </p>
          <h3 className="mt-1 text-base font-bold">Digital Multimeter</h3>
          <p className="mt-1 text-xs text-[var(--mute)]">
            Test steady DC voltage, circuit resistance load, current draw &amp; Joule power.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Source Voltage (V)</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{volt.toFixed(1)} V</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={12}
              step={0.5}
              value={volt}
              onChange={(e) => setVolt(Number(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Load Resistance (Ω)</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{ohmR.toFixed(1)} Ω</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              step={1}
              value={ohmR}
              onChange={(e) => setOhmR(Number(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </label>
        </div>

        <div className="chem-lcd p-3 text-center">
          <div className="text-[10px] font-semibold tracking-wider text-slate-400">
            CURRENT &amp; POWER
          </div>
          <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {currentA.toFixed(3)} <span className="text-xs text-slate-400">A</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-300 tabular-nums">
            Dissipation: {powerW.toFixed(2)} W
          </div>
        </div>
      </div>
    </div>
  );
};
