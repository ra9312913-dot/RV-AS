import { useEffect, useState } from 'react';

export interface StylusClassifierInput {
  pointerId?: number;
  pointerType?: string;
  width?: number;
  height?: number;
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  tangentialPressure?: number;
  twist?: number;
  buttons?: number;
  button?: number;
}

export interface StylusGuardState {
  activePointers: Set<number>;
  activePointerId: number | null;
  activePointerKind: 'pen' | 'touch' | 'mouse' | null;
  lastPenAt: number;
  lastDrawAt: number;
  seenHardwarePen: boolean;
}

export const MIN_PALM_SENSITIVITY_PX = 10;
export const MAX_PALM_SENSITIVITY_PX = 40;
export const DEFAULT_PALM_SENSITIVITY_PX = 20;

const PALM_SENSITIVITY_STORAGE_KEY = 'study_palm_sensitivity_px';
const PEN_PALM_WINDOW_MS = 1400;
const STALE_PEN_LOCK_MS = 3200;

let globalLastPenAt = 0;
let globalSeenHardwarePen = false;
let globalNativeStylusUntil = 0;
let globalNativeTool: 'pen' | 'eraser' | null = null;
let monitorInstalled = false;

function clampSensitivity(px: number): number {
  if (!Number.isFinite(px)) return DEFAULT_PALM_SENSITIVITY_PX;
  return Math.max(MIN_PALM_SENSITIVITY_PX, Math.min(MAX_PALM_SENSITIVITY_PX, Math.round(px)));
}

function readStoredSensitivity(): number {
  if (typeof window === 'undefined') return DEFAULT_PALM_SENSITIVITY_PX;
  try {
    const raw = window.localStorage.getItem(PALM_SENSITIVITY_STORAGE_KEY);
    if (!raw) return DEFAULT_PALM_SENSITIVITY_PX;
    return clampSensitivity(Number(raw));
  } catch {
    return DEFAULT_PALM_SENSITIVITY_PX;
  }
}

let globalPalmSensitivityPx = readStoredSensitivity();
const sensitivityListeners = new Set<(px: number) => void>();

export function getPalmSensitivityPx(): number {
  return globalPalmSensitivityPx;
}

export function setPalmSensitivityPx(px: number): number {
  const clamped = clampSensitivity(px);
  if (clamped === globalPalmSensitivityPx) return clamped;
  globalPalmSensitivityPx = clamped;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PALM_SENSITIVITY_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage failures
    }
  }
  for (const listener of sensitivityListeners) {
    listener(clamped);
  }
  return clamped;
}

export function subscribePalmSensitivity(listener: (px: number) => void): () => void {
  sensitivityListeners.add(listener);
  return () => {
    sensitivityListeners.delete(listener);
  };
}

export function usePalmSensitivity(): [number, (px: number) => void] {
  const [value, setValue] = useState<number>(() => getPalmSensitivityPx());

  useEffect(() => {
    setValue(getPalmSensitivityPx());
    return subscribePalmSensitivity((next) => setValue(next));
  }, []);

  return [value, setPalmSensitivityPx];
}

export function createStylusGuardState(): StylusGuardState {
  return {
    activePointers: new Set<number>(),
    activePointerId: null,
    activePointerKind: null,
    lastPenAt: globalLastPenAt,
    lastDrawAt: 0,
    seenHardwarePen: globalSeenHardwarePen,
  };
}

export function isHardwareStylusEvent(
  e: StylusClassifierInput,
  now = Date.now()
): boolean {
  const pt = (e.pointerType || '').toLowerCase();
  if (pt === 'pen' || pt === 'stylus') return true;
  if (
    Math.abs(e.tiltX || 0) > 0 ||
    Math.abs(e.tiltY || 0) > 0 ||
    Math.abs(e.tangentialPressure || 0) > 0 ||
    Math.abs(e.twist || 0) > 0
  ) {
    return true;
  }
  // Native Android WebView bridge detected MotionEvent.TOOL_TYPE_STYLUS / TOOL_TYPE_ERASER
  // even if an older OEM WebView labeled the PointerEvent as 'touch' or ''
  if ((pt === 'touch' || pt === '') && now <= globalNativeStylusUntil) {
    return true;
  }
  return false;
}

/**
 * Rule 1 — Smart Touch-Size Contact Filter:
 * Rejects any pointer contact whose width or height exceeds the configured
 * Palm Rejection Sensitivity threshold (default 20px, range 10px–40px).
 */
export function isContactOversized(
  e: StylusClassifierInput,
  maxTipSize = getPalmSensitivityPx()
): boolean {
  const w = typeof e.width === 'number' && Number.isFinite(e.width) ? e.width : 0;
  const h = typeof e.height === 'number' && Number.isFinite(e.height) ? e.height : 0;
  return w > maxTipSize || h > maxTipSize;
}

