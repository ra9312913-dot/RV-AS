// Pure physics, 3-DOF analytical IK, mission presets, and live code generation for the 3D Robotics Studio.

export type StudioMode = 'boards' | 'rover' | 'arm' | 'circuit' | 'hexapod' | 'zoo';
export type MissionId = 'line' | 'avoid' | 'maze' | 'beacon' | 'manual';
export type RoverCameraMode = 'orbit' | 'chase' | 'top';

export interface Point2D {
  x: number;
  z: number;
}

export interface ObstacleBox {
  id: number;
  x: number; // center X in cm (-45..+45)
  z: number; // center Z in cm (-28..+28)
  w: number; // width along X (cm)
  d: number; // depth along Z (cm)
  h: number; // height (cm)
}

export interface RoverParams {
  basePwm: number;
  avoidCm: number;
  turnDeg: number;
  kp: number;
  kd: number;
}

export interface MissionPreset {
  id: MissionId;
  title: string;
  subtitle: string;
  start: { x: number; z: number; heading: number };
  goal: Point2D | null;
  obstacles: ObstacleBox[];
  trackLoops: Point2D[][];
  defaults: RoverParams;
}

export interface ArmWaypoint {
  x: number;
  y: number;
  z: number;
  grip: boolean;
}

// 3D Arena dimensions in centimeters (centered at origin 0, 0)
export const MAT_W_CM = 90;
export const MAT_D_CM = 56;
export const MAT_HALF_W = MAT_W_CM / 2;
export const MAT_HALF_D = MAT_D_CM / 2;

function buildTrackLoop(): Point2D[] {
  const pts: Point2D[] = [];
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rx = 28 + 4.8 * Math.cos(t * 2);
    const rz = 16.5 + 3.4 * Math.sin(t * 3);
    pts.push({
      x: Number((rx * Math.cos(t)).toFixed(2)),
      z: Number((rz * Math.sin(t)).toFixed(2)),
    });
  }
  return pts;
}

const DEFAULT_LOOP = buildTrackLoop();

export const ROVER_MISSIONS: MissionPreset[] = [
  {
    id: 'line',
    title: 'PID Line Follow',
    subtitle: 'Track a curved tape loop using the 3-channel under-chassis IR array and PD steering.',
    start: { x: 32.8, z: 0, heading: Math.PI / 2 },
    goal: null,
    obstacles: [],
    trackLoops: [DEFAULT_LOOP],
    defaults: { basePwm: 165, avoidCm: 14, turnDeg: 65, kp: 1.55, kd: 0.45 },
  },
  {
    id: 'avoid',
    title: 'Ultrasonic Avoid',
    subtitle: 'Navigate obstacle blocks using the front HC-SR04 sonar cone to reverse and pivot cleanly.',
    start: { x: -31, z: 0, heading: 0.1 },
    goal: null,
    obstacles: [
      { id: 1, x: -11, z: -10, w: 7, d: 12, h: 6 },
      { id: 2, x: -5, z: 11, w: 12, d: 6.5, h: 6 },
      { id: 3, x: 11, z: -3, w: 7.5, d: 16, h: 6 },
      { id: 4, x: 26, z: -15, w: 8, d: 8, h: 6 },
      { id: 5, x: 25, z: 14, w: 9.5, d: 7, h: 6 },
    ],
    trackLoops: [],
    defaults: { basePwm: 175, avoidCm: 15, turnDeg: 75, kp: 1.3, kd: 0.35 },
  },
  {
    id: 'maze',
    title: 'Maze Solver',
    subtitle: 'Steer around corridor walls to reach the orange 3D beacon flag.',
    start: { x: -34, z: 17, heading: -Math.PI / 2 },
    goal: { x: 34, z: -17 },
    obstacles: [
      { id: 11, x: -21, z: 5, w: 3, d: 34, h: 6.5 },
      { id: 12, x: -9, z: -11, w: 22, d: 3, h: 6.5 },
      { id: 13, x: -1, z: 11, w: 3, d: 26, h: 6.5 },
      { id: 14, x: 11, z: -1, w: 21, d: 3, h: 6.5 },
      { id: 15, x: 20, z: -14, w: 3, d: 20, h: 6.5 },
      { id: 16, x: 28, z: 12, w: 18, d: 3, h: 6.5 },
    ],
    trackLoops: [],
    defaults: { basePwm: 160, avoidCm: 13, turnDeg: 85, kp: 1.4, kd: 0.4 },
  },
  {
    id: 'beacon',
    title: 'Beacon Seek',
    subtitle: 'Blend goal-heading pursuit with live ultrasonic obstacle avoidance.',
    start: { x: -33, z: -16, heading: 0.35 },
    goal: { x: 32, z: 16 },
    obstacles: [
      { id: 21, x: -7, z: -9, w: 8, d: 15, h: 6 },
      { id: 22, x: 6, z: 9, w: 8, d: 15, h: 6 },
      { id: 23, x: -18, z: 11, w: 7.5, d: 7.5, h: 6 },
    ],
    trackLoops: [],
    defaults: { basePwm: 180, avoidCm: 14, turnDeg: 70, kp: 1.5, kd: 0.4 },
  },
  {
    id: 'manual',
    title: 'Free Drive',
    subtitle: 'Control the 3D rover manually with the on-screen D-pad or keyboard WASD / Arrow keys.',
    start: { x: 0, z: 0, heading: 0 },
    goal: { x: 30, z: -14 },
    obstacles: [
      { id: 31, x: -18, z: -12, w: 7.5, d: 7.5, h: 6 },
      { id: 32, x: 18, z: 12, w: 8.5, d: 6.5, h: 6 },
    ],
    trackLoops: [],
    defaults: { basePwm: 190, avoidCm: 14, turnDeg: 70, kp: 1.45, kd: 0.4 },
  },
];

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function moveAngleToward(cur: number, target: number, maxStep: number): number {
  const diff = wrapAngle(target - cur);
  if (Math.abs(diff) <= maxStep) return target;
  return wrapAngle(cur + Math.sign(diff) * maxStep);
}

