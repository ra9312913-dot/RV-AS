// Lightweight 2D Autonomous Rover & 2-DOF Arm Kinematics Studio for Robotics Lab.
// Designed for 2 GB RAM tablets: single 2D canvas + static cutting-mat cache + Float32Array buffers + pause-when-hidden.

import { isLowRamDevice } from '../utils/deviceMemory';
import {
  ARENA_BOARDS,
  ARENA_H,
  ARENA_W,
  castSonarRay,
  circleIntersectsBox,
  generateArenaCode,
  minDistToTracks,
  ROVER_MISSIONS,
  solve2LinkIK,
  type ArenaBoardId,
  type ArenaMode,
  type ArmWaypoint,
  type MissionId,
  type ObstacleBox,
  type Point2D,
  type RoverMissionPreset,
  type RoverParams,
} from './botArenaData';

export interface BotArenaOptions {
  initialBoardId?: string;
}

export interface BotArenaHandle {
  setPaused(paused: boolean): void;
  setBoard(boardId: string): void;
  dispose(): void;
}

type MatTool = 'drag' | 'tape' | 'block';
type SideTab = 'controls' | 'code';

interface ArmBlock {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
  delivered: boolean;
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

function normalizeBoardId(id?: string): ArenaBoardId {
  if (id === 'uno' || id === 'nano' || id === 'esp32' || id === 'pico') return id;
  if (id === 'nodemcu') return 'esp32';
  return 'uno';
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function moveAngleToward(cur: number, target: number, maxStep: number): number {
  const diff = wrapAngle(target - cur);
  if (Math.abs(diff) <= maxStep) return target;
  return wrapAngle(cur + Math.sign(diff) * maxStep);
}

function traceRoundedRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.lineTo(x + w - rad, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rad);
  g.lineTo(x + w, y + h - rad);
  g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  g.lineTo(x + rad, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rad);
  g.lineTo(x, y + rad);
  g.quadraticCurveTo(x, y, x + rad, y);
  g.closePath();
}

export function initBotArena(rootEl: HTMLElement, opts: BotArenaOptions = {}): BotArenaHandle {
  if (!rootEl) {
    return { setPaused() {}, setBoard() {}, dispose() {} };
  }

  const lowRam = isLowRamDevice();
  const dprCap = lowRam ? 1 : 1.5;
  const frameIntervalMs = lowRam ? 33 : 16; // ~30 fps on 2GB RAM tablets, 60 fps on desktop

  // State
  let mode: ArenaMode = 'rover';
  let boardId: ArenaBoardId = normalizeBoardId(opts.initialBoardId);
  let missionId: MissionId = 'line';
  let matTool: MatTool = 'drag';
  let sideTab: SideTab = 'controls';
  let running = true;
  let paused = false;
  let disposed = false;

  // Rover Physics State
  let params: RoverParams = { ...ROVER_MISSIONS[0].defaults };
  const rover = {
    x: ROVER_MISSIONS[0].start.x,
    y: ROVER_MISSIONS[0].start.y,
    heading: ROVER_MISSIONS[0].start.heading,
    wheelSpinL: 0,
    wheelSpinR: 0,
    pwmL: 0,
    pwmR: 0,
    sonarCm: 48,
    sonarHitX: 0,
    sonarHitY: 0,
    irL: false,
    irC: false,
    irR: false,
    lastIrErr: 0,
    avoidTimer: 0,
    avoidDir: 1,
    collided: false,
    collisions: 0,
    goalReached: false,
    elapsedSec: 0,
    statusText: 'READY',
    statusTone: 'ok' as 'ok' | 'warn' | 'err',
  };

  let obstacles: ObstacleBox[] = [];
  let tracks: Point2D[][] = [];
  let goal: Point2D | null = null;
  let nextObstacleId = 100;

  // Fixed-capacity circular trail buffer (zero GC churn)
  const TRAIL_CAP = 140;
  const trailX = new Float32Array(TRAIL_CAP);
  const trailY = new Float32Array(TRAIL_CAP);
  let trailHead = 0;
  let trailCount = 0;
  let trailAccumDist = 0;

  // Fixed-capacity 4-channel oscilloscope buffers
  const SCOPE_LEN = 96;
  const scopeEna = new Float32Array(SCOPE_LEN);
  const scopeEnb = new Float32Array(SCOPE_LEN);
  const scopeSonar = new Float32Array(SCOPE_LEN);
  const scopeErr = new Float32Array(SCOPE_LEN);
  let scopeHead = 0;
  let scopeSampleTick = 0;

  // Manual D-pad / Keyboard state
  const manualInput = { forward: false, backward: false, left: false, right: false };

  // Arm Kinematics State
  const ARM_BASE_X = 240;
  const ARM_BASE_Y = 390;
  const DROP_TRAY = { x: 645, y: 315, w: 148, h: 120 };
  const arm = {
    l1: 185,
    l2: 155,
    speedDeg: 220,
    elbowUp: true,
    targetX: 485,
    targetY: 220,
    theta1: -0.75,
    theta2: 1.25,
    gripOpen: true,
    carriedId: null as string | null,
    waypoints: [] as ArmWaypoint[],
    playingSeq: false,
    seqIndex: 0,
    seqWait: 0,
    autoDemo: false,
    autoStage: 0,
  };
  let armBlocks: ArmBlock[] = [];

  // Dragging interaction state
  type DragState =
    | { kind: 'rover'; ox: number; oy: number }
    | { kind: 'goal'; ox: number; oy: number }
    | { kind: 'obstacle'; id: number; ox: number; oy: number }
    | { kind: 'tape'; loopIndex: number }
    | { kind: 'armTarget' }
    | null;
  let drag: DragState = null;

  // DOM Shell
  rootEl.innerHTML = `
    <div class="arena-shell">
      <div class="arena-bar">
        <div class="arena-bar__left">
          <div class="lab-seg" role="group" aria-label="Simulator mode">
            <button type="button" class="lab-tool-btn is-on" data-arena-mode="rover" aria-pressed="true">Rover Arena</button>
            <button type="button" class="lab-tool-btn" data-arena-mode="arm" aria-pressed="false">2-DOF Servo Arm</button>
          </div>
          <label class="arena-board-pick">
            <span>Controller</span>
            <select id="arena-board-sel" aria-label="Select controller board">
              <option value="uno">Arduino Uno (5 V)</option>
              <option value="nano">Arduino Nano (5 V)</option>
              <option value="esp32">ESP32 DevKit (3.3 V)</option>
              <option value="pico">RPi Pico RP2040 (3.3 V)</option>
            </select>
          </label>
        </div>
        <div class="arena-bar__right">
          <button type="button" class="lab-btn lab-primary is-stop" id="arena-run-btn">Pause</button>
          <button type="button" class="lab-btn" id="arena-step-btn" title="Advance one simulation tick">Step</button>
          <button type="button" class="lab-btn" id="arena-reset-btn">Reset</button>
          <button type="button" class="lab-btn" id="arena-clear-trail-btn">Clear Trail</button>
        </div>
      </div>

      <div class="arena-main">
        <div class="arena-stage-col">
          <div class="arena-canvas-wrap" id="arena-canvas-wrap">
            <canvas id="arena-canvas" aria-label="Interactive 2D Robotics Cutting Mat Arena"></canvas>
            <div class="arena-tools" id="arena-tools" role="toolbar" aria-label="Mat tools">
              <button type="button" class="arena-tool-btn is-on" data-tool="drag" aria-pressed="true">Move / Drag</button>
              <button type="button" class="arena-tool-btn" data-tool="tape" aria-pressed="false">Draw Tape</button>
              <button type="button" class="arena-tool-btn" data-tool="block" aria-pressed="false">Add / Remove Block</button>
            </div>
            <div class="arena-status-pill" id="arena-status-badge" role="status" aria-live="polite">
              <span id="arena-status-text">READY</span>
            </div>
          </div>
          <div class="arena-scope">
            <div class="arena-scope__meta">
              <div class="arena-scope__title">4-Channel Signal Monitor</div>
              <div class="arena-scope__readout tabular-nums" id="arena-readout">ENA 0 · ENB 0 · Sonar 0.0 cm</div>
            </div>
            <canvas id="arena-scope-canvas" width="600" height="58" aria-label="Live PWM and sensor trace"></canvas>
          </div>
        </div>

        <aside class="arena-side" aria-label="Robot controls and pinout">
          <div class="lab-tabs" role="tablist">
            <button type="button" class="on" data-arena-tab="controls" role="tab" aria-selected="true">Controls &amp; Missions</button>
            <button type="button" data-arena-tab="code" role="tab" aria-selected="false">Pins &amp; Code</button>
          </div>

          <div class="arena-pane" id="arena-pane-controls">
            <div id="arena-rover-panel">
              <div class="arena-section-label">Select Mission</div>
              <div class="arena-mission-list" id="arena-mission-list"></div>
              <p class="arena-mission-desc" id="arena-mission-desc"></p>

              <div class="arena-dpad-box" id="arena-dpad-box">
                <div class="arena-section-label">Manual Drive Pad (or WASD / Arrows)</div>
                <div class="arena-dpad">
                  <span></span>
                  <button type="button" class="arena-pad-btn" data-drive="forward" aria-label="Drive forward">Up</button>
                  <span></span>
                  <button type="button" class="arena-pad-btn" data-drive="left" aria-label="Turn left">Left</button>
                  <button type="button" class="arena-pad-btn" data-drive="backward" aria-label="Drive backward">Back</button>
                  <button type="button" class="arena-pad-btn" data-drive="right" aria-label="Turn right">Right</button>
                </div>
              </div>

              <div class="arena-section-label">Tuning Parameters</div>
              <div class="arena-sliders">
                <label class="arena-slider">
                  <span>Base Speed</span>
                  <output id="out-pwm" class="tabular-nums">165 PWM</output>
                  <input type="range" id="in-pwm" min="70" max="255" step="5" value="165" />
                </label>
                <label class="arena-slider">
                  <span>Ultrasonic Avoid Limit</span>
                  <output id="out-avoid" class="tabular-nums">22 cm</output>
                  <input type="range" id="in-avoid" min="10" max="45" step="1" value="22" />
                </label>
                <label class="arena-slider">
                  <span>Pivot Turn Angle</span>
                  <output id="out-turn" class="tabular-nums">65 °</output>
                  <input type="range" id="in-turn" min="25" max="135" step="5" value="65" />
                </label>
                <label class="arena-slider">
                  <span>Line PID Kp</span>
                  <output id="out-kp" class="tabular-nums">1.55</output>
                  <input type="range" id="in-kp" min="0.4" max="3.0" step="0.05" value="1.55" />
                </label>
                <label class="arena-slider">
                  <span>Line PID Kd</span>
                  <output id="out-kd" class="tabular-nums">0.45</output>
                  <input type="range" id="in-kd" min="0" max="1.2" step="0.05" value="0.45" />
                </label>
              </div>
            </div>

            <div id="arena-arm-panel" hidden>
              <div class="arena-section-label">Kinematics Configuration</div>
              <div class="arena-arm-actions">
                <button type="button" class="lab-btn is-on" id="arm-elbow-btn">Elbow Up</button>
                <button type="button" class="lab-btn" id="arm-grip-btn">Close Gripper</button>
                <button type="button" class="lab-btn" id="arm-home-btn">Home Pose</button>
                <button type="button" class="lab-btn lab-primary" id="arm-demo-btn">Auto Pick &amp; Place</button>
              </div>

              <div class="arena-sliders">
                <label class="arena-slider">
                  <span>Shoulder Link L1</span>
                  <output id="out-l1" class="tabular-nums">185 mm</output>
                  <input type="range" id="in-l1" min="120" max="225" step="5" value="185" />
                </label>
                <label class="arena-slider">
                  <span>Elbow Link L2</span>
                  <output id="out-l2" class="tabular-nums">155 mm</output>
                  <input type="range" id="in-l2" min="100" max="205" step="5" value="155" />
                </label>
                <label class="arena-slider">
                  <span>Servo Slew Speed</span>
                  <output id="out-spd" class="tabular-nums">220 °/s</output>
                  <input type="range" id="in-spd" min="60" max="360" step="20" value="220" />
                </label>
              </div>

              <div class="arena-section-label">Keyframe Sequencer (<span id="arm-wp-count" class="tabular-nums">0</span>/12)</div>
              <div class="arena-arm-actions">
                <button type="button" class="lab-btn" id="arm-wp-add">+ Add Waypoint</button>
                <button type="button" class="lab-btn" id="arm-wp-play">Play Loop</button>
                <button type="button" class="lab-btn" id="arm-wp-clear">Clear</button>
              </div>
              <div class="arena-tele-grid tabular-nums" id="arm-tele-grid"></div>
            </div>
          </div>

          <div class="arena-pane" id="arena-pane-code" hidden>
            <div class="arena-section-label" id="arena-board-title">Hardware Pin Mapping</div>
            <div class="arena-pin-list" id="arena-pin-list"></div>
            <div class="lab-code-head">
              <h6 id="arena-code-lang">Arduino C++</h6>
              <button type="button" class="lab-code-copy" id="arena-copy-code">Copy Code</button>
            </div>
            <pre class="lab-code" id="arena-code-pre"></pre>
          </div>
        </aside>
      </div>
    </div>
  `;

  const $ = <T extends Element = HTMLElement>(sel: string) => rootEl.querySelector(sel) as T;
  const $$ = <T extends Element = HTMLElement>(sel: string) => Array.from(rootEl.querySelectorAll(sel)) as T[];

  const canvas = $<HTMLCanvasElement>('#arena-canvas');
  const ctx = canvas.getContext('2d');
  const scopeCanvas = $<HTMLCanvasElement>('#arena-scope-canvas');
  const scopeCtx = scopeCanvas.getContext('2d');
  const canvasWrap = $('#arena-canvas-wrap');
  const boardSel = $<HTMLSelectElement>('#arena-board-sel');
  const runBtn = $<HTMLButtonElement>('#arena-run-btn');
  const stepBtn = $<HTMLButtonElement>('#arena-step-btn');
  const resetBtn = $<HTMLButtonElement>('#arena-reset-btn');
  const clearTrailBtn = $<HTMLButtonElement>('#arena-clear-trail-btn');
  const toolsBar = $('#arena-tools');
  const statusBadge = $('#arena-status-badge');
  const statusTextEl = $('#arena-status-text');
  const readoutEl = $('#arena-readout');

  const roverPanel = $('#arena-rover-panel');
  const armPanel = $('#arena-arm-panel');
  const missionListEl = $('#arena-mission-list');
  const missionDescEl = $('#arena-mission-desc');
  const dpadBox = $('#arena-dpad-box');
  const paneControls = $('#arena-pane-controls');
  const paneCode = $('#arena-pane-code');

  const inPwm = $<HTMLInputElement>('#in-pwm');
  const inAvoid = $<HTMLInputElement>('#in-avoid');
  const inTurn = $<HTMLInputElement>('#in-turn');
  const inKp = $<HTMLInputElement>('#in-kp');
  const inKd = $<HTMLInputElement>('#in-kd');
  const outPwm = $('#out-pwm');
  const outAvoid = $('#out-avoid');
  const outTurn = $('#out-turn');
  const outKp = $('#out-kp');
  const outKd = $('#out-kd');

  const armElbowBtn = $<HTMLButtonElement>('#arm-elbow-btn');
  const armGripBtn = $<HTMLButtonElement>('#arm-grip-btn');
  const armHomeBtn = $<HTMLButtonElement>('#arm-home-btn');
  const armDemoBtn = $<HTMLButtonElement>('#arm-demo-btn');
  const inL1 = $<HTMLInputElement>('#in-l1');
  const inL2 = $<HTMLInputElement>('#in-l2');
  const inSpd = $<HTMLInputElement>('#in-spd');
  const outL1 = $('#out-l1');
  const outL2 = $('#out-l2');
  const outSpd = $('#out-spd');
  const armWpAddBtn = $<HTMLButtonElement>('#arm-wp-add');
  const armWpPlayBtn = $<HTMLButtonElement>('#arm-wp-play');
  const armWpClearBtn = $<HTMLButtonElement>('#arm-wp-clear');
  const armWpCountEl = $('#arm-wp-count');
  const armTeleGrid = $('#arm-tele-grid');

  const boardTitleEl = $('#arena-board-title');
  const pinListEl = $('#arena-pin-list');
  const codeLangEl = $('#arena-code-lang');
  const codePreEl = $('#arena-code-pre');
  const copyCodeBtn = $<HTMLButtonElement>('#arena-copy-code');

  boardSel.value = boardId;

  // Offscreen static green cutting-mat background cache
  let bgCanvas: HTMLCanvasElement | null = document.createElement('canvas');
  let canvasW = ARENA_W;
  let canvasH = ARENA_H;
  let canvasDpr = 1;

  function renderBgCache(pw: number, ph: number) {
    if (!bgCanvas) return;
    bgCanvas.width = pw;
    bgCanvas.height = ph;
    const g = bgCanvas.getContext('2d');
    if (!g) return;

    g.save();
    g.scale(pw / ARENA_W, ph / ARENA_H);

    // Deep self-healing cutting mat radial surface
    const grad = g.createRadialGradient(ARENA_W * 0.5, ARENA_H * 0.48, 36, ARENA_W * 0.5, ARENA_H * 0.5, ARENA_W * 0.72);
    grad.addColorStop(0, '#1a6543');
    grad.addColorStop(1, '#124a30');
    g.fillStyle = grad;
    g.fillRect(0, 0, ARENA_W, ARENA_H);

    const pad = 20;
    // Minor 20px grid
    g.strokeStyle = 'rgba(232, 250, 240, 0.11)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = pad; x <= ARENA_W - pad; x += 20) {
      g.moveTo(x, pad);
      g.lineTo(x, ARENA_H - pad);
    }
    for (let y = pad; y <= ARENA_H - pad; y += 20) {
      g.moveTo(pad, y);
      g.lineTo(ARENA_W - pad, y);
    }
    g.stroke();

    // Major 100px grid
    g.strokeStyle = 'rgba(232, 250, 240, 0.28)';
    g.lineWidth = 1.25;
    g.beginPath();
    for (let x = pad; x <= ARENA_W - pad; x += 100) {
      g.moveTo(x, pad);
      g.lineTo(x, ARENA_H - pad);
    }
    for (let y = pad; y <= ARENA_H - pad; y += 100) {
      g.moveTo(pad, y);
      g.lineTo(ARENA_W - pad, y);
    }
    g.stroke();

    // Outer cutting mat border + 45-degree corner alignment hairlines
    g.strokeStyle = 'rgba(232, 250, 240, 0.52)';
    g.lineWidth = 2;
    g.strokeRect(pad, pad, ARENA_W - pad * 2, ARENA_H - pad * 2);

    g.strokeStyle = 'rgba(232, 250, 240, 0.26)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(pad, pad + 36);
    g.lineTo(pad + 36, pad);
    g.moveTo(ARENA_W - pad, pad + 36);
    g.lineTo(ARENA_W - pad - 36, pad);
    g.stroke();

    // Millimeter scale ticks along top and left edge
    g.fillStyle = 'rgba(232, 250, 240, 0.55)';
    g.font = '600 10px monospace';
    for (let x = 100; x <= 800; x += 100) {
      g.fillText(`${x / 10} cm`, x + 4, pad + 12);
    }
    g.restore();
  }

