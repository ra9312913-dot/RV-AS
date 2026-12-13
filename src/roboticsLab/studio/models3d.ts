// Procedural multi-part 3D hardware models for the Robotics Studio (grounded at y = 0, cm world units).
import * as THREE from 'three';
import {
  MAT_D_CM,
  MAT_W_CM,
  ObstacleBox,
  Point2D,
} from './arenaPhysics';
import {
  createBreadboardTexture,
  createCubeLabelTexture,
  createCuttingMatTexture,
  createLcdDisplayTexture,
} from './materials';

export interface ArenaFloorRig {
  group: THREE.Group;
}

export interface RoverRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  sonarCone: THREE.Mesh;
  sonarBeam: THREE.Mesh;
  sonarHit: THREE.Mesh;
  irBulbs: THREE.Mesh[];
  missionGroup: THREE.Group;
  beaconRing: THREE.Mesh | null;
}

export interface ArmBlockItem {
  id: string;
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  homeX: number;
  homeY: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  size: number;
  held: boolean;
}

export interface ArmRig {
  group: THREE.Group;
  yawGroup: THREE.Group;
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  wristGroup: THREE.Group;
  jawLeft: THREE.Mesh;
  jawRight: THREE.Mesh;
  targetRing: THREE.Mesh;
  blocks: ArmBlockItem[];
  trayPos: THREE.Vector3;
  baseHeight: number;
  l1: number;
  l2: number;
}

export interface CircuitLedNode {
  pin: number;
  bulbMat: THREE.MeshStandardMaterial;
  haloMesh: THREE.Mesh;
  color: THREE.Color;
}

export interface CircuitRig {
  group: THREE.Group;
  leds: CircuitLedNode[];
  rgbBulbMat: THREE.MeshStandardMaterial;
  rgbHalo: THREE.Mesh;
  servoHorn: THREE.Group;
  buttonCap: THREE.Mesh;
  potKnob: THREE.Group;
  buzzerRing: THREE.Mesh;
  lcdMat: THREE.MeshStandardMaterial;
  lcdUpdate: (grid: string[], pixels: Uint8Array, ready: boolean) => void;
}

export function buildArenaFloorGroup(
  anisotropy: number,
  allowShadows: boolean
): ArenaFloorRig {
  const group = new THREE.Group();
  group.name = 'arena-floor';

  const matTex = createCuttingMatTexture(anisotropy);
  const topMat = new THREE.MeshStandardMaterial({
    map: matTex,
    roughness: 0.82,
    metalness: 0.05,
  });

  // Top face sits cleanly at y = 0
  const matGeo = new THREE.BoxGeometry(MAT_W_CM, 0.8, MAT_D_CM);
  const matMesh = new THREE.Mesh(matGeo, topMat);
  matMesh.position.set(0, -0.4, 0);
  matMesh.receiveShadow = allowShadows;
  group.add(matMesh);

  // Outer anodized aluminum bevel tray
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.45,
    metalness: 0.55,
  });
  const baseTray = new THREE.Mesh(
    new THREE.BoxGeometry(MAT_W_CM + 3.2, 0.7, MAT_D_CM + 3.2),
    frameMat
  );
  baseTray.position.set(0, -0.78, 0);
  baseTray.receiveShadow = allowShadows;
  group.add(baseTray);

  return { group };
}