/**
 * Detects fine-tip / passive-capacitive styluses whose drivers emit pointerType='touch'
 * with pinpoint tip geometry or analog pressure within the allowed tip threshold.
 */
export function isFineCapacitiveStylusEvent(
  e: StylusClassifierInput,
  maxTipSize = getPalmSensitivityPx()
): boolean {
  if (isContactOversized(e, maxTipSize)) return false;
  const pt = (e.pointerType || '').toLowerCase();
  if (pt !== 'touch') return false;
  const w = e.width || 0;
  const h = e.height || 0;
  const fineCeiling = Math.min(12, maxTipSize);
  if (w > 1 && w <= fineCeiling && h > 1 && h <= fineCeiling) {
    return true;
  }
  const p = e.pressure;
  if (
    typeof p === 'number' &&
    p > 0 &&
    Math.abs(p - 0.5) > 0.02 &&
    p < 0.99 &&
    w <= maxTipSize &&
    h <= maxTipSize
  ) {
    return true;
  }
  return false;
}

export function isPalmTouchEvent(
  e: StylusClassifierInput,
  maxTipSize = getPalmSensitivityPx()
): boolean {
  const pt = (e.pointerType || '').toLowerCase();
  if (pt === 'mouse') return false;
  return isContactOversized(e, maxTipSize);
}

export function markHardwareStylusActivity(
  guard?: StylusGuardState | null,
  now = Date.now()
): void {
  globalSeenHardwarePen = true;
  globalLastPenAt = now;
  if (guard) {
    guard.seenHardwarePen = true;
    guard.lastPenAt = now;
  }
}

export function noteStylusHoverEvent(
  e: StylusClassifierInput,
  guard?: StylusGuardState | null,
  now = Date.now()
): boolean {
  if (isHardwareStylusEvent(e, now)) {
    markHardwareStylusActivity(guard, now);
    return true;
  }
  return false;
}

export function touchDrawActivity(guard: StylusGuardState, now = Date.now()): void {
  guard.lastDrawAt = now;
}

export function lockPointerForDrawing(
  guard: StylusGuardState,
  e: StylusClassifierInput,
  now = Date.now()
): boolean {
  const pointerId = e.pointerId;
  if (pointerId === undefined) return false;
  if (guard.activePointers.size > 0 && !guard.activePointers.has(pointerId)) {
    return false;
  }
  const isPen = isHardwareStylusEvent(e, now);
  guard.activePointers.add(pointerId);
  guard.activePointerId = pointerId;
  guard.activePointerKind = isPen
    ? 'pen'
    : (e.pointerType as 'touch' | 'mouse') || 'mouse';
  guard.lastDrawAt = now;
  if (isPen) {
    markHardwareStylusActivity(guard, now);
  }
  return true;
}

export function releaseLockedPointer(
  guard: StylusGuardState,
  pointerId?: number
): void {
  if (pointerId !== undefined) {
    guard.activePointers.delete(pointerId);
  } else {
    guard.activePointers.clear();
  }
  if (pointerId === undefined || guard.activePointerId === pointerId || guard.activePointers.size === 0) {
    guard.activePointerId = null;
    guard.activePointerKind = null;
  }
}

export function isPointerLockedForDrawing(
  guard: StylusGuardState,
  pointerId: number
): boolean {
  return guard.activePointers.has(pointerId);
}

export function hasLockedDrawingPointer(guard: StylusGuardState): boolean {
  return guard.activePointers.size > 0;
}

export function isPenHoldPalmWindowActive(
  guard?: StylusGuardState | null,
  now = Date.now()
): boolean {
  if (guard?.activePointerKind === 'pen' && now - guard.lastPenAt < STALE_PEN_LOCK_MS) {
    return true;
  }
  const latestPenAt = Math.max(guard?.lastPenAt || 0, globalLastPenAt);
  return latestPenAt > 0 && now - latestPenAt < PEN_PALM_WINDOW_MS;
}

export function isStylusEraserEvent(e: StylusClassifierInput, now = Date.now()): boolean {
  if (!isHardwareStylusEvent(e, now)) return false;
  const buttons = e.buttons || 0;
  if ((buttons & 32) === 32 || e.button === 5) return true;
  if (now <= globalNativeStylusUntil && globalNativeTool === 'eraser') return true;
  return false;
}

/**
 * Installs a lightweight passive window monitor so pen hover anywhere in the viewport
 * arms palm rejection before the tip even touches the glass, and hooks the Android
 * native MotionEvent stylus bridge when running inside the offline APK.
 */
