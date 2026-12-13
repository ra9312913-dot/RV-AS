// Pure physics, kinematics, board pinouts, mission presets, and live code generation for Bot Arena.
// Zero DOM dependencies — keeps bundle & runtime lightweight for 2 GB RAM tablets.

export type ArenaBoardId = 'uno' | 'nano' | 'esp32' | 'pico';
export type ArenaMode = 'rover' | 'arm';
export type MissionId = 'line' | 'avoid' | 'maze' | 'beacon' | 'manual';

export interface ArenaBoardProfile {
  id: ArenaBoardId;
  name: string;
  logicV: string;
  pcbColor: string;
  pcbEdge: string;
  lang: 'Arduino C++' | 'MicroPython';
  pins: Array<{ signal: string; pin: string; role: string }>;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface ObstacleBox {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoverMissionPreset {
  id: MissionId;
  title: string;
  subtitle: string;
  start: { x: number; y: number; heading: number };
  goal: Point2D | null;
  obstacles: ObstacleBox[];
  trackLoops: Point2D[][];
  defaults: {
    basePwm: number;
    avoidCm: number;
    turnDeg: number;
    kp: number;
    kd: number;
  };
}

export interface RoverParams {
  basePwm: number;
  avoidCm: number;
  turnDeg: number;
  kp: number;
  kd: number;
}

export interface ArmWaypoint {
  x: number;
  y: number;
  grip: boolean;
}

export const ARENA_W = 900;
export const ARENA_H = 560;

export const ARENA_BOARDS: Record<ArenaBoardId, ArenaBoardProfile> = {
  uno: {
    id: 'uno',
    name: 'Arduino Uno',
    logicV: '5 V',
    pcbColor: '#007980',
    pcbEdge: '#00565b',
    lang: 'Arduino C++',
    pins: [
      { signal: 'ENA (Left PWM)', pin: 'D5', role: 'Timer0 PWM speed control' },
      { signal: 'IN1 / IN2', pin: 'D4 / D2', role: 'Left H-bridge direction' },
      { signal: 'ENB (Right PWM)', pin: 'D6', role: 'Timer0 PWM speed control' },
      { signal: 'IN3 / IN4', pin: 'D7 / D8', role: 'Right H-bridge direction' },
      { signal: 'HC-SR04 TRIG / ECHO', pin: 'D10 / D11', role: 'Ultrasonic pulseIn distance' },
      { signal: 'IR Array (L · C · R)', pin: 'A0 · A1 · A2', role: 'Reflectance line sensors' },
      { signal: 'Arm Servos (S1 · S2 · Grip)', pin: 'D9 · D10 · D11', role: '50 Hz servo PWM channels' },
    ],
  },
  nano: {
    id: 'nano',
    name: 'Arduino Nano',
    logicV: '5 V',
    pcbColor: '#00689d',
    pcbEdge: '#00476b',
    lang: 'Arduino C++',
    pins: [
      { signal: 'ENA (Left PWM)', pin: 'D5', role: 'Left wheel PWM drive' },
      { signal: 'IN1 / IN2', pin: 'D4 / D3', role: 'Left L298N direction' },
      { signal: 'ENB (Right PWM)', pin: 'D6', role: 'Right wheel PWM drive' },
      { signal: 'IN3 / IN4', pin: 'D7 / D8', role: 'Right L298N direction' },
      { signal: 'HC-SR04 TRIG / ECHO', pin: 'D11 / D12', role: 'Forward sonar ranging' },
      { signal: 'IR Array (L · C · R)', pin: 'A0 · A1 · A2', role: 'Track tape contrast ADC' },
      { signal: 'Arm Servos (S1 · S2 · Grip)', pin: 'D9 · D10 · D11', role: 'Timer1 / Timer2 servo outputs' },
    ],
  },
  esp32: {
    id: 'esp32',
    name: 'ESP32 DevKit',
    logicV: '3.3 V',
    pcbColor: '#23262b',
    pcbEdge: '#101215',
    lang: 'Arduino C++',
    pins: [
      { signal: 'ENA (Left LEDC)', pin: 'GPIO 25', role: 'LEDC channel 0 PWM' },
      { signal: 'IN1 / IN2', pin: 'GPIO 26 / 27', role: 'Left H-bridge direction' },
      { signal: 'ENB (Right LEDC)', pin: 'GPIO 33', role: 'LEDC channel 1 PWM' },
      { signal: 'IN3 / IN4', pin: 'GPIO 14 / 12', role: 'Right H-bridge direction' },
      { signal: 'HC-SR04 TRIG / ECHO', pin: 'GPIO 5 / 18', role: 'Use 1k/2k divider on ECHO' },
      { signal: 'IR Array (L · C · R)', pin: 'GPIO 34 · 35 · 32', role: '12-bit ADC1 channels' },
      { signal: 'Arm Servos (S1 · S2 · Grip)', pin: 'GPIO 13 · 15 · 2', role: '50 Hz LEDC servo channels' },
    ],
  },
  pico: {
    id: 'pico',
    name: 'RPi Pico (RP2040)',
    logicV: '3.3 V',
    pcbColor: '#186a42',
    pcbEdge: '#0e472b',
    lang: 'MicroPython',
    pins: [
      { signal: 'ENA (Left PWM)', pin: 'GP2', role: 'PWM slice 1A duty_u16' },
      { signal: 'IN1 / IN2', pin: 'GP3 / GP4', role: 'Left motor direction' },
      { signal: 'ENB (Right PWM)', pin: 'GP5', role: 'PWM slice 2B duty_u16' },
      { signal: 'IN3 / IN4', pin: 'GP6 / GP7', role: 'Right motor direction' },
      { signal: 'HC-SR04 TRIG / ECHO', pin: 'GP14 / GP15', role: '3.3 V Echo level-shifted' },
      { signal: 'IR Array (L · C · R)', pin: 'GP26 · GP27 · GP28', role: 'ADC0 · ADC1 · ADC2' },
      { signal: 'Arm Servos (S1 · S2 · Grip)', pin: 'GP10 · GP11 · GP12', role: '50 Hz hardware PWM' },
    ],
  },
};

function buildRoundedTrack(): Point2D[] {
  const pts: Point2D[] = [];
  const cx = 450;
  const cy = 280;
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rx = 280 + 48 * Math.cos(t * 2);
    const ry = 162 + 34 * Math.sin(t * 3);
    pts.push({
      x: Math.round(cx + rx * Math.cos(t)),
      y: Math.round(cy + ry * Math.sin(t)),
    });
  }
  return pts;
}

const DEFAULT_LOOP = buildRoundedTrack();

export const ROVER_MISSIONS: RoverMissionPreset[] = [
  {
    id: 'line',
    title: '01. PID Line Follower',
    subtitle: 'Track a curved circuit-tape loop using the 3-channel IR array and proportional-derivative steering.',
    start: { x: 450 + 328, y: 280, heading: Math.PI / 2 },
    goal: null,
    obstacles: [],
    trackLoops: [DEFAULT_LOOP],
    defaults: { basePwm: 165, avoidCm: 22, turnDeg: 65, kp: 1.55, kd: 0.45 },
  },
  {
    id: 'avoid',
    title: '02. Ultrasonic Wall Avoider',
    subtitle: 'Roam the obstacle mat using the front HC-SR04 sonar cone to reverse and pivot before impact.',
    start: { x: 145, y: 280, heading: 0.12 },
    goal: null,
    obstacles: [
      { id: 1, x: 310, y: 120, w: 68, h: 120 },
      { id: 2, x: 340, y: 340, w: 120, h: 66 },
      { id: 3, x: 540, y: 170, w: 72, h: 160 },
      { id: 4, x: 700, y: 95, w: 78, h: 78 },
      { id: 5, x: 675, y: 365, w: 96, h: 70 },
    ],
    trackLoops: [],
    defaults: { basePwm: 175, avoidCm: 28, turnDeg: 75, kp: 1.3, kd: 0.35 },
  },
  {
    id: 'maze',
    title: '03. Maze Navigator',
    subtitle: 'Steer through angled corridor walls to reach the safety-orange target beacon.',
    start: { x: 110, y: 455, heading: -Math.PI / 2 },
    goal: { x: 790, y: 105 },
    obstacles: [
      { id: 11, x: 210, y: 140, w: 28, h: 380 },
      { id: 12, x: 238, y: 140, w: 230, h: 28 },
      { id: 13, x: 410, y: 260, w: 28, h: 260 },
      { id: 14, x: 438, y: 260, w: 210, h: 28 },
      { id: 15, x: 620, y: 60, w: 28, h: 200 },
      { id: 16, x: 620, y: 390, w: 190, h: 28 },
    ],
    trackLoops: [],
    defaults: { basePwm: 160, avoidCm: 24, turnDeg: 85, kp: 1.4, kd: 0.4 },
  },
  {
    id: 'beacon',
    title: '04. Beacon Seeker',
    subtitle: 'Blend goal-heading pursuit with live ultrasonic obstacle avoidance. Drag the flag anywhere.',
    start: { x: 120, y: 115, heading: 0.35 },
    goal: { x: 770, y: 445 },
    obstacles: [
      { id: 21, x: 350, y: 110, w: 76, h: 150 },
      { id: 22, x: 465, y: 300, w: 80, h: 150 },
      { id: 23, x: 245, y: 330, w: 74, h: 74 },
    ],
    trackLoops: [],
    defaults: { basePwm: 180, avoidCm: 26, turnDeg: 70, kp: 1.5, kd: 0.4 },
  },
  {
    id: 'manual',
    title: '05. Free Drive & Mat Builder',
    subtitle: 'Use the D-pad or keyboard WASD/Arrows to drive manually, or draw your own black tape track.',
    start: { x: 450, y: 280, heading: 0 },
    goal: { x: 740, y: 140 },
    obstacles: [
      { id: 31, x: 230, y: 130, w: 72, h: 72 },
      { id: 32, x: 600, y: 360, w: 82, h: 64 },
    ],
    trackLoops: [],
    defaults: { basePwm: 185, avoidCm: 24, turnDeg: 70, kp: 1.45, kd: 0.4 },
  },
];

// Distance from point P to segment AB
export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function minDistToTracks(px: number, py: number, tracks: Point2D[][]): number {
  let best = 9999;
  for (let t = 0; t < tracks.length; t++) {
    const pts = tracks[t];
    for (let i = 1; i < pts.length; i++) {
      const d = distToSegment(px, py, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
      if (d < best) best = d;
    }
  }
  return best;
}

// Raycast against arena walls + axis-aligned obstacle boxes. Returns distance in pixels (10 px = 1 cm).
export function castSonarRay(
  ox: number,
  oy: number,
  angle: number,
  maxPx: number,
  obstacles: ObstacleBox[],
  margin = 24
): { distPx: number; hitX: number; hitY: number } {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let bestT = maxPx;

  // Arena inner boundary walls
  const minX = margin;
  const maxX = ARENA_W - margin;
  const minY = margin;
  const maxY = ARENA_H - margin;

  if (dx > 1e-6) bestT = Math.min(bestT, (maxX - ox) / dx);
  else if (dx < -1e-6) bestT = Math.min(bestT, (minX - ox) / dx);
  if (dy > 1e-6) bestT = Math.min(bestT, (maxY - oy) / dy);
  else if (dy < -1e-6) bestT = Math.min(bestT, (minY - oy) / dy);

  // Slab intersection against every obstacle box
  for (let i = 0; i < obstacles.length; i++) {
    const b = obstacles[i];
    const rx0 = b.x;
    const rx1 = b.x + b.w;
    const ry0 = b.y;
    const ry1 = b.y + b.h;

    let tmin = 0;
    let tmax = bestT;

    if (Math.abs(dx) < 1e-6) {
      if (ox < rx0 || ox > rx1) continue;
    } else {
      let t1 = (rx0 - ox) / dx;
      let t2 = (rx1 - ox) / dx;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < ry0 || oy > ry1) continue;
    } else {
      let t1 = (ry0 - oy) / dy;
      let t2 = (ry1 - oy) / dy;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < bestT) bestT = tmin;
  }

  bestT = Math.max(0, bestT);
  return {
    distPx: bestT,
    hitX: ox + dx * bestT,
    hitY: oy + dy * bestT,
  };
}

export function circleIntersectsBox(cx: number, cy: number, r: number, b: ObstacleBox): boolean {
  const closestX = Math.max(b.x, Math.min(cx, b.x + b.w));
  const closestY = Math.max(b.y, Math.min(cy, b.y + b.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

// Analytical 2-link planar Inverse Kinematics in canvas coordinates relative to base (0, 0)
export interface IkSolution {
  theta1: number; // Base link angle in radians
  theta2: number; // Relative elbow angle in radians
  elbowX: number;
  elbowY: number;
  endX: number;
  endY: number;
  clamped: boolean;
}

export function solve2LinkIK(
  targetX: number,
  targetY: number,
  baseX: number,
  baseY: number,
  l1: number,
  l2: number,
  elbowUp: boolean
): IkSolution {
  const dx = targetX - baseX;
  const dy = targetY - baseY;
  const rawDist = Math.hypot(dx, dy);
  const minR = Math.abs(l1 - l2) + 8;
  const maxR = l1 + l2 - 2;
  const clamped = rawDist < minR || rawDist > maxR;
  const dist = Math.max(minR, Math.min(maxR, rawDist || minR));
  const phi = Math.atan2(dy, dx);

  const cosQ2 = Math.max(-1, Math.min(1, (dist * dist - l1 * l1 - l2 * l2) / (2 * l1 * l2)));
  const q2Abs = Math.acos(cosQ2);
  const theta2 = elbowUp ? -q2Abs : q2Abs;

  const k1 = l1 + l2 * Math.cos(theta2);
  const k2 = l2 * Math.sin(theta2);
  const theta1 = phi - Math.atan2(k2, k1);

  const elbowX = baseX + l1 * Math.cos(theta1);
  const elbowY = baseY + l1 * Math.sin(theta1);
  const endX = elbowX + l2 * Math.cos(theta1 + theta2);
  const endY = elbowY + l2 * Math.sin(theta1 + theta2);

  return { theta1, theta2, elbowX, elbowY, endX, endY, clamped };
}

export function generateArenaCode(
  mode: ArenaMode,
  boardId: ArenaBoardId,
  missionId: MissionId,
  params: RoverParams,
  waypoints: ArmWaypoint[]
): string {
  const isPico = boardId === 'pico';
  if (mode === 'arm') {
    const wpList = waypoints.length
      ? waypoints
      : [
          { x: 560, y: 240, grip: true },
          { x: 640, y: 360, grip: false },
        ];
    if (isPico) {
      const lines = wpList
        .map((w, i) => `  (${Math.round(w.x - 240)}, ${Math.round(420 - w.y)}, ${w.grip ? 1 : 0}) # WP${i + 1}`)
        .join(',\n');
      return `# RPi Pico (RP2040) 2-DOF Servo Arm
from machine import Pin, PWM
import math, time

s1 = PWM(Pin(10)); s1.freq(50)
s2 = PWM(Pin(11)); s2.freq(50)
grip = PWM(Pin(12)); grip.freq(50)

WAYPOINTS = [
${lines}
]

def set_deg(pwm, deg):
    duty = int(1638 + (deg / 180.0) * 6553)
    pwm.duty_u16(duty)

while True:
    for x, y, g in WAYPOINTS:
        # Run analytical 2-link IK & move servos
        set_deg(grip, 35 if g else 110)
        time.sleep_ms(650)`;
    }
    const arr = wpList
      .map((w) => `  { ${Math.round(w.x - 240)}, ${Math.round(420 - w.y)}, ${w.grip ? 1 : 0} }`)
      .join(',\n');
    return `// ${ARENA_BOARDS[boardId].name} — 2-DOF Arm Kinematics
#include <Servo.h>

Servo shoulder, elbow, gripper;
const int WAYPOINTS[][3] = {
${arr}
};

void setup() {
  shoulder.attach(${boardId === 'esp32' ? 13 : 9});
  elbow.attach(${boardId === 'esp32' ? 15 : 10});
  gripper.attach(${boardId === 'esp32' ? 2 : 11});
}

void loop() {
  for (int i = 0; i < ${wpList.length}; i++) {
    // Inverse kinematics computes target angles
    gripper.write(WAYPOINTS[i][2] ? 35 : 110);
    delay(650);
  }
}`;
  }

  // Rover Mode Code
  if (isPico) {
    return `# RPi Pico (RP2040) — ${missionId.toUpperCase()} Rover
from machine import Pin, PWM, ADC
import time

BASE_PWM = ${Math.round((params.basePwm / 255) * 65535)}
AVOID_CM = ${params.avoidCm}
KP = ${params.kp.toFixed(2)}
KD = ${params.kd.toFixed(2)}

ena = PWM(Pin(2)); ena.freq(1000)
enb = PWM(Pin(5)); enb.freq(1000)
ir_l, ir_c, ir_r = ADC(26), ADC(27), ADC(28)

def drive(left_duty, right_duty):
    ena.duty_u16(max(0, min(65535, int(left_duty))))
    enb.duty_u16(max(0, min(65535, int(right_duty))))

while True:
    err = (ir_l.read_u16() - ir_r.read_u16()) / 65535.0
    turn = KP * err * 22000
    drive(BASE_PWM - turn, BASE_PWM + turn)
    time.sleep_ms(20)`;
  }

  const pinEna = boardId === 'esp32' ? 25 : 5;
  const pinEnb = boardId === 'esp32' ? 33 : 6;
  const pinTrig = boardId === 'esp32' ? 5 : boardId === 'nano' ? 11 : 10;
  const pinEcho = boardId === 'esp32' ? 18 : boardId === 'nano' ? 12 : 11;

  if (missionId === 'line') {
    return `// ${ARENA_BOARDS[boardId].name} — PID Line Follower
const int ENA = ${pinEna}, ENB = ${pinEnb};
const int BASE_PWM = ${params.basePwm};
const float KP = ${params.kp.toFixed(2)}, KD = ${params.kd.toFixed(2)};
float lastErr = 0;

void setup() {
  pinMode(ENA, OUTPUT); pinMode(ENB, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int l = analogRead(A0) > 512 ? 1 : 0;
  int r = analogRead(A2) > 512 ? 1 : 0;
  float err = (float)(l - r);
  float corr = KP * err + KD * (err - lastErr);
  lastErr = err;
  analogWrite(ENA, constrain(BASE_PWM - corr * 55, 0, 255));
  analogWrite(ENB, constrain(BASE_PWM + corr * 55, 0, 255));
  delay(15);
}`;
  }

  return `// ${ARENA_BOARDS[boardId].name} — Ultrasonic & Motion Loop
const int ENA = ${pinEna}, ENB = ${pinEnb};
const int TRIG = ${pinTrig}, ECHO = ${pinEcho};
const int BASE_PWM = ${params.basePwm};
const int AVOID_CM = ${params.avoidCm};

long readSonarCm() {
  digitalWrite(TRIG, LOW); delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECHO, HIGH, 24000) / 58;
}

void loop() {
  long dist = readSonarCm();
  if (dist > 0 && dist < AVOID_CM) {
    // Reverse and turn ${params.turnDeg} deg
    analogWrite(ENA, 160); analogWrite(ENB, 160);
    delay(${Math.round(params.turnDeg * 5.2)});
  } else {
    analogWrite(ENA, BASE_PWM); analogWrite(ENB, BASE_PWM);
  }
}`;
}