export function buildRoverRig(
  shadowTex: THREE.Texture,
  accentHex: string,
  allowShadows: boolean
): RoverRig {
  const group = new THREE.Group();
  group.name = 'rover-stage';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'rover-vehicle';
  group.add(bodyGroup);

  // Ground contact shadow plane
  const contactMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 11.2), contactMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.04;
  bodyGroup.add(contact);

  // Lower brushed aluminum chassis deck
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x262d38,
    roughness: 0.38,
    metalness: 0.65,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.42, 6.4), metalMat);
  deck.position.set(0, 1.45, 0);
  deck.castShadow = allowShadows;
  bodyGroup.add(deck);

  // Upper anodized accent canopy
  const accentColor = new THREE.Color(accentHex || '#e8652b');
  const canopyMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.34,
    metalness: 0.28,
  });
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.34, 4.9), canopyMat);
  canopy.position.set(-0.6, 2.35, 0);
  canopy.castShadow = allowShadows;
  bodyGroup.add(canopy);

  // 4 Brass standoffs
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a449,
    roughness: 0.28,
    metalness: 0.85,
  });
  const postGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.88, 10);
  const postCoords: [number, number][] = [
    [-3.4, -2.0],
    [-3.4, 2.0],
    [2.1, -2.0],
    [2.1, 2.0],
  ];
  for (let i = 0; i < postCoords.length; i++) {
    const post = new THREE.Mesh(postGeo, brassMat);
    post.position.set(postCoords[i][0], 1.9, postCoords[i][1]);
    bodyGroup.add(post);
  }

  // Controller PCB silhouette mounted on upper deck
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x0d7d8a,
    roughness: 0.45,
    metalness: 0.15,
  });
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 3.1), pcbMat);
  pcb.position.set(-0.7, 2.62, 0);
  bodyGroup.add(pcb);

  // Li-ion battery pack slung mid-deck
  const battMat = new THREE.MeshStandardMaterial({
    color: 0x1e4d9b,
    roughness: 0.5,
    metalness: 0.1,
  });
  const batt = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.72, 2.8), battMat);
  batt.position.set(-1.3, 1.9, 0);
  bodyGroup.add(batt);

  // 4 Rubber tires + metallic hub rims
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6df,
    roughness: 0.3,
    metalness: 0.78,
  });
  const tireGeo = new THREE.CylinderGeometry(1.42, 1.42, 0.9, 18);
  tireGeo.rotateX(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.96, 12);
  rimGeo.rotateX(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(1.22, 0.14, 1.02);

  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number][] = [
    [2.9, -3.55],
    [2.9, 3.55],
    [-2.9, -3.55],
    [-2.9, 3.55],
  ];
  for (let i = 0; i < wheelCoords.length; i++) {
    const wg = new THREE.Group();
    wg.position.set(wheelCoords[i][0], 1.42, wheelCoords[i][1]);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = allowShadows;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const spoke = new THREE.Mesh(spokeGeo, canopyMat);
    wg.add(tire, rim, spoke);
    bodyGroup.add(wg);
    wheels.push(wg);
  }

  // Front HC-SR04 Ultrasonic rangefinder module (pointing +X)
  const sonarBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1557a8,
    roughness: 0.45,
    metalness: 0.15,
  });
  const sonarBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.25, 3.1), sonarBlueMat);
  sonarBoard.position.set(4.8, 2.25, 0);
  bodyGroup.add(sonarBoard);

  const barrelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.75, 14);
  barrelGeo.rotateZ(Math.PI / 2);
  const eyeLeft = new THREE.Mesh(barrelGeo, rimMat);
  eyeLeft.position.set(5.2, 2.25, -0.82);
  const eyeRight = new THREE.Mesh(barrelGeo, rimMat);
  eyeRight.position.set(5.2, 2.25, 0.82);
  bodyGroup.add(eyeLeft, eyeRight);

  // Dynamic Sonar Cone + Beam + Hit Marker (oriented along +X from x = 5.5)
  const coneGeo = new THREE.ConeGeometry(1, 1, 16, 1, true);
  coneGeo.translate(0, -0.5, 0); // tip at origin, extends along -Y
  coneGeo.rotateZ(Math.PI / 2);  // extends along +X!
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sonarCone = new THREE.Mesh(coneGeo, coneMat);
  sonarCone.position.set(5.55, 2.25, 0);
  bodyGroup.add(sonarCone);

  const beamGeo = new THREE.BoxGeometry(1, 0.08, 0.08);
  beamGeo.translate(0.5, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.55,
  });
  const sonarBeam = new THREE.Mesh(beamGeo, beamMat);
  sonarBeam.position.set(5.55, 2.25, 0);
  bodyGroup.add(sonarBeam);

  const sonarHit = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xe8652b })
  );
  sonarHit.position.set(16, 2.25, 0);
  bodyGroup.add(sonarHit);

  // 3 Underside IR Sensor Array indicators (Left, Center, Right)
  const irBar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.25, 3.6), metalMat);
  irBar.position.set(4.5, 0.75, 0);
  bodyGroup.add(irBar);

  const irBulbs: THREE.Mesh[] = [];
  const irZ = [-1.25, 0, 1.25];
  for (let i = 0; i < 3; i++) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.6,
      roughness: 0.3,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bulbMat);
    bulb.position.set(4.55, 1.05, irZ[i]);
    bodyGroup.add(bulb);
    irBulbs.push(bulb);
  }

  const missionGroup = new THREE.Group();
  missionGroup.name = 'rover-mission-props';
  group.add(missionGroup);

  return {
    group,
    bodyGroup,
    wheels,
    sonarCone,
    sonarBeam,
    sonarHit,
    irBulbs,
    missionGroup,
    beaconRing: null,
  };
}