  function resizeCanvas() {
    if (disposed || !canvasWrap) return;
    const rect = canvasWrap.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(240, Math.round((w * ARENA_H) / ARENA_W));
    canvasDpr = Math.min(Math.max(1, window.devicePixelRatio || 1), dprCap);
    canvasW = w;
    canvasH = h;
    const pw = Math.round(w * canvasDpr);
    const ph = Math.round(h * canvasDpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      renderBgCache(pw, ph);
    }
    canvas.style.height = `${h}px`;
  }

  function resetTrail() {
    trailHead = 0;
    trailCount = 0;
    trailAccumDist = 0;
  }

  function pushTrailPoint(x: number, y: number) {
    trailX[trailHead] = x;
    trailY[trailHead] = y;
    trailHead = (trailHead + 1) % TRAIL_CAP;
    if (trailCount < TRAIL_CAP) trailCount++;
  }

  function resetArmBlocks() {
    armBlocks = [
      { id: 'B1', label: 'B1', x: 112, y: 150, color: '#ff6b1a', delivered: false },
      { id: 'B2', label: 'B2', x: 112, y: 245, color: '#eab308', delivered: false },
      { id: 'B3', label: 'B3', x: 112, y: 340, color: '#38bdf8', delivered: false },
    ];
    arm.carriedId = null;
    arm.gripOpen = true;
    arm.autoDemo = false;
    arm.autoStage = 0;
    arm.playingSeq = false;
    updateArmButtons();
  }