export function initGlobalStylusMonitor(): void {
  if (monitorInstalled || typeof window === 'undefined') return;
  monitorInstalled = true;

  const win = window as Window & {
    __slateNativeStylusSeen?: (isEraser?: boolean) => void;
  };
  win.__slateNativeStylusSeen = (isEraser?: boolean) => {
    const now = Date.now();
    globalNativeStylusUntil = now + 1800;
    globalNativeTool = isEraser ? 'eraser' : 'pen';
    globalSeenHardwarePen = true;
    globalLastPenAt = now;
  };

  let lastCheck = 0;
  const onPointerSignal = (ev: PointerEvent) => {
    const now = Date.now();
    if (now - lastCheck < 40 && ev.type === 'pointermove') return;
    lastCheck = now;
    if (isHardwareStylusEvent(ev, now)) {
      globalSeenHardwarePen = true;
      globalLastPenAt = now;
    }
  };

  window.addEventListener('pointerover', onPointerSignal, { passive: true, capture: true });
  window.addEventListener('pointerdown', onPointerSignal, { passive: true, capture: true });
  window.addEventListener('pointermove', onPointerSignal, { passive: true, capture: true });
}

/**
 * Filters getCoalescedEvents() safely for older/quirky Android WebViews that can
 * return empty arrays, NaN coords, or bogus (0, 0) spikes.
 */
export function safeCoalescedEvents(
  nativeEvent: PointerEvent,
  maxTipSize = getPalmSensitivityPx()
): PointerEvent[] {
  let raw: PointerEvent[] = [];
  if (typeof nativeEvent.getCoalescedEvents === 'function') {
    try {
      raw = nativeEvent.getCoalescedEvents();
    } catch {
      raw = [];
    }
  }
  if (!raw || raw.length === 0) return [nativeEvent];

  const valid = raw.filter(
    (ce) =>
      Number.isFinite(ce.clientX) &&
      Number.isFinite(ce.clientY) &&
      !isContactOversized(ce, maxTipSize) &&
      !(ce.clientX === 0 && ce.clientY === 0 && (nativeEvent.clientX > 5 || nativeEvent.clientY > 5))
  );
  return valid.length > 0 ? valid : [nativeEvent];
}

/**
 * Decides whether a pointerdown event should draw ink, pan the scroll frame, or be rejected as palm/finger.
 * Enforces:
 * 1. Contact size check (`e.width <= maxTipSize && e.height <= maxTipSize`)
 * 2. Single-Touch Drawing Lock (`guard.activePointers` allows only the first valid drawing pointer)
 * 3. Hardware stylus + hover-armed palm rejection window
 */
export function resolveCanvasPointerAction(
  e: StylusClassifierInput,
  fingerDraw: boolean,
  guard: StylusGuardState,
  now = Date.now(),
  maxTipSize = getPalmSensitivityPx()
): 'draw' | 'pan' | 'ignore' {
  initGlobalStylusMonitor();

  // Recover automatically if a previous pointer dropped without pointerup/pointercancel
  const lastActivity = Math.max(guard.lastDrawAt || 0, guard.lastPenAt || 0);
  if (guard.activePointers.size > 0 && lastActivity > 0 && now - lastActivity >= STALE_PEN_LOCK_MS) {
    guard.activePointers.clear();
    guard.activePointerId = null;
    guard.activePointerKind = null;
  }

  // Rule 1: Filter by contact size (reject any broad palm / heel-of-hand > maxTipSize)
  if (isContactOversized(e, maxTipSize)) {
    return 'ignore';
  }

  // Rule 2: Single-Touch Drawing Lock — if a valid pointer is already drawing,
  // ignore any additional touch without interrupting the active stroke.
  if (
    guard.activePointers.size > 0 &&
    e.pointerId !== undefined &&
    !guard.activePointers.has(e.pointerId)
  ) {
    return 'ignore';
  }

  const pt = (e.pointerType || '').toLowerCase();

  if (isHardwareStylusEvent(e, now)) {
    markHardwareStylusActivity(guard, now);
    return 'draw';
  }

  if (pt === 'mouse') {
    return 'draw';
  }

  // While a hardware stylus is hovering, active, or just lifted (< 1400ms),
  // reject ALL touch contacts as resting hand/palm noise (even if fingerDraw is on)
  if (isPenHoldPalmWindowActive(guard, now)) {
    return 'ignore';
  }

  if (pt === 'touch') {
    if (fingerDraw) return 'draw';
    // Even in Stylus Only mode, allow fine-tip / pressure-capable capacitive styluses
    if (isFineCapacitiveStylusEvent(e, maxTipSize)) {
      return 'draw';
    }
    return 'pan';
  }

  // Unknown empty pointerType on older embedded WebViews: treat as draw unless oversized
  return 'draw';
}