export function populateRoverMissionProps(
  rig: RoverRig,
  obstacles: ObstacleBox[],
  trackLoops: Point2D[][],
  goal: Point2D | null,
  allowShadows: boolean
): void {
  // Dispose previous mission children before rebuilding
  while (rig.missionGroup.children.length > 0) {
    const child = rig.missionGroup.children[0];
    rig.missionGroup.remove(child);
    child.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material.dispose();
      }
    });
  }
  rig.beaconRing = null;

  // Obstacle blocks (anodized slate-steel walls with orange warning top cap)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.5,
    metalness: 0.35,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xe8652b,
    roughness: 0.42,
    metalness: 0.15,
  });

  for (let i = 0; i < obstacles.length; i++) {
    const b = obstacles[i];
    const h = b.h || 6;
    const block = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, b.d), wallMat);
    block.position.set(b.x, h * 0.5, b.z);
    block.castShadow = allowShadows;
    block.receiveShadow = allowShadows;

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.94, 0.35, b.d * 0.94), capMat);
    topCap.position.set(0, h * 0.5 + 0.1, 0);
    block.add(topCap);

    rig.missionGroup.add(block);
  }

  // Raised black electrical tape track loop
  const tapeMat = new THREE.MeshStandardMaterial({
    color: 0x101318,
    roughness: 0.75,
    metalness: 0.05,
  });
  const trimMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.35,
  });

  for (let t = 0; t < trackLoops.length; t++) {
    const pts = trackLoops[t];
    if (pts.length < 3) continue;
    const curvePts = pts.map((p) => new THREE.Vector3(p.x, 0.12, p.z));
    const curve = new THREE.CatmullRomCurve3(curvePts, true);
    const tubeGeo = new THREE.TubeGeometry(curve, 96, 0.95, 6, true);
    tubeGeo.scale(1, 0.12, 1);
    const tapeMesh = new THREE.Mesh(tubeGeo, tapeMat);
    tapeMesh.position.y = 0.05;
    rig.missionGroup.add(tapeMesh);

    const guideGeo = new THREE.TubeGeometry(curve, 64, 0.18, 4, true);
    const guideMesh = new THREE.Mesh(guideGeo, trimMat);
    guideMesh.position.y = 0.16;
    rig.missionGroup.add(guideMesh);
  }

  // Goal beacon pylon
  if (goal) {
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0xe8652b,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const beaconBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.0, 0.5, 18),
      new THREE.MeshStandardMaterial({ color: 0x1f2630, roughness: 0.5, metalness: 0.4 })
    );
    beaconBase.position.set(goal.x, 0.25, goal.z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 8.5, 10), poleMat);
    pole.position.y = 4.25;
    beaconBase.add(pole);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xe8652b,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    orb.position.y = 8.8;
    beaconBase.add(orb);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.3, 4.1, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe8652b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(goal.x, 0.1, goal.z);
    rig.missionGroup.add(beaconBase, ring);
    rig.beaconRing = ring;
  }
}