export function distToSegment2D(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq <= 0.0001) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function minDistToTracks(px: number, pz: number, tracks: Point2D[][]): number {
  let best = 9999;
  for (let t = 0; t < tracks.length; t++) {
    const pts = tracks[t];
    for (let i = 1; i < pts.length; i++) {
      const d = distToSegment2D(px, pz, pts[i - 1].x, pts[i - 1].z, pts[i].x, pts[i].z);
      if (d < best) best = d;
    }
  }
  return best;
}

export function castSonarRay3D(
  ox: number,
  oz: number,
  angle: number,
  maxCm: number,
  obstacles: ObstacleBox[]
): { distCm: number; hitX: number; hitZ: number } {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  let bestT = maxCm;

  const minX = -MAT_HALF_W + 2;
  const maxX = MAT_HALF_W - 2;
  const minZ = -MAT_HALF_D + 2;
  const maxZ = MAT_HALF_D - 2;

  if (dx > 1e-6) bestT = Math.min(bestT, (maxX - ox) / dx);
  else if (dx < -1e-6) bestT = Math.min(bestT, (minX - ox) / dx);
  if (dz > 1e-6) bestT = Math.min(bestT, (maxZ - oz) / dz);
  else if (dz < -1e-6) bestT = Math.min(bestT, (minZ - oz) / dz);

  for (let i = 0; i < obstacles.length; i++) {
    const b = obstacles[i];
    const rx0 = b.x - b.w * 0.5;
    const rx1 = b.x + b.w * 0.5;
    const rz0 = b.z - b.d * 0.5;
    const rz1 = b.z + b.d * 0.5;

    let tmin = 0;
    let tmax = bestT;

    if (Math.abs(dx) < 1e-6) {
      if (ox < rx0 || ox > rx1) continue;
    } else {
      let t1 = (rx0 - ox) / dx;
      let t2 = (rx1 - ox) / dx;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < rz0 || oz > rz1) continue;
    } else {
      let t1 = (rz0 - oz) / dz;
      let t2 = (rz1 - oz) / dz;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < bestT) bestT = tmin;
  }

  bestT = Math.max(0, bestT);
  return {
    distCm: bestT,
    hitX: ox + dx * bestT,
    hitZ: oz + dz * bestT,
  };
}

export function circleIntersectsBox2D(cx: number, cz: number, r: number, b: ObstacleBox): boolean {
  const halfW = b.w * 0.5;
  const halfD = b.d * 0.5;
  const closestX = clamp(cx, b.x - halfW, b.x + halfW);
  const closestZ = clamp(cz, b.z - halfD, b.z + halfD);
  const dx = cx - closestX;
  const dz = cz - closestZ;
  return dx * dx + dz * dz < r * r;
}

// 3-DOF Analytical Inverse Kinematics (Yaw θ0 + Shoulder pitch θ1 + Elbow pitch θ2)
// Origin at Arm Base (0, baseHeight, 0). Coordinates in cm.
export interface ArmIk3D {
  yaw: number;      // radians around Y axis
  shoulder: number; // elevation from +R horizontal plane
  elbow: number;    // relative elbow pitch
  endX: number;
  endY: number;
  endZ: number;
  clamped: boolean;
}