  function loadMission(id: MissionId) {
    const preset: RoverMissionPreset = ROVER_MISSIONS.find((m) => m.id === id) || ROVER_MISSIONS[0];
    missionId = preset.id;
    params = { ...preset.defaults };
    obstacles = preset.obstacles.map((o) => ({ ...o }));
    tracks = preset.trackLoops.map((loop) => loop.map((p) => ({ ...p })));
    goal = preset.goal ? { ...preset.goal } : null;

    rover.x = preset.start.x;
    rover.y = preset.start.y;
    rover.heading = preset.start.heading;
    rover.lastIrErr = 0;
    rover.avoidTimer = 0;
    rover.collided = false;
    rover.collisions = 0;
    rover.goalReached = false;
    rover.elapsedSec = 0;
    rover.statusText = 'ACTIVE';
    rover.statusTone = 'ok';
    resetTrail();
    pushTrailPoint(rover.x, rover.y);

    // Sync sliders
    inPwm.value = String(params.basePwm);
    inAvoid.value = String(params.avoidCm);
    inTurn.value = String(params.turnDeg);
    inKp.value = String(params.kp);
    inKd.value = String(params.kd);
    syncSliderOutputs();
    renderMissionButtons();
    missionDescEl.textContent = preset.subtitle;
    dpadBox.hidden = false;
    updateCodePane();
  }

  function syncSliderOutputs() {
    outPwm.textContent = `${params.basePwm} PWM`;
    outAvoid.textContent = `${params.avoidCm} cm`;
    outTurn.textContent = `${params.turnDeg} °`;
    outKp.textContent = params.kp.toFixed(2);
    outKd.textContent = params.kd.toFixed(2);
    outL1.textContent = `${arm.l1} mm`;
    outL2.textContent = `${arm.l2} mm`;
    outSpd.textContent = `${arm.speedDeg} °/s`;
  }

  function renderMissionButtons() {
    missionListEl.innerHTML = ROVER_MISSIONS.map(
      (m) => `<button type="button" class="arena-mission-btn ${m.id === missionId ? 'is-on' : ''}" data-mission="${esc(m.id)}" aria-pressed="${m.id === missionId}">${esc(m.title)}</button>`
    ).join('');
  }

  function updateCodePane() {
    const profile = ARENA_BOARDS[boardId];
    boardTitleEl.textContent = `${profile.name} · ${profile.logicV} Pin Map`;
    pinListEl.innerHTML = profile.pins
      .map(
        (p) =>
          `<div class="arena-pin-row"><span class="arena-pin-sig">${esc(p.signal)}</span><span class="arena-pin-num">${esc(p.pin)}</span><span class="arena-pin-role">${esc(p.role)}</span></div>`
      )
      .join('');
    codeLangEl.textContent = profile.lang;
    codePreEl.textContent = generateArenaCode(mode, boardId, missionId, params, arm.waypoints);
  }

  function updateArmButtons() {
    armElbowBtn.textContent = arm.elbowUp ? 'Elbow Up' : 'Elbow Down';
    armGripBtn.textContent = arm.gripOpen ? 'Close Gripper' : 'Open Gripper';
    armGripBtn.classList.toggle('is-on', !arm.gripOpen);
    armDemoBtn.textContent = arm.autoDemo ? 'Stop Auto Demo' : 'Auto Pick & Place';
    armWpPlayBtn.textContent = arm.playingSeq ? 'Stop Loop' : 'Play Loop';
    armWpPlayBtn.classList.toggle('is-on', arm.playingSeq);
    armWpCountEl.textContent = String(arm.waypoints.length);
  }

  function setStatus(text: string, tone: 'ok' | 'warn' | 'err') {
    rover.statusText = text;
    rover.statusTone = tone;
    statusTextEl.textContent = text;
    statusBadge.dataset.tone = tone;
  }

  function pushScopeSample(ena: number, enb: number, sonarNorm: number, errNorm: number) {
    scopeEna[scopeHead] = ena;
    scopeEnb[scopeHead] = enb;
    scopeSonar[scopeHead] = sonarNorm;
    scopeErr[scopeHead] = errNorm;
    scopeHead = (scopeHead + 1) % SCOPE_LEN;
  }