export function buildArmRig(
  shadowTex: THREE.Texture,
  anisotropy: number,
  allowShadows: boolean
): ArmRig {
  const group = new THREE.Group();
  group.name = 'arm-stage';

  const baseHeight = 6.2;
  const l1 = 15.0;
  const l2 = 13.5;

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x202632,
    roughness: 0.42,
    metalness: 0.65,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd6dde8,
    roughness: 0.32,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xe8652b,
    roughness: 0.36,
    metalness: 0.28,
  });
  const servoBlue = new THREE.MeshStandardMaterial({
    color: 0x16529e,
    roughness: 0.45,
    metalness: 0.15,
  });

  // Base pedestal contact shadow
  const baseShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    })
  );
  baseShadow.rotation.x = -Math.PI / 2;
  baseShadow.position.y = 0.04;
  group.add(baseShadow);

  // Reach envelope guide ring on cutting mat
  const reachRing = new THREE.Mesh(
    new THREE.RingGeometry(l1 + l2 - 1.2, l1 + l2 - 0.7, 48),
    new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
    })
  );
  reachRing.rotation.x = -Math.PI / 2;
  reachRing.position.y = 0.06;
  group.add(reachRing);

  // Heavy fixed base flange
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, 1.8, 22), darkMetal);
  flange.position.y = 0.9;
  flange.castShadow = allowShadows;
  group.add(flange);

  // Yaw turret rotating around Y
  const yawGroup = new THREE.Group();
  yawGroup.position.set(0, 1.8, 0);
  group.add(yawGroup);

  const turret = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 2.4, 20), alloyMat);
  turret.position.y = 1.2;
  turret.castShadow = allowShadows;
  yawGroup.add(turret);

  // Shoulder yoke cheeks
  const yokeGeo = new THREE.BoxGeometry(2.6, 3.0, 0.8);
  const yokeA = new THREE.Mesh(yokeGeo, darkMetal);
  yokeA.position.set(0, 3.4, -1.7);
  const yokeB = new THREE.Mesh(yokeGeo, darkMetal);
  yokeB.position.set(0, 3.4, 1.7);
  yawGroup.add(yokeA, yokeB);

  const shoulderServo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.8), servoBlue);
  shoulderServo.position.set(0, 4.4, 0);
  yawGroup.add(shoulderServo);

  // Shoulder pivot (elevation around Z; arm extends along +X when shoulder=0)
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(0, baseHeight - 1.8, 0); // total world Y = baseHeight (6.2)
  yawGroup.add(shoulderPivot);

  const sHub = new THREE.Mesh(
    new THREE.CylinderGeometry(1.35, 1.35, 3.8, 16).rotateX(Math.PI / 2),
    accentMat
  );
  shoulderPivot.add(sHub);

  // Upper arm twin rails (L1 = 15.0 along +X)
  const upperRailGeo = new THREE.BoxGeometry(l1, 1.5, 0.48);
  const railFront = new THREE.Mesh(upperRailGeo, alloyMat);
  railFront.position.set(l1 * 0.5, 0, 1.15);
  railFront.castShadow = allowShadows;
  const railBack = new THREE.Mesh(upperRailGeo, alloyMat);
  railBack.position.set(l1 * 0.5, 0, -1.15);
  railBack.castShadow = allowShadows;

  const upperWeb = new THREE.Mesh(new THREE.BoxGeometry(l1 * 0.72, 0.9, 1.9), darkMetal);
  upperWeb.position.set(l1 * 0.5, 0, 0);
  shoulderPivot.add(railFront, railBack, upperWeb);

  // Elbow pivot at +L1 along X
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(l1, 0, 0);
  shoulderPivot.add(elbowPivot);

  const eHub = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 3.2, 16).rotateX(Math.PI / 2),
    accentMat
  );
  elbowPivot.add(eHub);

  const forearm = new THREE.Mesh(new THREE.BoxGeometry(l2, 1.2, 1.5), alloyMat);
  forearm.position.set(l2 * 0.5, 0, 0);
  forearm.castShadow = allowShadows;
  elbowPivot.add(forearm);

  // Parallel gripper wrist at +L2 along X
  const wristGroup = new THREE.Group();
  wristGroup.position.set(l2, 0, 0);
  elbowPivot.add(wristGroup);

  const wristBlock = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.7, 3.6), darkMetal);
  wristBlock.position.set(0.55, 0, 0);
  wristGroup.add(wristBlock);

  const jawGeo = new THREE.BoxGeometry(2.5, 0.75, 0.45);
  const jawLeft = new THREE.Mesh(jawGeo, accentMat);
  jawLeft.position.set(2.1, 0, -1.0);
  const jawRight = new THREE.Mesh(jawGeo, accentMat);
  jawRight.position.set(2.1, 0, 1.0);
  wristGroup.add(jawLeft, jawRight);

  // IK Target ring on floor
  const targetRing = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.2, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe8652b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    })
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.set(17, 0.09, -11);
  group.add(targetRing);

  // Drop tray at (-14, 0, 12) or (+14, 0, +13) inside front right quadrant
  const trayPos = new THREE.Vector3(14, 0, 13);
  const trayPlate = new THREE.Mesh(
    new THREE.BoxGeometry(11.5, 0.35, 9.5),
    new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.65, metalness: 0.35 })
  );
  trayPlate.position.set(trayPos.x, 0.18, trayPos.z);
  trayPlate.receiveShadow = allowShadows;
  group.add(trayPlate);

  const trayRim = new THREE.Mesh(
    new THREE.BoxGeometry(11.9, 0.55, 9.9),
    new THREE.MeshStandardMaterial({ color: 0xe8652b, roughness: 0.4, metalness: 0.2, wireframe: true })
  );
  trayRim.position.set(trayPos.x, 0.3, trayPos.z);
  group.add(trayRim);

  // 3 Graspable labeled payload cubes
  const cubeSpecs = [
    { id: 'B1', x: 18, z: -13, color: '#2563eb' },
    { id: 'B2', x: 22, z: -4, color: '#059669' },
    { id: 'B3', x: 13, z: -16, color: '#d97706' },
  ];
  const blocks: ArmBlockItem[] = [];
  const size = 3.2;

  for (let i = 0; i < cubeSpecs.length; i++) {
    const spec = cubeSpecs[i];
    const tex = createCubeLabelTexture(spec.id, spec.color, anisotropy);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.12 })
    );
    mesh.position.set(spec.x, size * 0.5, spec.z);
    mesh.castShadow = allowShadows;
    mesh.userData.pickBlockId = spec.id;
    group.add(mesh);

    const bShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 1.45, size * 1.45),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    );
    bShadow.rotation.x = -Math.PI / 2;
    bShadow.position.set(spec.x, 0.05, spec.z);
    group.add(bShadow);

    blocks.push({
      id: spec.id,
      mesh,
      shadow: bShadow,
      homeX: spec.x,
      homeY: size * 0.5,
      homeZ: spec.z,
      x: spec.x,
      y: size * 0.5,
      z: spec.z,
      size,
      held: false,
    });
  }

  return {
    group,
    yawGroup,
    shoulderPivot,
    elbowPivot,
    wristGroup,
    jawLeft,
    jawRight,
    targetRing,
    blocks,
    trayPos,
    baseHeight,
    l1,
    l2,
  };
}

