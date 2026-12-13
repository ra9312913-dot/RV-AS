// Procedural 3D Hexapod (forward/inverse pose + tripod/ripple gaits) and
// Offline URDF Parser + Multi-Robot Arm Model Zoo (UR5e, Franka Panda, Unitree Z1, SCARA)
// Inspired by mithi/hexapod-robot-simulator, gkjohnson/urdf-loaders,
// hyyyyyyz/awesome-robot-arm-zoo, p20030920p/robot-arm-viewer, automaticdai/RoboWebGL,
// loristissino/RoboThree, and jsdf/robot-control.

import * as THREE from 'three';
import { clamp, MAT_HALF_D, MAT_HALF_W, wrapAngle } from './arenaPhysics';

/* ═══════════════════════════════════════════════════════════════════════════
   1. 3D HEXAPOD SIMULATOR (6-Legged 18-DOF Tripod / Ripple Gait + Body Pose)
   ═══════════════════════════════════════════════════════════════════════════ */

export type HexapodGait = 'tripod' | 'ripple';

export interface HexapodParams {
  gait: HexapodGait;
  bodyHeightCm: number; // 4.0 .. 9.0
  pitchDeg: number; // -14 .. +14
  rollDeg: number; // -14 .. +14
  strideCm: number; // 1.0 .. 4.5
  speedScale: number; // 0.3 .. 2.0
}

export interface HexapodTelemetry {
  x: number;
  z: number;
  headingDeg: number;
  gait: HexapodGait;
  legsGrounded: number;
  sonarCm: number;
}

export interface HexapodLegNodes {
  mountAngle: number; // angle around body Y-axis
  sideSign: number; // +1 right, -1 left
  tripodGroup: 0 | 1;
  rippleOrder: number;
  coxaPivot: THREE.Group;
  femurPivot: THREE.Group;
  tibiaPivot: THREE.Group;
}

export interface HexapodRig {
  group: THREE.Group;
  chassisGroup: THREE.Group;
  legs: HexapodLegNodes[];
  sonarRingMat: THREE.MeshStandardMaterial;
}

export interface HexapodState {
  x: number;
  z: number;
  heading: number;
  phase: number;
  fwdCmd: number; // -1 .. +1
  turnCmd: number; // -1 .. +1
  autoCruise: boolean;
}