  function stepRoverPhysics(dt: number) {
    rover.elapsedSec += dt;

    // 1. Sample front HC-SR04 Ultrasonic sensor at rover nose
    const noseX = rover.x + Math.cos(rover.heading) * 26;
    const noseY = rover.y + Math.sin(rover.heading) * 26;
    const ray = castSonarRay(noseX, noseY, rover.heading, 420, obstacles, 22);
    rover.sonarCm = ray.distPx / 10;
    rover.sonarHitX = ray.hitX;
    rover.sonarHitY = ray.hitY;

    // 2. Sample 3-channel IR Array (Left, Center, Right) under nose
    const irFwd = 22;
    const irSpread = 12;
    const perpX = -Math.sin(rover.heading);
    const perpY = Math.cos(rover.heading);
    const baseIx = rover.x + Math.cos(rover.heading) * irFwd;
    const baseIy = rover.y + Math.sin(rover.heading) * irFwd;

    const tapeHit = (px: number, py: number) => minDistToTracks(px, py, tracks) < 10.5;
    rover.irL = tapeHit(baseIx - perpX * irSpread, baseIy - perpY * irSpread);
    rover.irC = tapeHit(baseIx, baseIy);
    rover.irR = tapeHit(baseIx + perpX * irSpread, baseIy + perpY * irSpread);

    // 3. Determine target left/right wheel speed (-1 .. +1)
    let vL = 0;
    let vR = 0;
    const speedScale = params.basePwm / 255;

    const manualActive =
      manualInput.forward || manualInput.backward || manualInput.left || manualInput.right;

    if (manualActive) {
      if (manualInput.forward) {
        vL += speedScale;
        vR += speedScale;
      }
      if (manualInput.backward) {
        vL -= speedScale * 0.75;
        vR -= speedScale * 0.75;
      }
      if (manualInput.left) {
        vL -= speedScale * 0.55;
        vR += speedScale * 0.55;
      }
      if (manualInput.right) {
        vL += speedScale * 0.55;
        vR -= speedScale * 0.55;
      }
      setStatus('MANUAL DRIVE', 'ok');
    } else if (missionId === 'manual') {
      vL = 0;
      vR = 0;
      setStatus('IDLE · TAP D-PAD OR WASD', 'warn');
    } else if (rover.goalReached) {
      vL = 0;
      vR = 0;
      setStatus(`GOAL REACHED · ${rover.elapsedSec.toFixed(1)}s`, 'ok');
    } else if (missionId === 'line') {
      const err = (rover.irR ? 1 : 0) - (rover.irL ? 1 : 0);
      const deriv = err - rover.lastIrErr;
      rover.lastIrErr = err;
      const turn = (params.kp * err + params.kd * deriv) * 0.42;

      if (!rover.irL && !rover.irC && !rover.irR) {
        // Gentle search sweep when off tape
        const sweep = rover.lastIrErr >= 0 ? 0.35 : -0.35;
        vL = speedScale * (0.55 + sweep);
        vR = speedScale * (0.55 - sweep);
        setStatus('SEEKING TAPE', 'warn');
      } else {
        vL = clamp(speedScale * (1 + turn), -0.4, 1.0);
        vR = clamp(speedScale * (1 - turn), -0.4, 1.0);
        setStatus('TRACKING LINE', 'ok');
      }
    } else if (missionId === 'avoid' || missionId === 'maze') {
      if (rover.avoidTimer > 0) {
        rover.avoidTimer -= dt;
        if (rover.avoidTimer > 0.32) {
          vL = -0.55 * speedScale;
          vR = -0.55 * speedScale;
        } else {
          vL = rover.avoidDir * 0.72 * speedScale;
          vR = -rover.avoidDir * 0.72 * speedScale;
        }
        setStatus(`AVOIDING < ${params.avoidCm} cm`, 'warn');
      } else if (rover.sonarCm < params.avoidCm) {
        rover.avoidTimer = 0.45 + (params.turnDeg / 180) * 0.55;
        // Pick clearer side via quick left vs right probe
        const leftProbe = castSonarRay(noseX, noseY, rover.heading - 0.65, 220, obstacles, 22).distPx;
        const rightProbe = castSonarRay(noseX, noseY, rover.heading + 0.65, 220, obstacles, 22).distPx;
        rover.avoidDir = leftProbe > rightProbe ? -1 : 1;
        setStatus(`OBSTACLE ${rover.sonarCm.toFixed(1)} cm`, 'warn');
      } else {
        vL = speedScale;
        vR = speedScale;
        setStatus('CRUISING', 'ok');
      }
    } else if (missionId === 'beacon') {
      if (rover.avoidTimer > 0) {
        rover.avoidTimer -= dt;
        vL = rover.avoidDir * 0.7 * speedScale;
        vR = -rover.avoidDir * 0.7 * speedScale;
        setStatus('STEERING AROUND BLOCK', 'warn');
      } else if (rover.sonarCm < params.avoidCm) {
        rover.avoidTimer = 0.36;
        const leftProbe = castSonarRay(noseX, noseY, rover.heading - 0.7, 220, obstacles, 22).distPx;
        const rightProbe = castSonarRay(noseX, noseY, rover.heading + 0.7, 220, obstacles, 22).distPx;
        rover.avoidDir = leftProbe > rightProbe ? -1 : 1;
        setStatus(`OBSTACLE ${rover.sonarCm.toFixed(1)} cm`, 'warn');
      } else if (goal) {
        const desired = Math.atan2(goal.y - rover.y, goal.x - rover.x);
        const diff = wrapAngle(desired - rover.heading);
        const steer = clamp(diff * 0.9, -0.75, 0.75);
        vL = clamp(speedScale * (1 - steer), -0.4, 1);
        vR = clamp(speedScale * (1 + steer), -0.4, 1);
        setStatus('HOMING ON BEACON', 'ok');
      }
    }

    // 4. Differential-Drive Kinematics Integration
    const MAX_WHEEL_PX_S = 185;
    const AXLE_TRACK = 34;
    const vlPx = vL * MAX_WHEEL_PX_S;
    const vrPx = vR * MAX_WHEEL_PX_S;
    const linearV = (vlPx + vrPx) * 0.5;
    const omega = (vrPx - vlPx) / AXLE_TRACK;

    const prevX = rover.x;
    const prevY = rover.y;
    rover.heading = wrapAngle(rover.heading + omega * dt);
    const nextX = rover.x + Math.cos(rover.heading) * linearV * dt;
    const nextY = rover.y + Math.sin(rover.heading) * linearV * dt;

    rover.wheelSpinL += vlPx * dt * 0.14;
    rover.wheelSpinR += vrPx * dt * 0.14;
    rover.pwmL = Math.round(Math.abs(vL) * 255);
    rover.pwmR = Math.round(Math.abs(vR) * 255);

    // 5. Wall & Obstacle Collision Check
    const R = 21;
    let hit =
      nextX < 24 + R ||
      nextX > ARENA_W - 24 - R ||
      nextY < 24 + R ||
      nextY > ARENA_H - 24 - R;

    if (!hit) {
      for (let i = 0; i < obstacles.length; i++) {
        if (circleIntersectsBox(nextX, nextY, R, obstacles[i])) {
          hit = true;
          break;
        }
      }
    }

    if (hit) {
      if (!rover.collided) {
        rover.collisions++;
        rover.collided = true;
      }
      // Nudge back & bounce heading away slightly so robot doesn't stick
      rover.heading = wrapAngle(rover.heading + 0.45 * (rover.avoidDir || 1));
      setStatus('BUMP · RECOVERING', 'err');
    } else {
      rover.collided = false;
      rover.x = nextX;
      rover.y = nextY;
    }

    // Check Goal Reach
    if (goal && Math.hypot(rover.x - goal.x, rover.y - goal.y) < 30 && !rover.goalReached) {
      rover.goalReached = true;
      setStatus(`GOAL REACHED · ${rover.elapsedSec.toFixed(1)}s`, 'ok');
    }

    // Record breadcrumb every 14px traveled
    trailAccumDist += Math.hypot(rover.x - prevX, rover.y - prevY);
    if (trailAccumDist >= 14) {
      trailAccumDist = 0;
      pushTrailPoint(rover.x, rover.y);
    }

    // Sample oscilloscope
    scopeSampleTick++;
    if (scopeSampleTick % 2 === 0) {
      pushScopeSample(
        rover.pwmL / 255,
        rover.pwmR / 255,
        clamp(rover.sonarCm / 42, 0, 1),
        clamp(0.5 + ((rover.irR ? 1 : 0) - (rover.irL ? 1 : 0)) * 0.4, 0, 1)
      );
    }
  }

  function toggleGripper() {
    if (arm.gripOpen) {
      arm.gripOpen = false;
      // Check if end-effector is near any block
      const ik = solve2LinkIK(arm.targetX, arm.targetY, ARM_BASE_X, ARM_BASE_Y, arm.l1, arm.l2, arm.elbowUp);
      const endX = ARM_BASE_X + arm.l1 * Math.cos(arm.theta1) + arm.l2 * Math.cos(arm.theta1 + arm.theta2);
      const endY = ARM_BASE_Y + arm.l1 * Math.sin(arm.theta1) + arm.l2 * Math.sin(arm.theta1 + arm.theta2);
      const gx = Number.isFinite(endX) ? endX : ik.endX;
      const gy = Number.isFinite(endY) ? endY : ik.endY;

      for (let i = 0; i < armBlocks.length; i++) {
        const b = armBlocks[i];
        if (Math.hypot(b.x - gx, b.y - gy) < 32) {
          arm.carriedId = b.id;
          b.delivered = false;
          break;
        }
      }
    } else {
      arm.gripOpen = true;
      if (arm.carriedId) {
        const b = armBlocks.find((item) => item.id === arm.carriedId);
        if (b) {
          b.delivered =
            b.x >= DROP_TRAY.x &&
            b.x <= DROP_TRAY.x + DROP_TRAY.w &&
            b.y >= DROP_TRAY.y &&
            b.y <= DROP_TRAY.y + DROP_TRAY.h;
        }
        arm.carriedId = null;
      }
    }
    updateArmButtons();
  }

