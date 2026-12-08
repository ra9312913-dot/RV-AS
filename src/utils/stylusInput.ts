export interface StylusClassifierInput {
  pointerType?: string;
  width?: number;
  height?: number;
  tiltX?: number;
  tiltY?: number;
  tangentialPressure?: number;
}

export interface StylusGuardState {
  activePointerId: number | null;
  activePointerKind: 'pen' | 'touch' | 'mouse' | null;
  lastPenAt: number;
  seenHardwarePen: boolean;
}

export function createStylusGuardState(): StylusGuardState {
  return {
    activePointerId: null,
    activePointerKind: null,
    lastPenAt: 0,
    seenHardwarePen: false,
  };
}

export function isHardwareStylusEvent(e: StylusClassifierInput): boolean {
  const pt = (e.pointerType || '').toLowerCase();
  if (pt === 'pen') return true;
  if (
    Math.abs(e.tiltX || 0) > 0 ||
    Math.abs(e.tiltY || 0) > 0 ||
    Math.abs(e.tangentialPressure || 0) > 0
  ) {
    return true;
  }
  return false;
}

export function isPalmTouchEvent(e: StylusClassifierInput): boolean {
  const pt = (e.pointerType || '').toLowerCase();
  if (pt !== 'touch') return false;
  const w = e.width || 0;
  const h = e.height || 0;
  return w >= 22 || h >= 22;
}

/**
 * Decides whether a pointerdown event should draw ink, pan the scroll frame, or be rejected as palm/finger.
 * Strictly prioritizes hardware styluses (`pen` / tilted pointer) over touch events and blocks resting palms.
 */
export function resolveCanvasPointerAction(
  e: StylusClassifierInput,
  fingerDraw: boolean,
  guard: StylusGuardState,
  now = Date.now()
): 'draw' | 'pan' | 'ignore' {
  const pt = (e.pointerType || '').toLowerCase();

  if (isHardwareStylusEvent(e)) {
    guard.seenHardwarePen = true;
    guard.lastPenAt = now;
    return 'draw';
  }

  if (pt === 'mouse') {
    return 'draw';
  }

  // Always block wide palm/wrist contacts even when finger drawing is enabled
  if (isPalmTouchEvent(e)) {
    return 'ignore';
  }

  // While a stylus is actively writing or just lifted (< 800ms), reject all touch events as palm noise
  if (guard.activePointerKind === 'pen' || now - guard.lastPenAt < 800) {
    return 'ignore';
  }

  if (pt === 'touch') {
    return fingerDraw ? 'draw' : 'pan';
  }

  // Unknown empty pointerType on older embedded WebViews: treat as draw unless palm-sized
  return 'draw';
}
