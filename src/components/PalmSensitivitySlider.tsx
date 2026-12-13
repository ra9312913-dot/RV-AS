import React from 'react';
import { Shield } from 'lucide-react';
import {
  MAX_PALM_SENSITIVITY_PX,
  MIN_PALM_SENSITIVITY_PX,
  usePalmSensitivity,
} from '../utils/stylusInput';

interface PalmSensitivitySliderProps {
  compact?: boolean;
  onChange?: (px: number) => void;
}

export const PalmSensitivitySlider: React.FC<PalmSensitivitySliderProps> = ({
  compact = false,
  onChange,
}) => {
  const [sensitivityPx, setSensitivityPx] = usePalmSensitivity();

  const handleInput = (nextPx: number) => {
    setSensitivityPx(nextPx);
    onChange?.(nextPx);
  };

  return (
    <label
      className={`flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--bg)] text-xs text-[var(--ink)] ${
        compact ? 'min-h-[36px] px-2 py-1' : 'min-h-[42px] px-2.5 py-1'
      }`}
      title={`Palm Rejection Sensitivity: ignores contacts larger than ${sensitivityPx}px (10–40px)`}
    >
      <Shield className="h-3.5 w-3.5 shrink-0 text-[var(--or)]" />
      <span className="hidden whitespace-nowrap font-medium sm:inline">
        {compact ? 'Tip Max' : 'Palm Rejection Sensitivity'}
      </span>
      <span className="whitespace-nowrap font-medium sm:hidden">Tip Max</span>
      <input
        type="range"
        aria-label="Palm Rejection Sensitivity"
        min={MIN_PALM_SENSITIVITY_PX}
        max={MAX_PALM_SENSITIVITY_PX}
        step={1}
        value={sensitivityPx}
        onChange={(e) => handleInput(Number(e.target.value))}
        className="h-1.5 w-20 cursor-pointer accent-[var(--or)] sm:w-24"
      />
      <span className="w-9 text-right font-mono text-[11px] font-semibold text-[var(--or)] tabular-nums">
        {sensitivityPx}px
      </span>
    </label>
  );
};