  function stepArmPhysics(dt: number) {
    // Auto Pick & Place Demo state machine
    if (arm.autoDemo) {
      const nextBlock = armBlocks.find((b) => !b.delivered);
      if (!nextBlock && !arm.carriedId) {
        arm.autoDemo = false;
        setStatus('ALL 3 BLOCKS SORTED', 'ok');
        updateArmButtons();
      } else {
        const targetB = arm.carriedId
          ? armBlocks.find((b) => b.id === arm.carriedId) || nextBlock
          : nextBlock;

        if (targetB) {
          const deliveredCount = armBlocks.filter((b) => b.delivered).length;
          const dropX = DROP_TRAY.x + 36 + deliveredCount * 38;
          const dropY = DROP_TRAY.y + 60;

          if (!arm.carriedId) {
            arm.gripOpen = true;
            arm.targetX = targetB.x;
            arm.targetY = targetB.y;
            const endX = ARM_BASE_X + arm.l1 * Math.cos(arm.theta1) + arm.l2 * Math.cos(arm.theta1 + arm.theta2);
            const endY = ARM_BASE_Y + arm.l1 * Math.sin(arm.theta1) + arm.l2 * Math.sin(arm.theta1 + arm.theta2);
            if (Math.hypot(endX - targetB.x, endY - targetB.y) < 10) {
              arm.gripOpen = false;
              arm.carriedId = targetB.id;
            }
          } else {
            arm.targetX = dropX;
            arm.targetY = dropY;
            const endX = ARM_BASE_X + arm.l1 * Math.cos(arm.theta1) + arm.l2 * Math.cos(arm.theta1 + arm.theta2);
            const endY = ARM_BASE_Y + arm.l1 * Math.sin(arm.theta1) + arm.l2 * Math.sin(arm.theta1 + arm.theta2);
            if (Math.hypot(endX - dropX, endY - dropY) < 10) {
              arm.gripOpen = true;
              targetB.delivered = true;
              arm.carriedId = null;
            }
          }
        }
      }
    } else if (arm.playingSeq && arm.waypoints.length > 0) {
      const wp = arm.waypoints[arm.seqIndex % arm.waypoints.length];
      arm.targetX = wp.x;
      arm.targetY = wp.y;
      const endX = ARM_BASE_X + arm.l1 * Math.cos(arm.theta1) + arm.l2 * Math.cos(arm.theta1 + arm.theta2);
      const endY = ARM_BASE_Y + arm.l1 * Math.sin(arm.theta1) + arm.l2 * Math.sin(arm.theta1 + arm.theta2);
      if (Math.hypot(endX - wp.x, endY - wp.y) < 12) {
        arm.seqWait += dt;
        if (wp.grip !== !arm.gripOpen) toggleGripper();
        if (arm.seqWait >= 0.45) {
          arm.seqWait = 0;
          arm.seqIndex = (arm.seqIndex + 1) % arm.waypoints.length;
        }
      }
    }

    const ik = solve2LinkIK(arm.targetX, arm.targetY, ARM_BASE_X, ARM_BASE_Y, arm.l1, arm.l2, arm.elbowUp);
    const maxStep = ((arm.speedDeg * Math.PI) / 180) * dt;
    arm.theta1 = moveAngleToward(arm.theta1, ik.theta1, maxStep);
    arm.theta2 = moveAngleToward(arm.theta2, ik.theta2, maxStep);

    const endX = ARM_BASE_X + arm.l1 * Math.cos(arm.theta1) + arm.l2 * Math.cos(arm.theta1 + arm.theta2);
    const endY = ARM_BASE_Y + arm.l1 * Math.sin(arm.theta1) + arm.l2 * Math.sin(arm.theta1 + arm.theta2);

    if (arm.carriedId) {
      const b = armBlocks.find((item) => item.id === arm.carriedId);
      if (b) {
        b.x = endX;
        b.y = endY;
      }
      setStatus(`CARRYING ${arm.carriedId}`, 'ok');
    } else {
      const delivered = armBlocks.filter((b) => b.delivered).length;
      setStatus(delivered === 3 ? 'ALL 3 BLOCKS DELIVERED' : ik.clamped ? 'WORKSPACE LIMIT' : 'IK READY', ik.clamped ? 'warn' : 'ok');
    }

    scopeSampleTick++;
    if (scopeSampleTick % 2 === 0) {
      pushScopeSample(
        clamp(((arm.theta1 + Math.PI) / (Math.PI * 2)), 0, 1),
        clamp(((arm.theta2 + Math.PI) / (Math.PI * 2)), 0, 1),
        arm.gripOpen ? 0.2 : 0.85,
        clamp(Math.hypot(endX - ARM_BASE_X, endY - ARM_BASE_Y) / (arm.l1 + arm.l2), 0, 1)
      );
    }

    const deg1 = Math.round((arm.theta1 * 180) / Math.PI);
    const deg2 = Math.round((arm.theta2 * 180) / Math.PI);
    const reach = Math.round(Math.hypot(endX - ARM_BASE_X, endY - ARM_BASE_Y));
    const delivered = armBlocks.filter((b) => b.delivered).length;
    armTeleGrid.innerHTML = `
      <div><span>Shoulder D9</span><b>${deg1}°</b></div>
      <div><span>Elbow D10</span><b>${deg2}°</b></div>
      <div><span>Reach</span><b>${reach} mm</b></div>
      <div><span>Sorted</span><b>${delivered} / 3</b></div>
    `;
  }

  function drawRoverArena(g: CanvasRenderingContext2D) {
    // 1. Draw Black Electrical Tape Track(s)
    if (tracks.length) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (let t = 0; t < tracks.length; t++) {
        const pts = tracks[t];
        if (pts.length < 2) continue;
        // Subtle white contrast backing edge like real tape thickness
        g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        g.lineWidth = 22;
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.stroke();

        g.strokeStyle = '#111214';
        g.lineWidth = 17;
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.stroke();
      }
      g.restore();
    }

    // 2. Draw Breadcrumb Trail
    if (trailCount > 1) {
      g.save();
      g.strokeStyle = 'rgba(255, 107, 26, 0.72)';
      g.lineWidth = 2.2;
      g.setLineDash([5, 5]);
      g.beginPath();
      const startIdx = trailCount < TRAIL_CAP ? 0 : trailHead;
      for (let i = 0; i < trailCount; i++) {
        const idx = (startIdx + i) % TRAIL_CAP;
        if (i === 0) g.moveTo(trailX[idx], trailY[idx]);
        else g.lineTo(trailX[idx], trailY[idx]);
      }
      g.stroke();
      g.restore();
    }