export function buildHexapodRig(shadowTex: THREE.CanvasTexture, allowShadows: boolean): HexapodRig {
  const group = new THREE.Group();
  group.name = 'hexapod-root';

  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = 6.2;
  group.add(chassisGroup);

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xe8652b,
    roughness: 0.35,
    metalness: 0.45,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.32,
    metalness: 0.72,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.85,
  });

  // Soft ground shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.04;
  group.add(shadowPlane);

  // Top & bottom hexagonal deck plates
  const plateGeo = new THREE.CylinderGeometry(5.8, 6.2, 0.45, 6);
  const topPlate = new THREE.Mesh(plateGeo, carbonMat);
  topPlate.position.y = 1.05;
  topPlate.castShadow = allowShadows;
  chassisGroup.add(topPlate);

  const botPlate = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 0.38, 6), carbonMat);
  botPlate.position.y = -0.35;
  botPlate.castShadow = allowShadows;
  chassisGroup.add(botPlate);

  // Orange LiPo battery & controller dome
  const batt = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 3.2), accentMat);
  batt.position.y = 0.35;
  chassisGroup.add(batt);

  // Front ultrasonic turret eyes (+X is forward)
  const turret = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 3.2), alloyMat);
  turret.position.set(5.4, 1.45, 0);
  chassisGroup.add(turret);

  const sonarRingMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });
  [-0.85, 0.85].forEach((zOff) => {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.35, 14), sonarRingMat);
    eye.rotation.z = Math.PI / 2;
    eye.position.set(6.0, 1.45, zOff);
    chassisGroup.add(eye);
  });

  // 6 radially mounted 3-DOF legs: Front-R, Mid-R, Rear-R, Front-L, Mid-L, Rear-L
  const legSpecs: { angle: number; tripod: 0 | 1; ripple: number; side: number }[] = [
    { angle: -0.58, tripod: 0, ripple: 0, side: 1 },   // Front-Right
    { angle: 0.0, tripod: 1, ripple: 2, side: 1 },     // Mid-Right
    { angle: 0.58, tripod: 0, ripple: 4, side: 1 },    // Rear-Right
    { angle: Math.PI + 0.58, tripod: 1, ripple: 1, side: -1 }, // Front-Left
    { angle: Math.PI, tripod: 0, ripple: 3, side: -1 },        // Mid-Left
    { angle: Math.PI - 0.58, tripod: 1, ripple: 5, side: -1 }, // Rear-Left
  ];

  const legs: HexapodLegNodes[] = [];
  const coxaGeo = new THREE.BoxGeometry(2.3, 0.72, 0.75);
  const femurGeo = new THREE.BoxGeometry(3.8, 0.65, 0.65);
  const tibiaGeo = new THREE.CylinderGeometry(0.32, 0.2, 5.4, 8);
  const servoGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.9, 10);

  for (let i = 0; i < legSpecs.length; i++) {
    const sp = legSpecs[i];
    const anchor = new THREE.Group();
    const legAngles = [0.62, 0.0, -0.62, Math.PI - 0.62, Math.PI, Math.PI + 0.62][i];
    const cosA = Math.cos(legAngles);
    const sinA = Math.sin(legAngles);
    anchor.position.set(sinA * 4.8, 0.25, cosA * 4.9);
    // Local +X points radially outward from body
    anchor.rotation.y = Math.atan2(-sinA, cosA) - Math.PI / 2;
    chassisGroup.add(anchor);

    const coxaPivot = new THREE.Group();
    anchor.add(coxaPivot);
    const coxaServo = new THREE.Mesh(servoGeo, alloyMat);
    coxaPivot.add(coxaServo);
    const coxaBar = new THREE.Mesh(coxaGeo, accentMat);
    coxaBar.position.set(1.15, 0, 0);
    coxaPivot.add(coxaBar);

    const femurPivot = new THREE.Group();
    femurPivot.position.set(2.3, 0, 0);
    coxaPivot.add(femurPivot);
    const femurServo = new THREE.Mesh(servoGeo, alloyMat);
    femurServo.rotation.x = Math.PI / 2;
    femurPivot.add(femurServo);
    const femurBar = new THREE.Mesh(femurGeo, carbonMat);
    femurBar.position.set(1.9, 0, 0);
    femurBar.castShadow = allowShadows;
    femurPivot.add(femurBar);

    const tibiaPivot = new THREE.Group();
    tibiaPivot.position.set(3.8, 0, 0);
    femurPivot.add(tibiaPivot);
    const tibiaBar = new THREE.Mesh(tibiaGeo, alloyMat);
    tibiaBar.position.set(0, -2.7, 0);
    tibiaBar.castShadow = allowShadows;
    tibiaPivot.add(tibiaBar);
    const footPad = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), rubberMat);
    footPad.position.set(0, -5.4, 0);
    tibiaPivot.add(footPad);

    legs.push({
      mountAngle: legAngles,
      sideSign: sp.side,
      tripodGroup: sp.tripod,
      rippleOrder: sp.ripple,
      coxaPivot,
      femurPivot,
      tibiaPivot,
    });
  }

  return { group, chassisGroup, legs, sonarRingMat };
}

