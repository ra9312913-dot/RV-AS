// Typed bridge to procedural board definitions and lightweight Arduino C++ simulator.
import { BOARDS as RAW_BOARDS } from '../boards/index.js';
import { ArduinoRunner, validateSketchSyntax } from '../arduinoSim.js';
import { STUDIO_PRESETS as RAW_PRESETS } from '../arduinoCourse.js';
import type { BoardDefinition } from './RoboticsStudioViewport';

export interface StudioPresetSketch {
  id: string;
  title: string;
  focus: string;
  src: string;
}

export interface SerialEntry {
  t: number;
  text: string;
  done: boolean;
}

export interface ArduinoRunnerInstance {
  digitalOut: Uint8Array;
  pwmOut: Uint8Array;
  analogIn: Int32Array;
  digitalIn: Uint8Array;
  servoPins: Map<number, number>;
  toneState: { pin: number; freq: number; untilMs: number };
  lcd: {
    ready: boolean;
    grid: string[];
    pixels: Uint8Array;
  };
  serial: SerialEntry[];
  error: string | null;
  start: () => boolean;
  tick: (dtMs: number) => void;
}

export const STUDIO_BOARDS: BoardDefinition[] = RAW_BOARDS as unknown as BoardDefinition[];
export const STUDIO_CIRCUIT_PRESETS: StudioPresetSketch[] = RAW_PRESETS as StudioPresetSketch[];

export function createArduinoRunner(src: string): ArduinoRunnerInstance {
  return new ArduinoRunner(src) as unknown as ArduinoRunnerInstance;
}

export function checkArduinoSyntax(src: string): { ok: boolean; error?: string } {
  const res = validateSketchSyntax(src) as { ok: boolean; error?: string };
  return { ok: Boolean(res?.ok), error: res?.error };
}