    // 3. Draw Target Goal Beacon
    if (goal) {
      g.save();
      g.translate(goal.x, goal.y);
      g.strokeStyle = rover.goalReached ? '#34d399' : '#ff6b1a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = rover.goalReached ? 'rgba(52, 211, 153, 0.22)' : 'rgba(255, 107, 26, 0.2)';
      g.fill();
      // Flag pole & pennant
      g.strokeStyle = '#f9f9f7';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-4, 10);
      g.lineTo(-4, -15);
      g.stroke();
      g.fillStyle = rover.goalReached ? '#34d399' : '#ff6b1a';
      g.beginPath();
      g.moveTo(-3, -15);
      g.lineTo(13, -9);
      g.lineTo(-3, -3);
      g.closePath();
      g.fill();
      g.restore();
    }

    // 4. Draw Obstacles (machined acrylic/foam blocks)
    for (let i = 0; i < obstacles.length; i++) {
      const b = obstacles[i];
      g.fillStyle = 'rgba(0, 0, 0, 0.26)';
      g.fillRect(b.x + 4, b.y + 5, b.w, b.h);
      g.fillStyle = '#292c31';
      g.fillRect(b.x, b.y, b.w, b.h);
      g.strokeStyle = '#9aa3b2';
      g.lineWidth = 1.6;
      g.strokeRect(b.x, b.y, b.w, b.h);
      // Diagonal hatch hint
      g.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      g.beginPath();
      g.moveTo(b.x + 6, b.y + b.h - 6);
      g.lineTo(b.x + b.w - 6, b.y + 6);
      g.stroke();
    }

    // 5. Draw HC-SR04 Ultrasonic Cone & Hit Marker
    const noseX = rover.x + Math.cos(rover.heading) * 26;
    const noseY = rover.y + Math.sin(rover.heading) * 26;
    const coneDist = Math.min(260, rover.sonarCm * 10);
    const alertColor = rover.sonarCm < params.avoidCm ? '255, 107, 26' : '110, 231, 183';

    g.save();
    g.fillStyle = `rgba(${alertColor}, 0.16)`;
    g.beginPath();
    g.moveTo(noseX, noseY);
    g.arc(noseX, noseY, coneDist, rover.heading - 0.22, rover.heading + 0.22);
    g.closePath();
    g.fill();

    // Center raycast line
    g.strokeStyle = `rgba(${alertColor}, 0.85)`;
    g.lineWidth = 1.5;
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(noseX, noseY);
    g.lineTo(rover.sonarHitX, rover.sonarHitY);
    g.stroke();
    g.setLineDash([]);

    // Hit point dot + distance readout
    g.fillStyle = rover.sonarCm < params.avoidCm ? '#ff6b1a' : '#6ee7b7';
    g.beginPath();
    g.arc(rover.sonarHitX, rover.sonarHitY, 4.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(12, 12, 12, 0.86)';
    g.fillRect(rover.sonarHitX + 8, rover.sonarHitY - 12, 54, 18);
    g.fillStyle = '#f9f9f7';
    g.font = '600 10.5px monospace';
    g.fillText(`${rover.sonarCm.toFixed(1)}cm`, rover.sonarHitX + 12, rover.sonarHitY);
    g.restore();

    // 6. Draw Robot Chassis (styled after selected Robotics Lab PCB)
    const profile = ARENA_BOARDS[boardId];
    g.save();
    g.translate(rover.x, rover.y);
    g.rotate(rover.heading);

    // Shadow
    g.fillStyle = 'rgba(0, 0, 0, 0.28)';
    g.fillRect(-23, -19, 48, 40);

    // Left & Right Rubber Wheels with rotating tread bars
    const drawWheel = (wy: number, spin: number) => {
      g.fillStyle = '#18181b';
      g.fillRect(-13, wy, 26, 8);
      g.strokeStyle = '#52525b';
      g.lineWidth = 1.5;
      const offset = ((spin % 6) + 6) % 6;
      for (let tx = -11 + offset; tx < 12; tx += 6) {
        g.beginPath();
        g.moveTo(tx, wy);
        g.lineTo(tx, wy + 8);
        g.stroke();
      }
    };
    drawWheel(-24, rover.wheelSpinL);
    drawWheel(16, rover.wheelSpinR);

    // Main Chassis PCB Deck
    g.fillStyle = profile.pcbColor;
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 1.5;
    traceRoundedRect(g, -22, -16, 44, 32, 5);
    g.fill();
    g.stroke();

    // USB port on rear
    g.fillStyle = '#cbd5e1';
    g.fillRect(-24, -6, 6, 12);

    // Center MCU IC chip
    g.fillStyle = '#111827';
    g.fillRect(-7, -7, 14, 14);

    // Front HC-SR04 twin ultrasonic cans
    g.fillStyle = '#e2e8f0';
    g.strokeStyle = '#475569';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(21, -7, 4.2, 0, Math.PI * 2);
    g.arc(21, 7, 4.2, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // 3-Channel IR Sensor LEDs (L / C / R)
    const drawIrLed = (iy: number, active: boolean) => {
      g.fillStyle = active ? '#ff6b1a' : '#334155';
      g.beginPath();
      g.arc(17, iy, 2.7, 0, Math.PI * 2);
      g.fill();
    };
    drawIrLed(-12, rover.irL);
    drawIrLed(0, rover.irC);
    drawIrLed(12, rover.irR);

    g.restore();
  }

  function drawArmArena(g: CanvasRenderingContext2D) {
    // 1. Draw Reachable Workspace Annulus
    const rMin = Math.abs(arm.l1 - arm.l2) + 8;
    const rMax = arm.l1 + arm.l2 - 2;
    g.save();
    g.strokeStyle = 'rgba(232, 250, 240, 0.25)';
    g.lineWidth = 1.4;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.arc(ARM_BASE_X, ARM_BASE_Y, rMax, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(ARM_BASE_X, ARM_BASE_Y, rMin, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.restore();

    // 2. Draw Target Drop Tray
    g.save();
    g.fillStyle = 'rgba(255, 107, 26, 0.14)';
    g.strokeStyle = '#ff6b1a';
    g.lineWidth = 2;
    g.strokeRect(DROP_TRAY.x, DROP_TRAY.y, DROP_TRAY.w, DROP_TRAY.h);
    g.fillRect(DROP_TRAY.x, DROP_TRAY.y, DROP_TRAY.w, DROP_TRAY.h);
    g.fillStyle = '#f9f9f7';
    g.font = '700 11px monospace';
    g.fillText('DROP TRAY ZONE', DROP_TRAY.x + 12, DROP_TRAY.y + 18);
    g.restore();

    // 3. Draw Recorded Waypoints
    for (let i = 0; i < arm.waypoints.length; i++) {
      const wp = arm.waypoints[i];
      g.save();
      g.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(wp.x, wp.y, 9, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#f9f9f7';
      g.font = '700 10px monospace';
      g.fillText(`${i + 1}`, wp.x - 3, wp.y + 3.5);
      g.restore();
    }

    // 4. Draw Target Crosshair
    g.save();
    g.strokeStyle = '#ff6b1a';
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(arm.targetX, arm.targetY, 12, 0, Math.PI * 2);
    g.moveTo(arm.targetX - 18, arm.targetY);
    g.lineTo(arm.targetX + 18, arm.targetY);
    g.moveTo(arm.targetX, arm.targetY - 18);
    g.lineTo(arm.targetX, arm.targetY + 18);
    g.stroke();
    g.restore();

    // 5. Draw Payload Blocks (not currently carried first, then carried)
    const drawBlock = (b: ArmBlock) => {
      g.save();
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(b.x - 12, b.y - 10, 28, 28);
      g.fillStyle = b.color;
      g.strokeStyle = b.delivered ? '#34d399' : '#f9f9f7';
      g.lineWidth = 2;
      g.fillRect(b.x - 14, b.y - 14, 28, 28);
      g.strokeRect(b.x - 14, b.y - 14, 28, 28);
      g.fillStyle = '#0c0c0c';
      g.font = '700 11px monospace';
      g.fillText(b.label, b.x - 7, b.y + 4);
      g.restore();
    };
    for (let i = 0; i < armBlocks.length; i++) {
      if (armBlocks[i].id !== arm.carriedId) drawBlock(armBlocks[i]);
    }

    // 6. Compute Actual Joint Positions & Render Articulated 2-DOF Arm
    const elbowX = ARM_BASE_X + arm.l1 * Math.cos(arm.theta1);
    const elbowY = ARM_BASE_Y + arm.l1 * Math.sin(arm.theta1);
    const endX = elbowX + arm.l2 * Math.cos(arm.theta1 + arm.theta2);
    const endY = elbowY + arm.l2 * Math.sin(arm.theta1 + arm.theta2);

    g.save();
    // Base Turret Plate (styled with selected controller accent)
    g.fillStyle = ARENA_BOARDS[boardId].pcbColor;
    g.strokeStyle = '#f9f9f7';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ARM_BASE_X, ARM_BASE_Y, 24, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Link 1 Beam
    g.strokeStyle = '#e5e7eb';
    g.lineCap = 'round';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(ARM_BASE_X, ARM_BASE_Y);
    g.lineTo(elbowX, elbowY);
    g.stroke();
    g.strokeStyle = '#27272a';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(ARM_BASE_X, ARM_BASE_Y);
    g.lineTo(elbowX, elbowY);
    g.stroke();

    // Link 2 Forearm
    g.strokeStyle = '#e5e7eb';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(elbowX, elbowY);
    g.lineTo(endX, endY);
    g.stroke();
    g.strokeStyle = '#3f3f46';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(elbowX, elbowY);
    g.lineTo(endX, endY);
    g.stroke();

    // Carried payload block inside jaws
    if (arm.carriedId) {
      const cb = armBlocks.find((b) => b.id === arm.carriedId);
      if (cb) drawBlock(cb);
    }

    // Parallel-Jaw Gripper at End-Effector
    const wristAngle = arm.theta1 + arm.theta2;
    g.save();
    g.translate(endX, endY);
    g.rotate(wristAngle);
    const jawSpread = arm.gripOpen ? 16 : 9;
    g.strokeStyle = '#ff6b1a';
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(0, -jawSpread);
    g.lineTo(15, -jawSpread);
    g.lineTo(19, -jawSpread + 4);
    g.moveTo(0, jawSpread);
    g.lineTo(15, jawSpread);
    g.lineTo(19, jawSpread - 4);
    g.stroke();
    g.restore();

    // Servo Joint Hubs (Shoulder & Elbow)
    for (const [jx, jy, lbl] of [
      [ARM_BASE_X, ARM_BASE_Y, 'S1'],
      [elbowX, elbowY, 'S2'],
    ] as Array<[number, number, string]>) {
      g.fillStyle = '#18181b';
      g.strokeStyle = '#ff6b1a';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(jx, jy, 11, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#f9f9f7';
      g.font = '700 9px monospace';
      g.fillText(lbl, jx - 6, jy + 3);
    }

    g.restore();
  }

  function drawScope() {
    if (!scopeCtx) return;
    const sw = scopeCanvas.width;
    const sh = scopeCanvas.height;
    scopeCtx.fillStyle = '#141414';
    scopeCtx.fillRect(0, 0, sw, sh);

    // Subtle mid grid line
    scopeCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    scopeCtx.lineWidth = 1;
    scopeCtx.beginPath();
    scopeCtx.moveTo(0, sh * 0.5);
    scopeCtx.lineTo(sw, sh * 0.5);
    scopeCtx.stroke();

    const plot = (buf: Float32Array, color: string) => {
      scopeCtx.strokeStyle = color;
      scopeCtx.lineWidth = 1.6;
      scopeCtx.beginPath();
      for (let i = 0; i < SCOPE_LEN; i++) {
        const idx = (scopeHead + i) % SCOPE_LEN;
        const x = (i / (SCOPE_LEN - 1)) * sw;
        const y = sh - 6 - buf[idx] * (sh - 12);
        if (i === 0) scopeCtx.moveTo(x, y);
        else scopeCtx.lineTo(x, y);
      }
      scopeCtx.stroke();
    };

    plot(scopeEna, '#38bdf8');
    plot(scopeEnb, '#34d399');
    plot(scopeSonar, '#ff6b1a');
    plot(scopeErr, '#eab308');

    if (mode === 'rover') {
      const hdgDeg = Math.round((((rover.heading * 180) / Math.PI) % 360 + 360) % 360);
      readoutEl.textContent = `ENA ${rover.pwmL} · ENB ${rover.pwmR} · Sonar ${rover.sonarCm.toFixed(1)} cm · Hdg ${hdgDeg}°`;
    } else {
      const deg1 = Math.round((arm.theta1 * 180) / Math.PI);
      const deg2 = Math.round((arm.theta2 * 180) / Math.PI);
      readoutEl.textContent = `S1 ${deg1}° · S2 ${deg2}° · Grip ${arm.gripOpen ? 'OPEN' : 'CLOSED'} · Target (${Math.round(arm.targetX)}, ${Math.round(arm.targetY)})`;
    }
  }

  function renderFrame() {
    if (!ctx || disposed) return;
    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0, canvas.width, canvas.height);
    }
    ctx.save();
    ctx.scale(canvas.width / ARENA_W, canvas.height / ARENA_H);
    if (mode === 'rover') drawRoverArena(ctx);
    else drawArmArena(ctx);
    ctx.restore();

    if (scopeSampleTick % 2 === 0 || !running) {
      drawScope();
    }
  }

  // Pointer / Stylus Coordinate Transform
  function toArenaPoint(e: PointerEvent): Point2D {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * ARENA_W, 24, ARENA_W - 24),
      y: clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * ARENA_H, 24, ARENA_H - 24),
    };
  }

  function onPointerDown(e: PointerEvent) {
    if (e.button > 0) return;
    canvas.setPointerCapture?.(e.pointerId);
    const p = toArenaPoint(e);

    if (mode === 'arm') {
      arm.playingSeq = false;
      arm.autoDemo = false;
      arm.targetX = p.x;
      arm.targetY = p.y;
      drag = { kind: 'armTarget' };
      updateArmButtons();
      renderFrame();
      return;
    }

    if (matTool === 'tape') {
      if (tracks.length > 6) tracks.shift();
      tracks.push([{ x: p.x, y: p.y }]);
      drag = { kind: 'tape', loopIndex: tracks.length - 1 };
      renderFrame();
      return;
    }

    if (matTool === 'block') {
      // If tapping an existing block, remove it; otherwise place a new block (cap 14)
      const hitIdx = obstacles.findIndex((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (hitIdx >= 0) {
        obstacles.splice(hitIdx, 1);
      } else if (obstacles.length < 14) {
        obstacles.push({
          id: nextObstacleId++,
          x: clamp(p.x - 32, 30, ARENA_W - 94),
          y: clamp(p.y - 32, 30, ARENA_H - 94),
          w: 64,
          h: 64,
        });
      }
      renderFrame();
      return;
    }

    // Default Drag Tool: drag Rover, Flag, or Obstacle
    if (Math.hypot(p.x - rover.x, p.y - rover.y) < 30) {
      drag = { kind: 'rover', ox: rover.x - p.x, oy: rover.y - p.y };
      return;
    }
    if (goal && Math.hypot(p.x - goal.x, p.y - goal.y) < 28) {
      drag = { kind: 'goal', ox: goal.x - p.x, oy: goal.y - p.y };
      return;
    }
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const b = obstacles[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        drag = { kind: 'obstacle', id: b.id, ox: b.x - p.x, oy: b.y - p.y };
        return;
      }
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (!drag) return;
    const p = toArenaPoint(e);
    if (drag.kind === 'armTarget') {
      arm.targetX = p.x;
      arm.targetY = p.y;
    } else if (drag.kind === 'rover') {
      rover.x = clamp(p.x + drag.ox, 40, ARENA_W - 40);
      rover.y = clamp(p.y + drag.oy, 40, ARENA_H - 40);
      rover.goalReached = false;
    } else if (drag.kind === 'goal' && goal) {
      goal.x = clamp(p.x + drag.ox, 40, ARENA_W - 40);
      goal.y = clamp(p.y + drag.oy, 40, ARENA_H - 40);
      rover.goalReached = false;
    } else if (drag.kind === 'obstacle') {
      const dragId = drag.id;
      const b = obstacles.find((o) => o.id === dragId);
      if (b) {
        b.x = clamp(p.x + drag.ox, 28, ARENA_W - b.w - 28);
        b.y = clamp(p.y + drag.oy, 28, ARENA_H - b.h - 28);
      }
    } else if (drag.kind === 'tape') {
      const loop = tracks[drag.loopIndex];
      if (loop && loop.length < 120) {
        const last = loop[loop.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) >= 12) {
          loop.push({ x: p.x, y: p.y });
        }
      }
    }
    if (!running) renderFrame();
  }

  function onPointerUp(e: PointerEvent) {
    if (drag && canvas.hasPointerCapture?.(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    drag = null;
  }

  // Event Wiring
  const cleanups: Array<() => void> = [];

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  cleanups.push(() => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  });

  // Keyboard Manual Drive (WASD / Arrows)
  function onKeyDown(e: KeyboardEvent) {
    if (paused || mode !== 'rover') return;
    const t = e.target as Element | null;
    if (t && t.closest('input, textarea, select')) return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { manualInput.forward = true; e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { manualInput.backward = true; e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { manualInput.left = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { manualInput.right = true; e.preventDefault(); }
  }
  function onKeyUp(e: KeyboardEvent) {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') manualInput.forward = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') manualInput.backward = false;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') manualInput.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') manualInput.right = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  cleanups.push(() => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  });

  // Mode, Board & Tab Clicks
  function onRootClick(e: Event) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const modeBtn = target.closest('[data-arena-mode]') as HTMLElement | null;
    if (modeBtn) {
      const next = modeBtn.dataset.arenaMode as ArenaMode;
      if (next === 'rover' || next === 'arm') {
        mode = next;
        for (const b of $$('[data-arena-mode]')) {
          const on = b.dataset.arenaMode === mode;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        }
        roverPanel.hidden = mode !== 'rover';
        armPanel.hidden = mode !== 'arm';
        toolsBar.hidden = mode !== 'rover';
        clearTrailBtn.hidden = mode !== 'rover';
        updateCodePane();
        renderFrame();
      }
      return;
    }

    const toolBtn = target.closest('[data-tool]') as HTMLElement | null;
    if (toolBtn) {
      const t = toolBtn.dataset.tool as MatTool;
      if (t === 'drag' || t === 'tape' || t === 'block') {
        matTool = t;
        for (const b of $$('[data-tool]')) {
          const on = b.dataset.tool === matTool;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        }
      }
      return;
    }

    const tabBtn = target.closest('[data-arena-tab]') as HTMLElement | null;
    if (tabBtn) {
      sideTab = tabBtn.dataset.arenaTab === 'code' ? 'code' : 'controls';
      for (const b of $$('[data-arena-tab]')) {
        const on = b.dataset.arenaTab === sideTab;
        b.classList.toggle('on', on);
        b.setAttribute('aria-selected', String(on));
      }
      paneControls.hidden = sideTab !== 'controls';
      paneCode.hidden = sideTab !== 'code';
      if (sideTab === 'code') updateCodePane();
      return;
    }

    const missionBtn = target.closest('[data-mission]') as HTMLElement | null;
    if (missionBtn && missionBtn.dataset.mission) {
      loadMission(missionBtn.dataset.mission as MissionId);
      renderFrame();
      return;
    }
  }
  rootEl.addEventListener('click', onRootClick);
  cleanups.push(() => rootEl.removeEventListener('click', onRootClick));

  // D-Pad pointer hold
  for (const padBtn of $$<HTMLButtonElement>('[data-drive]')) {
    const dir = padBtn.dataset.drive as keyof typeof manualInput;
    const down = (ev: PointerEvent) => {
      ev.preventDefault();
      manualInput[dir] = true;
      padBtn.classList.add('is-down');
    };
    const up = () => {
      manualInput[dir] = false;
      padBtn.classList.remove('is-down');
    };
    padBtn.addEventListener('pointerdown', down);
    padBtn.addEventListener('pointerup', up);
    padBtn.addEventListener('pointerleave', up);
    padBtn.addEventListener('pointercancel', up);
    cleanups.push(() => {
      padBtn.removeEventListener('pointerdown', down);
      padBtn.removeEventListener('pointerup', up);
      padBtn.removeEventListener('pointerleave', up);
      padBtn.removeEventListener('pointercancel', up);
    });
  }

  // Board select
  const onBoardChange = () => {
    boardId = normalizeBoardId(boardSel.value);
    updateCodePane();
    renderFrame();
  };
  boardSel.addEventListener('change', onBoardChange);
  cleanups.push(() => boardSel.removeEventListener('change', onBoardChange));

  // Top Bar Play/Pause/Step/Reset
  const onRunClick = () => {
    running = !running;
    runBtn.textContent = running ? 'Pause' : 'Start';
    runBtn.classList.toggle('is-stop', running);
  };
  const onStepClick = () => {
    running = false;
    runBtn.textContent = 'Start';
    runBtn.classList.remove('is-stop');
    if (mode === 'rover') stepRoverPhysics(0.035);
    else stepArmPhysics(0.035);
    renderFrame();
  };
  const onResetClick = () => {
    if (mode === 'rover') loadMission(missionId);
    else {
      arm.targetX = 485;
      arm.targetY = 220;
      resetArmBlocks();
    }
    renderFrame();
  };
  const onClearTrailClick = () => {
    resetTrail();
    renderFrame();
  };
  runBtn.addEventListener('click', onRunClick);
  stepBtn.addEventListener('click', onStepClick);
  resetBtn.addEventListener('click', onResetClick);
  clearTrailBtn.addEventListener('click', onClearTrailClick);
  cleanups.push(() => {
    runBtn.removeEventListener('click', onRunClick);
    stepBtn.removeEventListener('click', onStepClick);
    resetBtn.removeEventListener('click', onResetClick);
    clearTrailBtn.removeEventListener('click', onClearTrailClick);
  });

  // Parameter Sliders
  const onSliderInput = () => {
    params.basePwm = Number(inPwm.value);
    params.avoidCm = Number(inAvoid.value);
    params.turnDeg = Number(inTurn.value);
    params.kp = Number(inKp.value);
    params.kd = Number(inKd.value);
    arm.l1 = Number(inL1.value);
    arm.l2 = Number(inL2.value);
    arm.speedDeg = Number(inSpd.value);
    syncSliderOutputs();
    if (sideTab === 'code') updateCodePane();
  };
  for (const s of [inPwm, inAvoid, inTurn, inKp, inKd, inL1, inL2, inSpd]) {
    s.addEventListener('input', onSliderInput);
    cleanups.push(() => s.removeEventListener('input', onSliderInput));
  }

  // Arm Controls
  const onArmElbow = () => {
    arm.elbowUp = !arm.elbowUp;
    updateArmButtons();
  };
  const onArmGrip = () => toggleGripper();
  const onArmHome = () => {
    arm.autoDemo = false;
    arm.playingSeq = false;
    arm.targetX = 485;
    arm.targetY = 220;
    updateArmButtons();
  };
  const onArmDemo = () => {
    arm.playingSeq = false;
    arm.autoDemo = !arm.autoDemo;
    if (arm.autoDemo && armBlocks.every((b) => b.delivered)) {
      resetArmBlocks();
      arm.autoDemo = true;
    }
    updateArmButtons();
  };
  const onArmWpAdd = () => {
    if (arm.waypoints.length >= 12) return;
    arm.waypoints.push({ x: arm.targetX, y: arm.targetY, grip: !arm.gripOpen });
    updateArmButtons();
    if (sideTab === 'code') updateCodePane();
  };
  const onArmWpPlay = () => {
    if (!arm.waypoints.length) return;
    arm.autoDemo = false;
    arm.playingSeq = !arm.playingSeq;
    arm.seqIndex = 0;
    arm.seqWait = 0;
    updateArmButtons();
  };
  const onArmWpClear = () => {
    arm.playingSeq = false;
    arm.waypoints = [];
    updateArmButtons();
    if (sideTab === 'code') updateCodePane();
  };

  armElbowBtn.addEventListener('click', onArmElbow);
  armGripBtn.addEventListener('click', onArmGrip);
  armHomeBtn.addEventListener('click', onArmHome);
  armDemoBtn.addEventListener('click', onArmDemo);
  armWpAddBtn.addEventListener('click', onArmWpAdd);
  armWpPlayBtn.addEventListener('click', onArmWpPlay);
  armWpClearBtn.addEventListener('click', onArmWpClear);
  cleanups.push(() => {
    armElbowBtn.removeEventListener('click', onArmElbow);
    armGripBtn.removeEventListener('click', onArmGrip);
    armHomeBtn.removeEventListener('click', onArmHome);
    armDemoBtn.removeEventListener('click', onArmDemo);
    armWpAddBtn.removeEventListener('click', onArmWpAdd);
    armWpPlayBtn.removeEventListener('click', onArmWpPlay);
    armWpClearBtn.removeEventListener('click', onArmWpClear);
  });

  // Copy Code button
  const onCopyCode = async () => {
    const src = generateArenaCode(mode, boardId, missionId, params, arm.waypoints);
    let ok = false;
    try {
      await navigator.clipboard.writeText(src);
      ok = true;
    } catch {
      ok = false;
    }
    copyCodeBtn.textContent = ok ? 'Copied' : 'Select & Copy';
    window.setTimeout(() => {
      if (!disposed) copyCodeBtn.textContent = 'Copy Code';
    }, 1600);
  };
  copyCodeBtn.addEventListener('click', onCopyCode);
  cleanups.push(() => copyCodeBtn.removeEventListener('click', onCopyCode));

  // ResizeObserver for crisp responsive mat
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(canvasWrap);
    cleanups.push(() => ro.disconnect());
  } else {
    window.addEventListener('resize', resizeCanvas);
    cleanups.push(() => window.removeEventListener('resize', resizeCanvas));
  }

  // Main Animation Loop (pauses completely when tab hidden to save 2GB RAM tablet battery & CPU)
  let rafId = 0;
  let lastFrameTime = 0;
  let lastPhysicsTime = 0;

  function loop(now: number) {
    if (disposed || paused) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(loop);

    if (now - lastFrameTime < frameIntervalMs) return;
    lastFrameTime = now;

    const dt = lastPhysicsTime ? Math.min(0.05, (now - lastPhysicsTime) / 1000) : 0.016;
    lastPhysicsTime = now;

    if (running) {
      if (mode === 'rover') stepRoverPhysics(dt);
      else stepArmPhysics(dt);
    }
    renderFrame();
  }

  function startLoop() {
    if (disposed || paused || rafId) return;
    lastPhysicsTime = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Initialize state & render once
  resetArmBlocks();
  loadMission('line');
  resizeCanvas();
  renderFrame();
  startLoop();

  return {
    setPaused(nextPaused: boolean) {
      const p = !!nextPaused;
      if (p === paused) return;
      paused = p;
      if (paused) stopLoop();
      else {
        resizeCanvas();
        startLoop();
      }
    },
    setBoard(nextBoardId: string) {
      boardId = normalizeBoardId(nextBoardId);
      boardSel.value = boardId;
      updateCodePane();
      renderFrame();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopLoop();
      for (let i = 0; i < cleanups.length; i++) {
        try { cleanups[i](); } catch {}
      }
      cleanups.length = 0;
      canvas.width = 0;
      canvas.height = 0;
      scopeCanvas.width = 0;
      scopeCanvas.height = 0;
      if (bgCanvas) {
        bgCanvas.width = 0;
        bgCanvas.height = 0;
        bgCanvas = null;
      }
      rootEl.innerHTML = '';
    },
  };
}