export function stepHexapodKinematics(
  rig: HexapodRig,
  state: HexapodState,
  params: HexapodParams,
  dt: number
): HexapodTelemetry {
  const fwd = state.autoCruise ? 0.85 : state.fwdCmd;
  const turn = state.autoCruise ? 0.12 : state.turnCmd;
  const activeSpeed = Math.hypot(fwd, turn);

  if (activeSpeed > 0.05) {
    state.phase = (state.phase + dt * 4.4 * params.speedScale) % (Math.PI * 2);
    const linSpeed = fwd * (params.strideCm * 3.8) * params.speedScale;
    const rotSpeed = turn * 1.35 * params.speedScale;
    state.heading = wrapAngle(state.heading + rotSpeed * dt);
    let nx = state.x + Math.cos(state.heading) * linSpeed * dt;
    let nz = state.z + Math.sin(state.heading) * linSpeed * dt;

    // Auto-bounce inside mat perimeter nicely
    const maxX = MAT_HALF_W - 10;
    const maxZ = MAT_HALF_D - 10;
    if (Math.abs(nx) > maxX || Math.abs(nz) > maxZ) {
      nx = clamp(nx, -maxX, maxX);
      nz = clamp(nz, -maxZ, maxZ);
      state.heading = wrapAngle(state.heading + 2.2 * dt);
    }
    state.x = nx;
    state.z = nz;
  }

  rig.group.position.set(state.x, 0, state.z);
  rig.group.rotation.y = -state.heading;

  // Body height + Pitch/Roll pose inverse adjustment
  rig.chassisGroup.position.y = params.bodyHeightCm;
  rig.chassisGroup.rotation.z = THREE.MathUtils.degToRad(params.pitchDeg);
  rig.chassisGroup.rotation.x = THREE.MathUtils.degToRad(params.rollDeg);

  let legsGrounded = 0;
  const heightNorm = (params.bodyHeightCm - 6.0) * 0.14;
  const strideAngle = (params.strideCm / 4.0) * 0.34;

  for (let i = 0; i < rig.legs.length; i++) {
    const leg = rig.legs[i];
    const legPhaseOffset =
      params.gait === 'tripod'
        ? leg.tripodGroup * Math.PI
        : (leg.rippleOrder / 6) * Math.PI * 2;
    const ph = (state.phase + legPhaseOffset) % (Math.PI * 2);
    const swing = ph < Math.PI ? Math.sin(ph) : 0; // 0..1 when lifted
    const sweep = Math.cos(ph); // -1..+1 horizontal swing

    if (swing < 0.08) legsGrounded += 1;

    const motionMag = activeSpeed > 0.05 ? 1 : 0;
    const pitchComp =
      Math.cos(leg.mountAngle) * THREE.MathUtils.degToRad(params.rollDeg) * 0.55 +
      Math.sin(leg.mountAngle) * THREE.MathUtils.degToRad(params.pitchDeg) * 0.55;

    // Coxa yaw swing (reversing left vs right polarity cleanly)
    leg.coxaPivot.rotation.y = motionMag * sweep * strideAngle * (fwd * leg.sideSign + turn * 0.75);
    // Femur lift during swing + body-height compensation
    leg.femurPivot.rotation.z = 0.42 - heightNorm - pitchComp + motionMag * swing * 0.52;
    // Tibia maintains near-vertical stance
    leg.tibiaPivot.rotation.z = -0.58 + heightNorm * 0.8 - motionMag * swing * 0.25;
  }

  // Approximate distance ahead to mat edge
  const dx = Math.cos(state.heading);
  const dz = Math.sin(state.heading);
  let distEdge = 45;
  if (Math.abs(dx) > 1e-4) {
    distEdge = Math.min(distEdge, ((dx > 0 ? MAT_HALF_W : -MAT_HALF_W) - state.x) / dx);
  }
  if (Math.abs(dz) > 1e-4) {
    distEdge = Math.min(distEdge, ((dz > 0 ? MAT_HALF_D : -MAT_HALF_D) - state.z) / dz);
  }
  distEdge = Math.max(4, Math.min(65, distEdge));
  rig.sonarRingMat.color.setHex(distEdge < 14 ? 0xf97316 : 0x38bdf8);

  return {
    x: Number(state.x.toFixed(1)),
    z: Number(state.z.toFixed(1)),
    headingDeg: Math.round((state.heading * 180) / Math.PI),
    gait: params.gait,
    legsGrounded,
    sonarCm: Number(distEdge.toFixed(1)),
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. ROBOT ARM ZOO & OFFLINE BROWSER URDF LOADER
   (UR5e, Franka Panda, Unitree Z1, SCARA + Custom Paste/Upload URDF XML)
   ═══════════════════════════════════════════════════════════════════════════ */

export type ArmZooPresetId = 'ur5e' | 'panda' | 'z1' | 'scara';

export interface UrdfJointInfo {
  name: string;
  type: 'revolute' | 'continuous' | 'prismatic' | 'fixed';
  lower: number;
  upper: number;
  value: number;
  axis: [number, number, number];
  pivotGroup: THREE.Group;
  axisHelper: THREE.AxesHelper;
}

export interface UrdfRobotRig {
  robotName: string;
  group: THREE.Group;
  joints: UrdfJointInfo[];
  endEffector: THREE.Object3D;
  wireframeMeshes: THREE.Mesh[];
}

export interface ArmZooPreset {
  id: ArmZooPresetId;
  name: string;
  dof: string;
  payloadKg: string;
  reachMm: string;
  description: string;
  urdfXml: string;
  poses: { label: string; values: number[] }[];
}

export const ARM_ZOO_PRESETS: ArmZooPreset[] = [
  {
    id: 'ur5e',
    name: 'Universal Robots UR5e',
    dof: '6-DOF Cobot',
    payloadKg: '5 kg',
    reachMm: '850 mm',
    description: 'Collaborative 6-axis industrial arm from awesome-robot-arm-zoo with spherical wrist.',
    poses: [
      { label: 'Home', values: [0, -1.2, 1.5, -0.3, 1.57, 0] },
      { label: 'Pick Ready', values: [0.55, -0.65, 1.35, -0.7, 1.57, 0.4] },
      { label: 'Vertical', values: [0, 0, 0, 0, 0, 0] },
      { label: 'Compact Park', values: [-0.8, -1.85, 2.2, -0.35, 1.57, 0] },
    ],
    urdfXml: `<robot name="ur5e_cobot">
  <link name="base_link">
    <visual><origin xyz="0 1.2 0" rpy="0 0 0"/><geometry><cylinder radius="3.2" length="2.4"/></geometry><material name="slate"><color rgba="0.22 0.25 0.30 1"/></material></visual>
  </link>
  <joint name="shoulder_pan" type="revolute">
    <parent link="base_link"/><child link="shoulder_link"/><origin xyz="0 2.4 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-3.14" upper="3.14"/>
  </joint>
  <link name="shoulder_link">
    <visual><origin xyz="0 2.2 0" rpy="0 0 0"/><geometry><cylinder radius="2.2" length="4.4"/></geometry><material name="urblue"><color rgba="0.18 0.56 0.85 1"/></material></visual>
  </link>
  <joint name="shoulder_lift" type="revolute">
    <parent link="shoulder_link"/><child link="upper_arm"/><origin xyz="0 4.2 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-2.6" upper="2.6"/>
  </joint>
  <link name="upper_arm">
    <visual><origin xyz="0 5.5 0" rpy="0 0 0"/><geometry><cylinder radius="1.55" length="11.0"/></geometry><material name="steel"><color rgba="0.82 0.86 0.90 1"/></material></visual>
  </link>
  <joint name="elbow_joint" type="revolute">
    <parent link="upper_arm"/><child link="forearm"/><origin xyz="0 11.0 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-2.8" upper="2.8"/>
  </joint>
  <link name="forearm">
    <visual><origin xyz="0 4.8 0" rpy="0 0 0"/><geometry><cylinder radius="1.25" length="9.6"/></geometry><material name="steel"><color rgba="0.82 0.86 0.90 1"/></material></visual>
  </link>
  <joint name="wrist_1" type="revolute">
    <parent link="forearm"/><child link="wrist1_link"/><origin xyz="0 9.6 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-3.14" upper="3.14"/>
  </joint>
  <link name="wrist1_link">
    <visual><origin xyz="0 1.3 0" rpy="0 0 0"/><geometry><cylinder radius="1.15" length="2.6"/></geometry><material name="urblue"><color rgba="0.18 0.56 0.85 1"/></material></visual>
  </link>
  <joint name="wrist_2" type="revolute">
    <parent link="wrist1_link"/><child link="wrist2_link"/><origin xyz="0 2.6 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-3.14" upper="3.14"/>
  </joint>
  <link name="wrist2_link">
    <visual><origin xyz="0 1.2 0" rpy="0 0 0"/><geometry><cylinder radius="1.05" length="2.4"/></geometry><material name="slate"><color rgba="0.22 0.25 0.30 1"/></material></visual>
  </link>
  <joint name="wrist_3_ee" type="revolute">
    <parent link="wrist2_link"/><child link="ee_tool"/><origin xyz="0 2.4 0" rpy="0 0 0"/><axis xyz="1 0 0"/><limit lower="-3.14" upper="3.14"/>
  </joint>
  <link name="ee_tool">
    <visual><origin xyz="0 1.0 0" rpy="0 0 0"/><geometry><box size="2.8 1.8 1.4"/></geometry><material name="orange"><color rgba="0.91 0.40 0.17 1"/></material></visual>
  </link>
</robot>`,
  },
  {
    id: 'panda',
    name: 'Franka Emika Panda',
    dof: '7-DOF Tactile Cobot',
    payloadKg: '3 kg',
    reachMm: '855 mm',
    description: 'White matte torque-controlled research manipulator with parallel precision hand.',
    poses: [
      { label: 'Ready Pose', values: [0, -0.6, 0, 1.4, 0, -0.8] },
      { label: 'Table Pick', values: [0.65, -0.95, 0.3, 1.55, 0.4, -0.6] },
      { label: 'Upright', values: [0, 0, 0, 0, 0, 0] },
    ],
    urdfXml: `<robot name="franka_panda">
  <link name="panda_link0">
    <visual><origin xyz="0 1.4 0" rpy="0 0 0"/><geometry><cylinder radius="3.0" length="2.8"/></geometry><material name="white"><color rgba="0.93 0.94 0.96 1"/></material></visual>
  </link>
  <joint name="panda_joint1" type="revolute">
    <parent link="panda_link0"/><child link="panda_link1"/><origin xyz="0 2.8 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-2.9" upper="2.9"/>
  </joint>
  <link name="panda_link1">
    <visual><origin xyz="0 2.2 0" rpy="0 0 0"/><geometry><cylinder radius="1.9" length="4.4"/></geometry><material name="white"><color rgba="0.93 0.94 0.96 1"/></material></visual>
  </link>
  <joint name="panda_joint2" type="revolute">
    <parent link="panda_link1"/><child link="panda_link2"/><origin xyz="0 4.4 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-1.76" upper="1.76"/>
  </joint>
  <link name="panda_link2">
    <visual><origin xyz="0 5.0 0" rpy="0 0 0"/><geometry><cylinder radius="1.5" length="10.0"/></geometry><material name="white"><color rgba="0.93 0.94 0.96 1"/></material></visual>
  </link>
  <joint name="panda_joint3" type="revolute">
    <parent link="panda_link2"/><child link="panda_link3"/><origin xyz="0 10.0 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-2.9" upper="2.9"/>
  </joint>
  <link name="panda_link3">
    <visual><origin xyz="0 1.6 0" rpy="0 0 0"/><geometry><sphere radius="1.9"/></geometry><material name="dark"><color rgba="0.20 0.23 0.28 1"/></material></visual>
  </link>
  <joint name="panda_joint4" type="revolute">
    <parent link="panda_link3"/><child link="panda_link4"/><origin xyz="0 2.2 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-0.2" upper="2.9"/>
  </joint>
  <link name="panda_link4">
    <visual><origin xyz="0 4.6 0" rpy="0 0 0"/><geometry><cylinder radius="1.25" length="9.2"/></geometry><material name="white"><color rgba="0.93 0.94 0.96 1"/></material></visual>
  </link>
  <joint name="panda_joint5" type="revolute">
    <parent link="panda_link4"/><child link="panda_link5"/><origin xyz="0 9.2 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-2.9" upper="2.9"/>
  </joint>
  <link name="panda_link5">
    <visual><origin xyz="0 1.2 0" rpy="0 0 0"/><geometry><box size="2.6 2.0 1.6"/></geometry><material name="dark"><color rgba="0.20 0.23 0.28 1"/></material></visual>
  </link>
  <joint name="panda_joint6" type="revolute">
    <parent link="panda_link5"/><child link="panda_hand"/><origin xyz="0 2.2 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-2.2" upper="2.2"/>
  </joint>
  <link name="panda_hand">
    <visual><origin xyz="0 1.1 0" rpy="0 0 0"/><geometry><box size="3.6 1.8 1.2"/></geometry><material name="orange"><color rgba="0.91 0.40 0.17 1"/></material></visual>
  </link>
</robot>`,
  },
  {
    id: 'z1',
    name: 'Unitree Z1 Pro Mobile Arm',
    dof: '6-DOF Carbon Arm',
    payloadKg: '3 kg',
    reachMm: '740 mm',
    description: 'Lightweight carbon-aluminum arm designed for quadruped & rover mobile manipulation.',
    poses: [
      { label: 'Compact', values: [0, -0.9, 1.75, -0.85, 0] },
      { label: 'Scan Low', values: [0.4, -1.25, 1.45, 0.35, 0.8] },
      { label: 'Zero', values: [0, 0, 0, 0, 0] },
    ],
    urdfXml: `<robot name="unitree_z1_pro">
  <link name="z1_base">
    <visual><origin xyz="0 1.0 0" rpy="0 0 0"/><geometry><cylinder radius="2.6" length="2.0"/></geometry><material name="carbon"><color rgba="0.14 0.16 0.20 1"/></material></visual>
  </link>
  <joint name="joint1_waist" type="revolute">
    <parent link="z1_base"/><child link="z1_trunk"/><origin xyz="0 2.0 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-2.6" upper="2.6"/>
  </joint>
  <link name="z1_trunk">
    <visual><origin xyz="0 1.7 0" rpy="0 0 0"/><geometry><box size="3.0 3.4 3.0"/></geometry><material name="carbon"><color rgba="0.14 0.16 0.20 1"/></material></visual>
  </link>
  <joint name="joint2_shoulder" type="revolute">
    <parent link="z1_trunk"/><child link="z1_upper"/><origin xyz="0 3.4 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-2.5" upper="0.2"/>
  </joint>
  <link name="z1_upper">
    <visual><origin xyz="0 4.6 0" rpy="0 0 0"/><geometry><box size="2.0 9.2 1.8"/></geometry><material name="carbon"><color rgba="0.18 0.21 0.26 1"/></material></visual>
  </link>
  <joint name="joint3_elbow" type="revolute">
    <parent link="z1_upper"/><child link="z1_lower"/><origin xyz="0 9.2 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-0.1" upper="2.8"/>
  </joint>
  <link name="z1_lower">
    <visual><origin xyz="0 4.2 0" rpy="0 0 0"/><geometry><cylinder radius="1.15" length="8.4"/></geometry><material name="orange"><color rgba="0.91 0.40 0.17 1"/></material></visual>
  </link>
  <joint name="joint4_wrist" type="revolute">
    <parent link="z1_lower"/><child link="z1_wrist"/><origin xyz="0 8.4 0" rpy="0 0 0"/><axis xyz="0 0 1"/><limit lower="-1.6" upper="1.6"/>
  </joint>
  <link name="z1_wrist">
    <visual><origin xyz="0 1.4 0" rpy="0 0 0"/><geometry><cylinder radius="1.0" length="2.8"/></geometry><material name="carbon"><color rgba="0.18 0.21 0.26 1"/></material></visual>
  </link>
  <joint name="joint5_roll" type="revolute">
    <parent link="z1_wrist"/><child link="z1_claw"/><origin xyz="0 2.8 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-3.14" upper="3.14"/>
  </joint>
  <link name="z1_claw">
    <visual><origin xyz="0 0.9 0" rpy="0 0 0"/><geometry><box size="3.0 1.8 1.2"/></geometry><material name="alloy"><color rgba="0.78 0.82 0.87 1"/></material></visual>
  </link>
</robot>`,
  },
  {
    id: 'scara',
    name: '4-DOF Epson SCARA',
    dof: '4-DOF Selective Compliance',
    payloadKg: '4 kg',
    reachMm: '600 mm',
    description: 'High-speed planar pick-and-place arm with prismatic vertical Z-quill stroke.',
    poses: [
      { label: 'Center Pick', values: [0.35, -0.75, -1.5, 0] },
      { label: 'Left Bin', values: [1.1, 0.9, -2.5, 1.57] },
      { label: 'Retracted', values: [0, 0, 2.0, 0] },
    ],
    urdfXml: `<robot name="epson_scara_4dof">
  <link name="scara_pedestal">
    <visual><origin xyz="0 5.5 0" rpy="0 0 0"/><geometry><cylinder radius="2.4" length="11.0"/></geometry><material name="white"><color rgba="0.90 0.92 0.95 1"/></material></visual>
  </link>
  <joint name="j1_shoulder_yaw" type="revolute">
    <parent link="scara_pedestal"/><child link="arm_link1"/><origin xyz="0 11.2 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-2.3" upper="2.3"/>
  </joint>
  <link name="arm_link1">
    <visual><origin xyz="5.5 0.9 0" rpy="0 0 0"/><geometry><box size="11.0 1.8 3.2"/></geometry><material name="white"><color rgba="0.93 0.95 0.97 1"/></material></visual>
  </link>
  <joint name="j2_elbow_yaw" type="revolute">
    <parent link="arm_link1"/><child link="arm_link2"/><origin xyz="10.2 1.8 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-2.5" upper="2.5"/>
  </joint>
  <link name="arm_link2">
    <visual><origin xyz="4.6 1.0 0" rpy="0 0 0"/><geometry><box size="9.2 2.0 2.6"/></geometry><material name="accent"><color rgba="0.91 0.40 0.17 1"/></material></visual>
  </link>
  <joint name="j3_z_quill" type="prismatic">
    <parent link="arm_link2"/><child link="quill_shaft"/><origin xyz="8.6 -1.5 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-4.5" upper="2.5"/>
  </joint>
  <link name="quill_shaft">
    <visual><origin xyz="0 0 0" rpy="0 0 0"/><geometry><cylinder radius="0.65" length="8.5"/></geometry><material name="chrome"><color rgba="0.78 0.82 0.87 1"/></material></visual>
  </link>
  <joint name="j4_tool_spin" type="continuous">
    <parent link="quill_shaft"/><child link="vacuum_cup"/><origin xyz="0 -4.5 0" rpy="0 0 0"/><axis xyz="0 1 0"/><limit lower="-3.14" upper="3.14"/>
  </joint>
  <link name="vacuum_cup">
    <visual><origin xyz="0 -0.4 0" rpy="0 0 0"/><geometry><cylinder radius="1.1" length="0.8"/></geometry><material name="dark"><color rgba="0.12 0.14 0.18 1"/></material></visual>
  </link>
</robot>`,
  },
];

function parseVec3(str: string | null | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!str) return fallback;
  const parts = str.trim().split(/\s+/).map(Number);
  if (parts.length >= 3 && parts.every(Number.isFinite)) {
    return [parts[0], parts[1], parts[2]];
  }
  return fallback;
}

export function buildUrdfRobotFromXml(xmlText: string, allowShadows: boolean): UrdfRobotRig {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const robotEl = doc.querySelector('robot');
  if (!robotEl || doc.querySelector('parsererror')) {
    throw new Error('Invalid URDF XML syntax — check <robot>, <link>, and <joint> tags.');
  }

  const robotName = robotEl.getAttribute('name') || 'custom_urdf_robot';
  const rootGroup = new THREE.Group();
  rootGroup.name = `urdf-${robotName}`;

  const linkMap = new Map<string, THREE.Group>();
  const wireframeMeshes: THREE.Mesh[] = [];
  const childLinks = new Set<string>();

  // Parse all <link> elements & primitives (<box>, <cylinder>, <sphere>)
  const linkEls = Array.from(robotEl.children).filter((el) => el.tagName === 'link');
  for (const lEl of linkEls) {
    const lName = lEl.getAttribute('name') || `link_${linkMap.size}`;
    const lGroup = new THREE.Group();
    lGroup.name = lName;

    const visualEls = Array.from(lEl.children).filter((el) => el.tagName === 'visual');
    for (const vEl of visualEls) {
      const originEl = vEl.querySelector('origin');
      const [ox, oy, oz] = parseVec3(originEl?.getAttribute('xyz'), [0, 0, 0]);
      const [rr, rp, ry] = parseVec3(originEl?.getAttribute('rpy'), [0, 0, 0]);

      const colStr = vEl.querySelector('material > color')?.getAttribute('rgba');
      let colorHex = 0x94a3b8;
      if (colStr) {
        const parts = colStr.trim().split(/\s+/).map(Number);
        if (parts.length >= 3 && parts.every(Number.isFinite)) {
          colorHex = new THREE.Color(parts[0], parts[1], parts[2]).getHex();
        }
      }

      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.36,
        metalness: 0.35,
      });

      let geo: THREE.BufferGeometry | null = null;
      const boxEl = vEl.querySelector('geometry > box');
      const cylEl = vEl.querySelector('geometry > cylinder');
      const sphEl = vEl.querySelector('geometry > sphere');

      if (boxEl) {
        const [sx, sy, sz] = parseVec3(boxEl.getAttribute('size'), [2, 2, 2]);
        geo = new THREE.BoxGeometry(sx, sy, sz);
      } else if (cylEl) {
        const r = Number(cylEl.getAttribute('radius')) || 1.2;
        const len = Number(cylEl.getAttribute('length')) || 4;
        geo = new THREE.CylinderGeometry(r, r, len, 18);
      } else if (sphEl) {
        const r = Number(sphEl.getAttribute('radius')) || 1.5;
        geo = new THREE.SphereGeometry(r, 16, 12);
      }

      if (geo) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(ox, oy, oz);
        mesh.rotation.set(rr, rp, ry);
        mesh.castShadow = allowShadows;
        mesh.receiveShadow = allowShadows;
        lGroup.add(mesh);

        // Collision / wireframe cage child
        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.5,
        });
        const wire = new THREE.Mesh(geo, wireMat);
        wire.visible = false;
        wire.scale.setScalar(1.04);
        mesh.add(wire);
        wireframeMeshes.push(wire);
      }
    }

    linkMap.set(lName, lGroup);
  }

  // Parse <joint> tree
  const joints: UrdfJointInfo[] = [];
  const jointEls = Array.from(robotEl.children).filter((el) => el.tagName === 'joint');
  for (const jEl of jointEls) {
    const jName = jEl.getAttribute('name') || `joint_${joints.length}`;
    const rawType = (jEl.getAttribute('type') || 'revolute') as UrdfJointInfo['type'];
    const parentName = jEl.querySelector('parent')?.getAttribute('link') || '';
    const childName = jEl.querySelector('child')?.getAttribute('link') || '';
    const parentGroup = linkMap.get(parentName);
    const childGroup = linkMap.get(childName);
    if (!parentGroup || !childGroup) continue;

    childLinks.add(childName);
    const originEl = jEl.querySelector('origin');
    const [ox, oy, oz] = parseVec3(originEl?.getAttribute('xyz'), [0, 0, 0]);
    const [rr, rp, ry] = parseVec3(originEl?.getAttribute('rpy'), [0, 0, 0]);
    const axis = parseVec3(jEl.querySelector('axis')?.getAttribute('xyz'), [0, 1, 0]);

    const limitEl = jEl.querySelector('limit');
    const lower = Number(limitEl?.getAttribute('lower'));
    const upper = Number(limitEl?.getAttribute('upper'));

    const pivotGroup = new THREE.Group();
    pivotGroup.name = `joint-${jName}`;
    pivotGroup.position.set(ox, oy, oz);
    pivotGroup.rotation.set(rr, rp, ry);

    // Subtle joint collar sphere
    const collar = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.5 })
    );
    pivotGroup.add(collar);

    const axisHelper = new THREE.AxesHelper(4.2);
    axisHelper.visible = false;
    pivotGroup.add(axisHelper);

    pivotGroup.add(childGroup);
    parentGroup.add(pivotGroup);

    if (rawType !== 'fixed') {
      joints.push({
        name: jName,
        type: rawType,
        lower: Number.isFinite(lower) ? lower : -3.14,
        upper: Number.isFinite(upper) ? upper : 3.14,
        value: 0,
        axis,
        pivotGroup,
        axisHelper,
      });
    }
  }

  // Attach root links
  let lastLink: THREE.Object3D = rootGroup;
  linkMap.forEach((grp, name) => {
    if (!childLinks.has(name)) {
      rootGroup.add(grp);
    }
    lastLink = grp;
  });

  // End-effector marker
  const eeNode = new THREE.Object3D();
  eeNode.position.set(0, 1.5, 0);
  lastLink.add(eeNode);

  return {
    robotName,
    group: rootGroup,
    joints,
    endEffector: eeNode,
    wireframeMeshes,
  };
}

export function applyUrdfJointValues(rig: UrdfRobotRig, values: number[]): void {
  for (let i = 0; i < rig.joints.length; i++) {
    const j = rig.joints[i];
    const val = clamp(values[i] ?? 0, j.lower, j.upper);
    j.value = val;

    if (j.type === 'prismatic') {
      // Translate relative to neutral origin (only axis offset added dynamically via child)
      const child = j.pivotGroup.children.find((c) => c.type === 'Group' && !c.name.startsWith('joint-'));
      if (child) {
        child.position.set(j.axis[0] * val, j.axis[1] * val, j.axis[2] * val);
      }
    } else {
      // Revolute / continuous rotation around local axis
      const [ax, ay, az] = j.axis;
      j.pivotGroup.rotation.set(ax * val, ay * val, az * val);
    }
  }
}