export function solveArmIK3D(
  targetX: number,
  targetY: number,
  targetZ: number,
  baseHeight: number,
  l1: number,
  l2: number,
  elbowUp: boolean
): ArmIk3D {
  const yaw = Math.atan2(-targetZ, targetX);
  const rRaw = Math.hypot(targetX, targetZ);
  const dyRaw = targetY - baseHeight;

  const minReach = Math.abs(l1 - l2) + 2;
  const maxReach = l1 + l2 - 0.5;
  const rawDist = Math.hypot(rRaw, dyRaw);
  const clamped = rawDist < minReach || rawDist > maxReach || rRaw < 4;

  const rSafe = Math.max(4, rRaw);
  const scale = rawDist > 0.001 ? clamp(rawDist, minReach, maxReach) / rawDist : 1;
  const r = rSafe * scale;
  const dy = dyRaw * scale;
  const dist = Math.hypot(r, dy);

  const phi = Math.atan2(dy, r);
  const cosQ2 = clamp((dist * dist - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1);
  const q2Abs = Math.acos(cosQ2);
  const elbow = elbowUp ? -q2Abs : q2Abs;

  const k1 = l1 + l2 * Math.cos(elbow);
  const k2 = l2 * Math.sin(elbow);
  const shoulder = phi - Math.atan2(k2, k1);

  const rEnd = l1 * Math.cos(shoulder) + l2 * Math.cos(shoulder + elbow);
  const yEnd = baseHeight + l1 * Math.sin(shoulder) + l2 * Math.sin(shoulder + elbow);

  return {
    yaw,
    shoulder,
    elbow,
    endX: rEnd * Math.cos(yaw),
    endY: yEnd,
    endZ: -rEnd * Math.sin(yaw),
    clamped,
  };
}

export function generateStudioSketch(
  mode: StudioMode,
  boardId: string,
  missionId: MissionId,
  params: RoverParams,
  waypoints: ArmWaypoint[]
): string {
  const isPico = boardId === 'pico';
  if (mode === 'arm') {
    const wps = waypoints.length
      ? waypoints
      : [
          { x: 18, y: 4, z: -12, grip: true },
          { x: 16, y: 14, z: 14, grip: false },
        ];
    if (isPico) {
      return `# RPi Pico (RP2040) · 3-DOF Robot Arm
from machine import Pin, PWM
import time

base = PWM(Pin(10)); base.freq(50)
shoulder = PWM(Pin(11)); shoulder.freq(50)
elbow = PWM(Pin(12)); elbow.freq(50)
grip = PWM(Pin(13)); grip.freq(50)

WAYPOINTS = [
${wps.map((w) => `  (${w.x.toFixed(1)}, ${w.y.toFixed(1)}, ${w.z.toFixed(1)}, ${w.grip ? 1 : 0})`).join(',\n')}
]

while True:
    for x, y, z, g in WAYPOINTS:
        # 3-DOF IK solver updates duty_u16
        grip.duty_u16(2400 if g else 6200)
        time.sleep_ms(600)`;
    }
    return `// ${boardId.toUpperCase()} · 3-DOF Articulated Arm IK
#include <Servo.h>
Servo yawServo, shoulderServo, elbowServo, gripServo;

const float WAYPOINTS[][4] = {
${wps.map((w) => `  { ${w.x.toFixed(1)}, ${w.y.toFixed(1)}, ${w.z.toFixed(1)}, ${w.grip ? 1 : 0} }`).join(',\n')}
};

void setup() {
  yawServo.attach(8);
  shoulderServo.attach(9);
  elbowServo.attach(10);
  gripServo.attach(11);
}

void loop() {
  for (int i = 0; i < ${wps.length}; i++) {
    gripServo.write(WAYPOINTS[i][3] ? 35 : 110);
    delay(600);
  }
}`;
  }

  if (isPico) {
    return `# RPi Pico · 3D Rover (${missionId.toUpperCase()})
from machine import Pin, PWM, ADC
import time

BASE_DUTY = ${Math.round((params.basePwm / 255) * 65535)}
AVOID_CM = ${params.avoidCm}
KP = ${params.kp.toFixed(2)}

ena = PWM(Pin(2)); ena.freq(1000)
enb = PWM(Pin(5)); enb.freq(1000)
ir_l, ir_r = ADC(26), ADC(28)

while True:
    err = (ir_l.read_u16() - ir_r.read_u16()) / 65535.0
    corr = KP * err * 24000
    ena.duty_u16(int(max(0, min(65535, BASE_DUTY - corr))))
    enb.duty_u16(int(max(0, min(65535, BASE_DUTY + corr))))
    time.sleep_ms(20)`;
  }

  const ena = boardId === 'esp32' ? 25 : 5;
  const enb = boardId === 'esp32' ? 33 : 6;
  return `// ${boardId.toUpperCase()} · Autonomous 3D Rover (${missionId})
const int ENA = ${ena}, ENB = ${enb};
const int TRIG = 10, ECHO = 11;
const int BASE_PWM = ${params.basePwm};
const int AVOID_CM = ${params.avoidCm};
const float KP = ${params.kp.toFixed(2)}, KD = ${params.kd.toFixed(2)};

void setup() {
  pinMode(ENA, OUTPUT);
  pinMode(ENB, OUTPUT);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

void loop() {
  // Read HC-SR04 + 3-Channel IR Array
  analogWrite(ENA, BASE_PWM);
  analogWrite(ENB, BASE_PWM);
  delay(20);
}`;
}