export function buildCircuitBenchRig(
  shadowTex: THREE.Texture,
  anisotropy: number,
  allowShadows: boolean
): CircuitRig {
  const group = new THREE.Group();
  group.name = 'circuit-bench';

  // Soft breadboard contact shadow
  const bbShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 21),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  bbShadow.rotation.x = -Math.PI / 2;
  bbShadow.position.set(6, 0.04, 0);
  group.add(bbShadow);

  // 400-pt Solderless Breadboard
  const bbTex = createBreadboardTexture(anisotropy);
  const bbMat = new THREE.MeshStandardMaterial({
    map: bbTex,
    roughness: 0.62,
    metalness: 0.04,
  });
  const bbSideMat = new THREE.MeshStandardMaterial({
    color: 0xe6e1d3,
    roughness: 0.7,
    metalness: 0.04,
  });
  const bbMesh = new THREE.Mesh(
    new THREE.BoxGeometry(27, 1.8, 15.6),
    [bbSideMat, bbSideMat, bbMat, bbSideMat, bbSideMat, bbSideMat]
  );
  bbMesh.position.set(7.5, 0.9, 0.5);
  bbMesh.castShadow = allowShadows;
  bbMesh.receiveShadow = allowShadows;
  group.add(bbMesh);

  // Controller Board Carrier on left (-16.5, 0.6, 1)
  const mcuBase = new THREE.Mesh(
    new THREE.BoxGeometry(15.5, 0.5, 12.2),
    new THREE.MeshStandardMaterial({ color: 0x0d7d8a, roughness: 0.45, metalness: 0.18 })
  );
  mcuBase.position.set(-16.5, 0.5, 1.0);
  mcuBase.castShadow = allowShadows;
  group.add(mcuBase);

  const chip = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.65, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.6, metalness: 0.1 })
  );
  chip.position.set(-15.5, 1.0, 2.2);
  group.add(chip);

  const usb = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.8, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xc8ced6, roughness: 0.25, metalness: 0.85 })
  );
  usb.position.set(-23.2, 1.4, -1.5);
  group.add(usb);

  // Header sockets on controller PCB
  const hdrMat = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.7 });
  const hdrTop = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.8, 0.9), hdrMat);
  hdrTop.position.set(-14.5, 1.1, -4.3);
  const hdrBot = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.8, 0.9), hdrMat);
  hdrBot.position.set(-13.8, 1.1, 6.2);
  group.add(hdrTop, hdrBot);

  // LEDs mapped to Arduino pins D2, D3, D4, D5, D9, D13
  const ledDefs: { pin: number; hex: number; x: number; z: number }[] = [
    { pin: 2, hex: 0xef4444, x: -2.0, z: -2.0 },
    { pin: 3, hex: 0xf59e0b, x: 1.5, z: -2.0 },
    { pin: 4, hex: 0x22c55e, x: 5.0, z: -2.0 },
    { pin: 5, hex: 0x3b82f6, x: 8.5, z: -2.0 },
    { pin: 9, hex: 0xa855f7, x: 12.2, z: -2.0 },
    { pin: 13, hex: 0xf97316, x: -12.5, z: -2.8 }, // built-in LED on board
  ];

  const leds: CircuitLedNode[] = [];
  const legMat = new THREE.MeshStandardMaterial({ color: 0xcfd4db, metalness: 0.85, roughness: 0.25 });

  for (let i = 0; i < ledDefs.length; i++) {
    const def = ledDefs[i];
    const col = new THREE.Color(def.hex);
    const baseY = def.pin === 13 ? 0.8 : 1.8;

    const bulbMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.08,
      roughness: 0.22,
      metalness: 0.05,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), bulbMat);
    dome.position.set(def.x, baseY + 1.0, def.z);
    group.add(dome);

    if (def.pin !== 13) {
      const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), legMat);
      legA.position.set(def.x - 0.2, baseY + 0.45, def.z);
      const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), legMat);
      legB.position.set(def.x + 0.2, baseY + 0.45, def.z);
      group.add(legA, legB);
    }

    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 10, 8),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    halo.position.copy(dome.position);
    group.add(halo);

    leds.push({ pin: def.pin, bulbMat, haloMesh: halo, color: col });
  }

  // RGB Diffused Common Cathode LED (Pins 6, 10, 11)
  const rgbBulbMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x000000,
    emissiveIntensity: 0.2,
    roughness: 0.25,
  });
  const rgbDome = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), rgbBulbMat);
  rgbDome.position.set(16.2, 2.9, -2.0);
  group.add(rgbDome);

  const rgbHalo = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  rgbHalo.position.copy(rgbDome.position);
  group.add(rgbHalo);

  // Tactile Pushbutton (Pin 2 / Pin 7 interactive click target)
  const btnHousing = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.9, 2.6),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.55 })
  );
  btnHousing.position.set(-1.5, 2.25, 3.6);
  group.add(btnHousing);

  const buttonCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.92, 0.75, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
  );
  buttonCap.position.set(-1.5, 2.9, 3.6);
  buttonCap.userData.circuitControl = 'button';
  group.add(buttonCap);

  // Rotary Potentiometer (A0)
  const potBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 1.75, 1.1, 18),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
  );
  potBase.position.set(5.2, 2.35, 3.6);
  potBase.userData.circuitControl = 'pot';
  group.add(potBase);

  const potKnob = new THREE.Group();
  potKnob.position.set(5.2, 3.2, 3.6);
  const knobBody = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.2, 1.1, 16),
    new THREE.MeshStandardMaterial({ color: 0x22252d, roughness: 0.4, metalness: 0.25 })
  );
  const knobPointer = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.22, 1.05),
    new THREE.MeshStandardMaterial({ color: 0xe8652b, roughness: 0.3 })
  );
  knobPointer.position.set(0, 0.55, -0.45);
  potKnob.add(knobBody, knobPointer);
  group.add(potKnob);

  // Piezo Buzzer (Pins 8 & 9)
  const buzzer = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 1.9, 1.35, 18),
    new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.5 })
  );
  buzzer.position.set(12.2, 2.48, 3.6);
  group.add(buzzer);

  const buzzerRing = new THREE.Mesh(
    new THREE.RingGeometry(2.1, 2.75, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe8652b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  buzzerRing.rotation.x = -Math.PI / 2;
  buzzerRing.position.set(12.2, 3.2, 3.6);
  group.add(buzzerRing);

  // SG90 Micro Servo with animated horn
  const servoBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 4.4, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x1d68c4, roughness: 0.42 })
  );
  servoBody.position.set(10.5, 2.2, -13.2);
  servoBody.castShadow = allowShadows;
  group.add(servoBody);

  const servoGear = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 0.8, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  servoGear.position.set(12.0, 4.7, -13.2);
  group.add(servoGear);

  const servoHorn = new THREE.Group();
  servoHorn.position.set(12.0, 5.2, -13.2);
  const hornArm = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.35, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  );
  hornArm.position.set(1.3, 0, 0);
  const hornCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.45, 14),
    new THREE.MeshStandardMaterial({ color: 0xe8652b, roughness: 0.3 })
  );
  servoHorn.add(hornArm, hornCenter);
  group.add(servoHorn);

  // PCD8544 84x48 Graphical LCD module mounted above breadboard
  const lcdFrame = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 0.9, 8.2),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.48 })
  );
  lcdFrame.position.set(-4.5, 1.1, -13.0);
  lcdFrame.rotation.x = 0.28;
  lcdFrame.castShadow = allowShadows;
  group.add(lcdFrame);

  const { texture: lcdTex, update: lcdUpdate } = createLcdDisplayTexture();
  const lcdMat = new THREE.MeshStandardMaterial({
    map: lcdTex,
    roughness: 0.35,
    metalness: 0.05,
    emissive: 0x1a3022,
    emissiveIntensity: 0.25,
  });
  const lcdScreen = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.5), lcdMat);
  lcdScreen.rotation.x = -Math.PI / 2;
  lcdScreen.position.set(0, 0.52, 0);
  lcdFrame.add(lcdScreen);

  // Silicone jumper wire arcs between controller PCB & breadboard/servo
  const wireSpecs: { from: [number, number, number]; to: [number, number, number]; color: number; h: number }[] = [
    { from: [-11.5, 1.3, -4.3], to: [-2.0, 1.8, -3.2], color: 0xef4444, h: 4.5 },
    { from: [-12.5, 1.3, -4.3], to: [1.5, 1.8, -3.2], color: 0xf59e0b, h: 5.2 },
    { from: [-13.5, 1.3, -4.3], to: [5.0, 1.8, -3.2], color: 0x22c55e, h: 5.8 },
    { from: [-14.5, 1.3, -4.3], to: [8.5, 1.8, -3.2], color: 0x3b82f6, h: 6.4 },
    { from: [-10.0, 1.3, -4.3], to: [10.0, 2.2, -12.0], color: 0xe8652b, h: 5.5 },
    { from: [-11.5, 1.3, 6.2], to: [5.2, 1.8, 6.2], color: 0x10b981, h: 4.0 },
    { from: [-13.5, 1.3, 6.2], to: [-1.5, 1.8, 5.8], color: 0x2563eb, h: 3.6 },
  ];

  for (let i = 0; i < wireSpecs.length; i++) {
    const w = wireSpecs[i];
    const midX = (w.from[0] + w.to[0]) * 0.5;
    const midZ = (w.from[2] + w.to[2]) * 0.5;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(w.from[0], w.from[1], w.from[2]),
      new THREE.Vector3(midX, w.h, midZ),
      new THREE.Vector3(w.to[0], w.to[1], w.to[2])
    );
    const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.14, 6, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: w.color,
      roughness: 0.55,
      metalness: 0.05,
    });
    group.add(new THREE.Mesh(tubeGeo, tubeMat));
  }

  return {
    group,
    leds,
    rgbBulbMat,
    rgbHalo,
    servoHorn,
    buttonCap,
    potKnob,
    buzzerRing,
    lcdMat,
    lcdUpdate,
  };
}
