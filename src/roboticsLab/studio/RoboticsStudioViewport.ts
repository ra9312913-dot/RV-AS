// Single-WebGLRenderer 3D Robotics Studio engine for low-RAM tablets (2 GB Android 8.1+ safe).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getSafeDpr, isLowRamDevice } from '../../utils/deviceMemory';
import {
  ArmWaypoint,
  castSonarRay3D,
  circleIntersectsBox2D,
  clamp,
  MAT_HALF_D,
  MAT_HALF_W,
  minDistToTracks,
  MissionId,
  moveAngleToward,
  ROVER_MISSIONS,
  RoverCameraMode,
  RoverParams,
  solveArmIK3D,
  StudioMode,
  wrapAngle,
} from './arenaPhysics';
import {
  createContactShadowTexture,
  detectSoftwareWebGL,
  disposeObject3D,
} from './materials';
import {
  ArenaFloorRig,
  ArmRig,
  buildArenaFloorGroup,
  buildArmRig,
  buildCircuitBenchRig,
  buildRoverRig,
  CircuitRig,
  populateRoverMissionProps,
  RoverRig,
} from './models3d';
import {
  applyUrdfJointValues,
  ARM_ZOO_PRESETS,
  buildHexapodRig,
  buildUrdfRobotFromXml,
  HexapodParams,
  HexapodRig,
  HexapodState,
  HexapodTelemetry,
  stepHexapodKinematics,
  UrdfRobotRig,
} from './extraRobots3d';

export interface BoardBuildResult {
  group: THREE.Group;
  parts: Record<string, { id: string; objects: THREE.Object3D[]; center?: THREE.Vector3 }>;
  pins: { x: number; y: number; name: string; fn: string; kind: string }[];
  w: number;
  h: number;
  t: number;
  dispose: () => void;
}

export interface BoardDefinition {
  id: string;
  name: string;
  maker: string;
  year: number;
  tagline: string;
  level: string;
  accent: string;
  summary: string;
  specs: [string, string][];
  compare: Record<string, string>;
  highlights: string[];
  cautions: string[];
  uses: string[];
  facts?: string[];
  parts: Record<string, { name: string; text: string }>;
  partOrder: string[];
  pinNotes: { title: string; text: string }[];
  code: { title: string; lang: string; src: string };
  quiz: { q: string; part: string; hint: string }[];
  build: (opts?: { quality?: number }) => BoardBuildResult;
}

export interface RoverTelemetry {
  x: number;
  z: number;
  headingDeg: number;
  sonarCm: number;
  irL: boolean;
  irC: boolean;
  irR: boolean;
  speedL: number;
  speedR: number;
  goalDistCm: number | null;
  goalReached: boolean;
}

export interface ArmTelemetry {
  x: number;
  y: number;
  z: number;
  yawDeg: number;
  shoulderDeg: number;
  elbowDeg: number;
  clamped: boolean;
  heldBlockId: string | null;
  gripOpen: boolean;
}

export interface CircuitHardwareSnapshot {
  pwmOut: Uint8Array;
  digitalOut: Uint8Array;
  servoAngle: number;
  toneFreq: number;
  buttonPressed: boolean;
  potVal: number;
  lcdReady: boolean;
  lcdGrid: string[];
  lcdPixels: Uint8Array;
}

export interface PinHoverInfo {
  name: string;
  fn: string;
  kind: string;
  clientX: number;
  clientY: number;
}

export interface StudioCallbacks {
  onPartSelect?: (partId: string | null) => void;
  onPinHover?: (pin: PinHoverInfo | null) => void;
  onRoverTelemetry?: (t: RoverTelemetry) => void;
  onArmTelemetry?: (t: ArmTelemetry) => void;
  onCircuitButtonToggle?: () => void;
  onCircuitPotStep?: () => void;
  onArmTargetPicked?: (x: number, y: number, z: number) => void;
  onHexapodTelemetry?: (t: HexapodTelemetry) => void;
  onUrdfTelemetry?: (info: {
    robotName: string;
    joints: { name: string; type: string; lower: number; upper: number; value: number }[];
    eePos: [number, number, number];
    error?: string;
  }) => void;
}

export type CameraPreset = 'iso' | 'top' | 'front' | 'side' | 'close';

// Pre-allocated scratch math helpers (zero per-frame allocations)
const _raycaster = new THREE.Raycaster();
const _ptr = new THREE.Vector2();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class RoboticsStudioViewport {
  private host: HTMLElement;
  private callbacks: StudioCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private lowRam: boolean;
  private maxAniso: number;
  private shadowTex: THREE.CanvasTexture;
  private floorRig: ArenaFloorRig;
  private resizeObserver: ResizeObserver | null = null;
  private dirLight: THREE.DirectionalLight;

  // Mode state (only active mode rig exists in memory!)
  private mode: StudioMode = 'boards';
  private boardDef: BoardDefinition | null = null;
  private boardBuilt: BoardBuildResult | null = null;
  private boardWrapper: THREE.Group | null = null;
  private boardPartBaseY = new Map<THREE.Object3D, number>();
  private boardSelectedPartId: string | null = null;
  private boardHighlightSaved = new Map<THREE.Mesh, THREE.Color>();
  private boardScale = 0.52;
  private explodeCur = 0;
  private explodeTarget = 0;

  private roverRig: RoverRig | null = null;
  private roverRunning = true;
  private roverMissionId: MissionId = 'line';
  private roverCameraMode: RoverCameraMode = 'orbit';
  private roverParams: RoverParams = { ...ROVER_MISSIONS[0].defaults };
  private roverState = {
    x: 32.8,
    z: 0,
    heading: Math.PI / 2,
    avoidTimer: 0,
    avoidTurnSign: 1,
    lastIrErr: 0,
    wheelPhaseL: 0,
    wheelPhaseR: 0,
    goalReached: false,
    manualFwd: 0,
    manualTurn: 0,
  };

  private armRig: ArmRig | null = null;
  private armTarget = { x: 18, y: 8.5, z: -13, elbowUp: true, gripOpen: true };
  private armPose = { yaw: 0, shoulder: 0.7, elbow: -1.1, jawOffset: 1.0 };
  private armAutoPhase = 0;
  private armAutoActive = false;
  private armSeqActive = false;
  private armWaypoints: ArmWaypoint[] = [];
  private armSeqIndex = 0;
  private armSeqHoldTimer = 0;
  private armDropBlocks = 0;

  private circuitRig: CircuitRig | null = null;
  private circuitAnimPhase = 0;
  private circuitLcdSig = '';
  private circuitRunning = true;

  private hexapodRig: HexapodRig | null = null;
  private hexapodParams: HexapodParams = {
    gait: 'tripod',
    bodyHeightCm: 6.2,
    pitchDeg: 0,
    rollDeg: 0,
    strideCm: 2.8,
    speedScale: 1.0,
  };
  private hexapodState: HexapodState = {
    x: 0,
    z: 0,
    heading: 0,
    phase: 0,
    fwdCmd: 0,
    turnCmd: 0,
    autoCruise: true,
  };

  private urdfRig: UrdfRobotRig | null = null;
  private urdfXml: string = ARM_ZOO_PRESETS[0].urdfXml;
  private urdfJointVals: number[] = ARM_ZOO_PRESETS[0].poses[0].values.slice();
  private urdfShowAxes = true;
  private urdfShowWireframe = false;

  // Camera smooth flight target
  private camFlyPos: THREE.Vector3 | null = null;
  private camFlyTarget: THREE.Vector3 | null = null;

  // Render scheduler & pacing
  private rafId: number | null = null;
  private disposed = false;
  private lastTickMs = 0;
  private needsRender = true;
  private telemetryTimer = 0;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(host: HTMLElement, callbacks: StudioCallbacks = {}) {
    this.host = host;
    this.callbacks = callbacks;
    this.lowRam = isLowRamDevice();

    const width = Math.max(320, host.clientWidth || 640);
    const height = Math.max(240, host.clientHeight || 480);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // determined below after probing context safely
      powerPreference: 'default',
      alpha: false,
    });

    this.isSoftwareGl = detectSoftwareWebGL(this.renderer);
    if (!this.lowRam && !this.isSoftwareGl) {
      // Hardware GPU with >= 4GB RAM can afford smoother MSAA; re-create once if needed or keep fast crisp DPR
      this.renderer.setPixelRatio(Math.min(1.5, getSafeDpr()));
    } else {
      this.renderer.setPixelRatio(1);
    }

    this.maxAniso = this.lowRam || this.isSoftwareGl
      ? 1
      : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.setSize(width, height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = this.renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.touchAction = 'none';
    host.appendChild(dom);

    this.scene = new THREE.Scene();
    const bgHex = 0x11151d;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, 0.0042);

    // Build neutral studio environment once, then dispose generator immediately
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    const envTex = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = envTex;
    pmrem.dispose();
    room.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material.dispose();
      }
    });

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.4, 380);
    this.camera.position.set(34, 29, 40);

    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 135;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    // Studio key + hemisphere fill + cool rim light
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x22262e, 0.72);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfff4e6, 2.15);
    this.dirLight.position.set(28, 46, 26);
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(512, 512);
      this.dirLight.shadow.camera.near = 6;
      this.dirLight.shadow.camera.far = 140;
      const sBound = 48;
      this.dirLight.shadow.camera.left = -sBound;
      this.dirLight.shadow.camera.right = sBound;
      this.dirLight.shadow.camera.top = sBound;
      this.dirLight.shadow.camera.bottom = -sBound;
      this.dirLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.dirLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-34, 22, -28);
    this.scene.add(rimLight);

    // Shared compact textures & workbench floor
    this.shadowTex = createContactShadowTexture();
    this.floorRig = buildArenaFloorGroup(this.maxAniso, !this.isSoftwareGl);
    this.scene.add(this.floorRig.group);

    // Bind canvas events
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerleave', this.onPointerLeave);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(host);
    }

    this.lastTickMs = performance.now();
    this.startLoop();
  }

  public isSoftwareRenderer(): boolean {
    return this.isSoftwareGl;
  }

  public handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(320, this.host.clientWidth || 640);
    const height = Math.max(240, this.host.clientHeight || 480);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  public requestRender(): void {
    this.needsRender = true;
    if (this.rafId === null && !this.disposed) {
      this.startLoop();
    }
  }

  public setMode(mode: StudioMode, boardDef: BoardDefinition): void {
    const modeChanged = this.mode !== mode;
    this.mode = mode;

    // Clear previous non-active stage rigs cleanly
    if (modeChanged) {
      this.teardownActiveModeRig();
      this.callbacks.onPinHover?.(null);
      this.callbacks.onPartSelect?.(null);
    }

    this.floorRig.group.visible = mode !== 'boards';
    this.controls.maxPolarAngle = mode === 'boards' ? Math.PI * 0.92 : Math.PI * 0.48;

    if (mode === 'boards') {
      this.mountBoard(boardDef);
      this.applyCameraPreset('iso');
    } else if (mode === 'rover') {
      this.roverRig = buildRoverRig(this.shadowTex, boardDef.accent, !this.isSoftwareGl);
      this.scene.add(this.roverRig.group);
      this.setRoverMission(this.roverMissionId);
      this.applyCameraPreset('iso');
    } else if (mode === 'arm') {
      this.armRig = buildArmRig(this.shadowTex, this.maxAniso, !this.isSoftwareGl);
      this.scene.add(this.armRig.group);
      this.resetArmScene();
      this.applyCameraPreset('iso');
    } else if (mode === 'circuit') {
      this.circuitRig = buildCircuitBenchRig(this.shadowTex, this.maxAniso, !this.isSoftwareGl);
      this.scene.add(this.circuitRig.group);
      this.applyCameraPreset('iso');
    } else if (mode === 'hexapod') {
      this.hexapodRig = buildHexapodRig(this.shadowTex, !this.isSoftwareGl);
      this.scene.add(this.hexapodRig.group);
      stepHexapodKinematics(this.hexapodRig, this.hexapodState, this.hexapodParams, 0.016);
      this.applyCameraPreset('iso');
    } else if (mode === 'zoo') {
      this.mountUrdfRobot(this.urdfXml, this.urdfJointVals);
      this.applyCameraPreset('iso');
    }

    this.requestRender();
  }

  public setBoard(boardDef: BoardDefinition): void {
    if (this.mode === 'boards') {
      this.mountBoard(boardDef);
      this.requestRender();
    } else if (this.mode === 'rover') {
      this.boardDef = boardDef;
    }
  }

  private teardownActiveModeRig(): void {
    if (this.boardBuilt) {
      if (this.boardWrapper) this.scene.remove(this.boardWrapper);
      this.boardBuilt.dispose();
      this.boardBuilt = null;
      this.boardWrapper = null;
      this.boardPartBaseY.clear();
      this.boardHighlightSaved.clear();
      this.boardSelectedPartId = null;
    }
    if (this.roverRig) {
      this.scene.remove(this.roverRig.group);
      disposeObject3D(this.roverRig.group);
      this.roverRig = null;
    }
    if (this.armRig) {
      this.scene.remove(this.armRig.group);
      disposeObject3D(this.armRig.group);
      this.armRig = null;
      this.armAutoActive = false;
      this.armSeqActive = false;
    }
    if (this.circuitRig) {
      this.scene.remove(this.circuitRig.group);
      disposeObject3D(this.circuitRig.group);
      this.circuitRig = null;
      this.circuitLcdSig = '';
    }
    if (this.hexapodRig) {
      this.scene.remove(this.hexapodRig.group);
      disposeObject3D(this.hexapodRig.group);
      this.hexapodRig = null;
    }
    if (this.urdfRig) {
      this.scene.remove(this.urdfRig.group);
      disposeObject3D(this.urdfRig.group);
      this.urdfRig = null;
    }
  }

  // ==================== 3D BOARDS MODE ====================
  private mountBoard(boardDef: BoardDefinition): void {
    if (this.boardBuilt) {
      if (this.boardWrapper) this.scene.remove(this.boardWrapper);
      this.boardBuilt.dispose();
      this.boardBuilt = null;
      this.boardWrapper = null;
      this.boardPartBaseY.clear();
      this.boardHighlightSaved.clear();
      this.boardSelectedPartId = null;
    }

    this.boardDef = boardDef;
    const quality = this.lowRam || this.isSoftwareGl ? 0.45 : 0.72;
    const built = boardDef.build({ quality });
    this.boardBuilt = built;

    const maxSpanMm = Math.max(built.w, built.h, 40);
    this.boardScale = 36 / maxSpanMm;

    const wrapper = new THREE.Group();
    wrapper.name = 'board-stage-wrapper';
    wrapper.scale.setScalar(this.boardScale);
    wrapper.add(built.group);
    this.scene.add(wrapper);
    this.boardWrapper = wrapper;

    // Cache original local Y for smooth exploded view
    built.group.children.forEach((child) => {
      if (!child.userData.isPCB) {
        this.boardPartBaseY.set(child, child.position.y);
      }
    });

    this.explodeCur = 0;
    this.applyExplodeOffsets(0);
  }

  public setExplode(amount: number): void {
    this.explodeTarget = clamp(amount, 0, 1);
    this.requestRender();
  }

  public selectBoardPart(partId: string | null): void {
    this.clearBoardHighlight();
    this.boardSelectedPartId = partId;
    if (!partId || !this.boardBuilt) {
      this.requestRender();
      return;
    }
    const entry = this.boardBuilt.parts[partId];
    if (!entry) return;

    for (let i = 0; i < entry.objects.length; i++) {
      entry.objects[i].traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material && !Array.isArray(mesh.material)) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat.emissive) {
            if (!this.boardHighlightSaved.has(mesh)) {
              this.boardHighlightSaved.set(mesh, mat.emissive.clone());
            }
            mat.emissive.setHex(0xe8652b);
            mat.emissiveIntensity = 0.55;
          }
        }
      });
    }
    this.requestRender();
  }

  private clearBoardHighlight(): void {
    this.boardHighlightSaved.forEach((savedCol, mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat && mat.emissive) {
        mat.emissive.copy(savedCol);
        mat.emissiveIntensity = savedCol.getHex() === 0 ? 0 : 0.4;
      }
    });
    this.boardHighlightSaved.clear();
  }

  private applyExplodeOffsets(amt: number): void {
    if (!this.boardBuilt) return;
    let idx = 0;
    this.boardBuilt.group.children.forEach((child) => {
      if (child.userData.isPCB) return;
      const baseY = this.boardPartBaseY.get(child) ?? 0;
      const layer = 8 + (idx % 5) * 4.2;
      const dir = child.userData.place?.side === 'bottom' ? -1 : 1;
      child.position.y = baseY + amt * layer * dir;
      idx++;
    });
  }

  // ==================== CAMERA PRESETS ====================
  public applyCameraPreset(preset: CameraPreset): void {
    const t = new THREE.Vector3(0, 0, 0);
    const p = new THREE.Vector3(34, 29, 40);

    if (this.mode === 'boards') {
      t.set(0, 1.5, 0);
      if (preset === 'top') p.set(0, 48, 0.5);
      else if (preset === 'front') p.set(0, 16, 42);
      else if (preset === 'side') p.set(42, 16, 0);
      else if (preset === 'close') p.set(16, 15, 20);
      else p.set(28, 25, 32);
    } else if (this.mode === 'rover') {
      t.set(0, 1.5, 0);
      if (preset === 'top') p.set(0, 86, 0.8);
      else if (preset === 'front') p.set(0, 26, 72);
      else if (preset === 'side') p.set(74, 26, 0);
      else if (preset === 'close') {
        t.set(this.roverState.x, 2, this.roverState.z);
        p.set(this.roverState.x + 16, 13, this.roverState.z + 18);
      } else {
        p.set(0, 48, 56);
      }
    } else if (this.mode === 'arm') {
      t.set(8, 8, 0);
      if (preset === 'top') p.set(8, 60, 0.6);
      else if (preset === 'front') p.set(8, 20, 48);
      else if (preset === 'side') p.set(52, 20, 0);
      else if (preset === 'close') p.set(22, 18, 24);
      else p.set(28, 28, 36);
    } else if (this.mode === 'circuit') {
      t.set(-1, 2, -2);
      if (preset === 'top') p.set(-1, 56, 0.6);
      else if (preset === 'front') p.set(-1, 22, 46);
      else if (preset === 'side') p.set(46, 22, -2);
      else if (preset === 'close') p.set(8, 17, 22);
      else p.set(-4, 30, 38);
    } else if (this.mode === 'hexapod') {
      t.set(0, 4, 0);
      if (preset === 'top') p.set(0, 62, 0.5);
      else p.set(22, 22, 30);
    } else if (this.mode === 'zoo') {
      t.set(0, 12, 0);
      if (preset === 'top') p.set(0, 58, 0.6);
      else p.set(28, 26, 36);
    }

    this.camFlyPos = p;
    this.camFlyTarget = t;
    this.requestRender();
  }

  // ==================== 3D ROVER MODE ====================
  public setRoverMission(missionId: MissionId): void {
    this.roverMissionId = missionId;
    const preset = ROVER_MISSIONS.find((m) => m.id === missionId) || ROVER_MISSIONS[0];
    this.roverParams = { ...preset.defaults };
    this.resetRoverState();

    if (this.roverRig) {
      populateRoverMissionProps(
        this.roverRig,
        preset.obstacles,
        preset.trackLoops,
        preset.goal,
        !this.isSoftwareGl
      );
      this.syncRoverMeshes(0.016, false, false, false, 30);
    }
    this.requestRender();
  }

  public resetRoverState(): void {
    const preset = ROVER_MISSIONS.find((m) => m.id === this.roverMissionId) || ROVER_MISSIONS[0];
    this.roverState = {
      x: preset.start.x,
      z: preset.start.z,
      heading: preset.start.heading,
      avoidTimer: 0,
      avoidTurnSign: 1,
      lastIrErr: 0,
      wheelPhaseL: 0,
      wheelPhaseR: 0,
      goalReached: false,
      manualFwd: 0,
      manualTurn: 0,
    };
    this.requestRender();
  }

  public setRoverRunning(running: boolean): void {
    this.roverRunning = running;
    this.requestRender();
  }

  public setRoverParams(params: RoverParams): void {
    this.roverParams = { ...params };
    this.requestRender();
  }

  public setRoverCameraMode(camMode: RoverCameraMode): void {
    this.roverCameraMode = camMode;
    if (camMode === 'top') this.applyCameraPreset('top');
    else if (camMode === 'orbit') this.applyCameraPreset('iso');
    this.requestRender();
  }

  public setRoverManualInput(fwd: number, turn: number): void {
    this.roverState.manualFwd = clamp(fwd, -1, 1);
    this.roverState.manualTurn = clamp(turn, -1, 1);
    this.requestRender();
  }

  private stepRoverPhysics(dt: number): void {
    if (!this.roverRig) return;
    const preset = ROVER_MISSIONS.find((m) => m.id === this.roverMissionId) || ROVER_MISSIONS[0];
    const st = this.roverState;
    const params = this.roverParams;

    // 3 underside IR sensor positions
    const cosH = Math.cos(st.heading);
    const sinH = Math.sin(st.heading);
    const probeFwd = 4.6;
    const probeLat = 1.25;

    const sampleTape = (lat: number) => {
      if (!preset.trackLoops.length) return false;
      const sx = st.x + cosH * probeFwd - sinH * lat;
      const sz = st.z + sinH * probeFwd + cosH * lat;
      return minDistToTracks(sx, sz, preset.trackLoops) <= 1.45;
    };

    const irL = sampleTape(-probeLat);
    const irC = sampleTape(0);
    const irR = sampleTape(probeLat);

    // Front ultrasonic cast from bumper (+5.5cm along heading)
    const sonarOx = st.x + cosH * 5.2;
    const sonarOz = st.z + sinH * 5.2;
    const sonar = castSonarRay3D(sonarOx, sonarOz, st.heading, 65, preset.obstacles);

    let speedL = 0;
    let speedR = 0;
    const maxSpeedCm = (params.basePwm / 255) * 32;

    if (this.roverRunning) {
      if (this.roverMissionId === 'manual') {
        const lin = st.manualFwd * maxSpeedCm;
        const rot = st.manualTurn * 16;
        speedL = lin - rot;
        speedR = lin + rot;
      } else if (this.roverMissionId === 'line') {
        let err = 0;
        if (irL && !irR) err = -1;
        else if (irR && !irL) err = 1;
        else if (!irL && !irC && !irR) err = st.lastIrErr >= 0 ? 1.45 : -1.45;
        else if (irL && irC) err = -0.5;
        else if (irR && irC) err = 0.5;

        const dErr = (err - st.lastIrErr) / Math.max(dt, 0.016);
        st.lastIrErr = err;
        const corr = params.kp * err * 9.5 + params.kd * dErr * 0.45;
        speedL = clamp(maxSpeedCm + corr, -maxSpeedCm * 0.4, maxSpeedCm * 1.3);
        speedR = clamp(maxSpeedCm - corr, -maxSpeedCm * 0.4, maxSpeedCm * 1.3);
      } else {
        // Avoid / Maze / Beacon autonomous steering
        if (st.avoidTimer > 0) {
          st.avoidTimer -= dt;
          if (st.avoidTimer > 0.35) {
            speedL = -11;
            speedR = -11;
          } else {
            const turnRate = (params.turnDeg / 70) * 14;
            speedL = st.avoidTurnSign * turnRate;
            speedR = -st.avoidTurnSign * turnRate;
          }
        } else if (sonar.distCm < params.avoidCm) {
          // Probe left vs right clearance to choose smarter turn direction
          const leftClear = castSonarRay3D(sonarOx, sonarOz, st.heading - 0.65, 50, preset.obstacles).distCm;
          const rightClear = castSonarRay3D(sonarOx, sonarOz, st.heading + 0.65, 50, preset.obstacles).distCm;
          st.avoidTurnSign = rightClear > leftClear ? 1 : -1;
          st.avoidTimer = 0.72;
        } else if (preset.goal && !st.goalReached) {
          const desired = Math.atan2(preset.goal.z - st.z, preset.goal.x - st.x);
          const diff = wrapAngle(desired - st.heading);
          const steer = clamp(diff * params.kp * 5.2, -11, 11);
          speedL = maxSpeedCm + steer;
          speedR = maxSpeedCm - steer;
        } else if (!st.goalReached) {
          speedL = maxSpeedCm;
          speedR = maxSpeedCm;
        }
      }

      // Differential kinematics update
      const vLin = (speedL + speedR) * 0.5;
      const omega = (speedR - speedL) / 7.2; // track width ~7.2 cm
      const nextHeading = wrapAngle(st.heading + omega * dt);
      const nextX = st.x + Math.cos(nextHeading) * vLin * dt;
      const nextZ = st.z + Math.sin(nextHeading) * vLin * dt;

      const boundX = MAT_HALF_W - 6;
      const boundZ = MAT_HALF_D - 6;
      let blocked =
        Math.abs(nextX) > boundX || Math.abs(nextZ) > boundZ;

      if (!blocked) {
        for (let i = 0; i < preset.obstacles.length; i++) {
          if (circleIntersectsBox2D(nextX, nextZ, 4.4, preset.obstacles[i])) {
            blocked = true;
            break;
          }
        }
      }

      st.heading = nextHeading;
      if (!blocked) {
        st.x = nextX;
        st.z = nextZ;
      } else if (this.roverMissionId !== 'manual' && st.avoidTimer <= 0) {
        st.avoidTurnSign = -st.avoidTurnSign;
        st.avoidTimer = 0.65;
      }

      st.wheelPhaseL += (speedL * dt) / 1.42;
      st.wheelPhaseR += (speedR * dt) / 1.42;
    }

    let goalDistCm: number | null = null;
    if (preset.goal) {
      goalDistCm = Math.hypot(preset.goal.x - st.x, preset.goal.z - st.z);
      st.goalReached = goalDistCm < 5.5;
    } else {
      st.goalReached = false;
    }

    this.syncRoverMeshes(dt, irL, irC, irR, sonar.distCm);

    // Optional Chase Camera
    if (this.roverCameraMode === 'chase') {
      const camX = st.x - Math.cos(st.heading) * 24;
      const camZ = st.z - Math.sin(st.heading) * 24;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 16, 6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 6, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, st.x + Math.cos(st.heading) * 8, 7, dt);
      this.controls.target.y = 2;
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, st.z + Math.sin(st.heading) * 8, 7, dt);
    }

    this.telemetryTimer += dt;
    if (this.telemetryTimer > 0.08) {
      this.telemetryTimer = 0;
      this.callbacks.onRoverTelemetry?.({
        x: st.x,
        z: st.z,
        headingDeg: Math.round((st.heading * 180) / Math.PI),
        sonarCm: Number(sonar.distCm.toFixed(1)),
        irL,
        irC,
        irR,
        speedL: Math.round(speedL),
        speedR: Math.round(speedR),
        goalDistCm: goalDistCm !== null ? Number(goalDistCm.toFixed(1)) : null,
        goalReached: st.goalReached,
      });
    }
  }

  private syncRoverMeshes(
    dt: number,
    irL: boolean,
    irC: boolean,
    irR: boolean,
    sonarDistCm: number
  ): void {
    if (!this.roverRig) return;
    const st = this.roverState;
    this.roverRig.bodyGroup.position.set(st.x, 0, st.z);
    // Note: in Three.js Y-up, rotation.y = -heading turns +X toward +Z when heading > 0
    this.roverRig.bodyGroup.rotation.y = -st.heading;

    // Spin wheels
    const w = this.roverRig.wheels;
    if (w.length === 4) {
      w[0].rotation.z = -st.wheelPhaseL;
      w[2].rotation.z = -st.wheelPhaseL;
      w[1].rotation.z = -st.wheelPhaseR;
      w[3].rotation.z = -st.wheelPhaseR;
    }

    // Sonar cone + ray visualization
    const len = clamp(sonarDistCm, 2, 60);
    const radius = len * 0.25;
    this.roverRig.sonarCone.scale.set(len, radius, radius);
    this.roverRig.sonarBeam.scale.set(len, 1, 1);
    this.roverRig.sonarHit.position.set(5.55 + len, 2.25, 0);

    const warn = sonarDistCm < this.roverParams.avoidCm;
    const coneMat = this.roverRig.sonarCone.material as THREE.MeshBasicMaterial;
    const beamMat = this.roverRig.sonarBeam.material as THREE.MeshBasicMaterial;
    coneMat.color.setHex(warn ? 0xef4444 : 0x38bdf8);
    beamMat.color.setHex(warn ? 0xf97316 : 0x38bdf8);

    // IR sensor LED indicator colors
    const states = [irL, irC, irR];
    for (let i = 0; i < 3; i++) {
      const mat = this.roverRig.irBulbs[i].material as THREE.MeshStandardMaterial;
      if (states[i]) {
        mat.color.setHex(0xf97316);
        mat.emissive.setHex(0xe8652b);
        mat.emissiveIntensity = 1.4;
      } else {
        mat.color.setHex(0x22c55e);
        mat.emissive.setHex(0x15803d);
        mat.emissiveIntensity = 0.35;
      }
    }

    // Subtle beacon pulse
    if (this.roverRig.beaconRing) {
      const s = 1 + 0.14 * Math.sin(performance.now() * 0.005);
      this.roverRig.beaconRing.scale.set(s, s, 1);
      this.roverRig.beaconRing.rotation.z += dt * 0.8;
    }
  }

  // ==================== 3D ARM MODE ====================
  public setArmTarget(
    x: number,
    y: number,
    z: number,
    elbowUp: boolean,
    gripOpen: boolean
  ): void {
    this.armTarget = { x, y, z, elbowUp, gripOpen };
    if (this.armRig) {
      this.armRig.targetRing.position.set(x, 0.09, z);
    }
    this.requestRender();
  }

  public triggerArmAutoDemo(): void {
    this.armAutoActive = true;
    this.armSeqActive = false;
    this.armAutoPhase = 0;
    this.armDropBlocks = 0;
    this.requestRender();
  }

  public playArmSequence(waypoints: ArmWaypoint[]): void {
    if (!waypoints.length) return;
    this.armWaypoints = waypoints.slice();
    this.armSeqIndex = 0;
    this.armSeqHoldTimer = 0;
    this.armSeqActive = true;
    this.armAutoActive = false;
    this.requestRender();
  }

  public resetArmScene(): void {
    this.armAutoActive = false;
    this.armSeqActive = false;
    this.armTarget = { x: 18, y: 11, z: -13, elbowUp: true, gripOpen: true };
    if (this.armRig) {
      for (let i = 0; i < this.armRig.blocks.length; i++) {
        const b = this.armRig.blocks[i];
        b.held = false;
        b.x = b.homeX;
        b.y = b.homeY;
        b.z = b.homeZ;
        b.mesh.position.set(b.x, b.y, b.z);
        b.shadow.position.set(b.x, 0.05, b.z);
        b.shadow.visible = true;
      }
      this.armRig.targetRing.position.set(18, 0.09, -13);
    }
    this.requestRender();
  }

  private stepArmPhysics(dt: number): void {
    if (!this.armRig) return;
    const rig = this.armRig;

    // Optional Auto Pick & Place choreography picking next non-tray cube
    if (this.armAutoActive) {
      this.armAutoPhase += dt;
      const blk = rig.blocks[this.armDropBlocks % rig.blocks.length];
      const trayX = rig.trayPos.x + (this.armDropBlocks % 2 === 0 ? -2.2 : 2.2);
      const trayZ = rig.trayPos.z;

      if (this.armAutoPhase < 1.1) {
        this.armTarget = { x: blk.x, y: 10, z: blk.z, elbowUp: true, gripOpen: true };
      } else if (this.armAutoPhase < 2.0) {
        this.armTarget = { x: blk.x, y: 2.2, z: blk.z, elbowUp: true, gripOpen: true };
      } else if (this.armAutoPhase < 2.6) {
        this.armTarget = { x: blk.x, y: 2.2, z: blk.z, elbowUp: true, gripOpen: false };
      } else if (this.armAutoPhase < 3.6) {
        this.armTarget = { x: blk.x, y: 14, z: blk.z, elbowUp: true, gripOpen: false };
      } else if (this.armAutoPhase < 4.9) {
        this.armTarget = { x: trayX, y: 13, z: trayZ, elbowUp: true, gripOpen: false };
      } else if (this.armAutoPhase < 5.7) {
        this.armTarget = { x: trayX, y: 3.4, z: trayZ, elbowUp: true, gripOpen: false };
      } else if (this.armAutoPhase < 6.3) {
        this.armTarget = { x: trayX, y: 4.5, z: trayZ, elbowUp: true, gripOpen: true };
      } else if (this.armAutoPhase < 7.2) {
        this.armTarget = { x: trayX, y: 13, z: trayZ, elbowUp: true, gripOpen: true };
      } else {
        this.armAutoPhase = 0;
        this.armDropBlocks++;
        if (this.armDropBlocks >= rig.blocks.length) {
          this.armAutoActive = false;
        }
      }
      rig.targetRing.position.set(this.armTarget.x, 0.09, this.armTarget.z);
    } else if (this.armSeqActive && this.armWaypoints.length > 0) {
      const wp = this.armWaypoints[this.armSeqIndex];
      this.armTarget = {
        x: wp.x,
        y: wp.y,
        z: wp.z,
        elbowUp: this.armTarget.elbowUp,
        gripOpen: !wp.grip,
      };
      rig.targetRing.position.set(wp.x, 0.09, wp.z);
      this.armSeqHoldTimer += dt;
      if (this.armSeqHoldTimer >= 1.15) {
        this.armSeqHoldTimer = 0;
        this.armSeqIndex++;
        if (this.armSeqIndex >= this.armWaypoints.length) {
          this.armSeqActive = false;
        }
      }
    }

    const ik = solveArmIK3D(
      this.armTarget.x,
      this.armTarget.y,
      this.armTarget.z,
      rig.baseHeight,
      rig.l1,
      rig.l2,
      this.armTarget.elbowUp
    );

    // Smoothly damp joint angles
    this.armPose.yaw = moveAngleToward(this.armPose.yaw, ik.yaw, dt * 4.5);
    this.armPose.shoulder = THREE.MathUtils.damp(this.armPose.shoulder, ik.shoulder, 9, dt);
    this.armPose.elbow = THREE.MathUtils.damp(this.armPose.elbow, ik.elbow, 9, dt);
    this.armPose.jawOffset = THREE.MathUtils.damp(
      this.armPose.jawOffset,
      this.armTarget.gripOpen ? 1.55 : 0.72,
      14,
      dt
    );

    rig.yawGroup.rotation.y = this.armPose.yaw;
    rig.shoulderPivot.rotation.z = this.armPose.shoulder;
    rig.elbowPivot.rotation.z = this.armPose.elbow;
    // Keep wrist horizontal relative to floor
    rig.wristGroup.rotation.z = -(this.armPose.shoulder + this.armPose.elbow);
    rig.jawLeft.position.z = -this.armPose.jawOffset;
    rig.jawRight.position.z = this.armPose.jawOffset;

    // Forward Kinematics end effector tip world pos for grasping blocks
    const rTip =
      rig.l1 * Math.cos(this.armPose.shoulder) +
      rig.l2 * Math.cos(this.armPose.shoulder + this.armPose.elbow) +
      1.8;
    const tipY =
      rig.baseHeight +
      rig.l1 * Math.sin(this.armPose.shoulder) +
      rig.l2 * Math.sin(this.armPose.shoulder + this.armPose.elbow);
    const tipX = rTip * Math.cos(this.armPose.yaw);
    const tipZ = -rTip * Math.sin(this.armPose.yaw);

    // Carry / release cubes
    let heldBlockId: string | null = null;
    for (let i = 0; i < rig.blocks.length; i++) {
      const b = rig.blocks[i];
      if (!this.armTarget.gripOpen) {
        if (b.held) {
          b.x = tipX;
          b.y = Math.max(b.size * 0.5, tipY - 0.3);
          b.z = tipZ;
          heldBlockId = b.id;
        } else {
          // Check if jaws closed near this cube
          const dist = Math.hypot(b.x - tipX, b.y - tipY, b.z - tipZ);
          if (dist < 3.5) {
            b.held = true;
            heldBlockId = b.id;
          }
        }
      } else if (b.held) {
        b.held = false;
      }

      if (!b.held && b.y > b.size * 0.5) {
        // Gentle gravity settle onto cutting mat or drop tray
        const onTray =
          Math.abs(b.x - rig.trayPos.x) < 5.2 && Math.abs(b.z - rig.trayPos.z) < 4.2;
        const floorY = onTray ? b.size * 0.5 + 0.35 : b.size * 0.5;
        b.y = Math.max(floorY, b.y - 24 * dt);
      }

      b.mesh.position.set(b.x, b.y, b.z);
      b.shadow.position.set(b.x, 0.05, b.z);
      b.shadow.visible = b.y < 14;
    }

    this.telemetryTimer += dt;
    if (this.telemetryTimer > 0.08) {
      this.telemetryTimer = 0;
      this.callbacks.onArmTelemetry?.({
        x: Number(ik.endX.toFixed(1)),
        y: Number(ik.endY.toFixed(1)),
        z: Number(ik.endZ.toFixed(1)),
        yawDeg: Math.round((this.armPose.yaw * 180) / Math.PI),
        shoulderDeg: Math.round((this.armPose.shoulder * 180) / Math.PI),
        elbowDeg: Math.round((this.armPose.elbow * 180) / Math.PI),
        clamped: ik.clamped,
        heldBlockId,
        gripOpen: this.armTarget.gripOpen,
      });
    }
  }

  // ==================== 3D CIRCUIT BENCH MODE ====================
  public setCircuitRunning(running: boolean): void {
    this.circuitRunning = running;
    this.requestRender();
  }

  public syncCircuitHardware(snap: CircuitHardwareSnapshot, dt: number): void {
    if (!this.circuitRig) return;
    const rig = this.circuitRig;
    this.circuitAnimPhase += dt;

    // Drive individual LEDs from PWM & digital pins
    for (let i = 0; i < rig.leds.length; i++) {
      const node = rig.leds[i];
      const pwm = snap.pwmOut[node.pin] || (snap.digitalOut[node.pin] ? 255 : 0);
      const level = pwm / 255;
      node.bulbMat.emissiveIntensity = 0.08 + level * 2.2;
      const haloMat = node.haloMesh.material as THREE.MeshBasicMaterial;
      haloMat.opacity = level * 0.28;
    }

    // RGB LED (pins 6=R, 10=G, 11=B)
    const r = (snap.pwmOut[6] || 0) / 255;
    const g = (snap.pwmOut[10] || 0) / 255;
    const b = (snap.pwmOut[11] || 0) / 255;
    rig.rgbBulbMat.emissive.setRGB(r, g, b);
    rig.rgbBulbMat.emissiveIntensity = r + g + b > 0.02 ? 1.8 : 0.05;
    const rgbHaloMat = rig.rgbHalo.material as THREE.MeshBasicMaterial;
    rgbHaloMat.color.setRGB(r || 0.2, g || 0.2, b || 0.2);
    rgbHaloMat.opacity = Math.min(0.32, (r + g + b) * 0.14);

    // Servo horn angle (0..180 deg mapped across -PI/2 .. +PI/2)
    const targetServoRad = ((snap.servoAngle - 90) * Math.PI) / 180;
    rig.servoHorn.rotation.y = THREE.MathUtils.damp(
      rig.servoHorn.rotation.y,
      -targetServoRad,
      14,
      dt
    );

    // Button cap press height
    rig.buttonCap.position.y = snap.buttonPressed ? 2.66 : 2.9;

    // Potentiometer dial rotation (-135deg to +135deg)
    const potAngle = ((snap.potVal / 1023) - 0.5) * Math.PI * 1.5;
    rig.potKnob.rotation.y = -potAngle;

    // Piezo buzzer acoustic ring
    const ringMat = rig.buzzerRing.material as THREE.MeshBasicMaterial;
    if (snap.toneFreq > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.circuitAnimPhase * 22);
      const s = 1 + pulse * 0.45;
      rig.buzzerRing.scale.set(s, s, 1);
      ringMat.opacity = 0.35 + pulse * 0.45;
    } else {
      ringMat.opacity = 0;
    }

    // PCD8544 LCD redraw only if content changed
    const sig = `${snap.lcdReady ? 1 : 0}|${snap.lcdGrid.join('\n')}|${snap.lcdPixels[0]}|${snap.lcdPixels[400]}`;
    if (sig !== this.circuitLcdSig) {
      this.circuitLcdSig = sig;
      rig.lcdUpdate(snap.lcdGrid, snap.lcdPixels, snap.lcdReady);
    }

    this.requestRender();
  }

  // ==================== 3D HEXAPOD & URDF ARM ZOO ====================
  public setHexapodParams(params: HexapodParams): void {
    this.hexapodParams = { ...params };
    this.requestRender();
  }

  public setHexapodControl(fwd: number, turn: number, autoCruise: boolean): void {
    this.hexapodState.fwdCmd = clamp(fwd, -1, 1);
    this.hexapodState.turnCmd = clamp(turn, -1, 1);
    this.hexapodState.autoCruise = autoCruise;
    this.requestRender();
  }

  public resetHexapod(): void {
    this.hexapodState = {
      x: 0,
      z: 0,
      heading: 0,
      phase: 0,
      fwdCmd: 0,
      turnCmd: 0,
      autoCruise: true,
    };
    if (this.hexapodRig) {
      stepHexapodKinematics(this.hexapodRig, this.hexapodState, this.hexapodParams, 0.016);
    }
    this.requestRender();
  }

  private emitUrdfTelemetry(error?: string): void {
    if (!this.urdfRig) {
      if (error) {
        this.callbacks.onUrdfTelemetry?.({
          robotName: 'URDF Error',
          joints: [],
          eePos: [0, 0, 0],
          error,
        });
      }
      return;
    }
    this.urdfRig.group.updateMatrixWorld(true);
    this.urdfRig.endEffector.getWorldPosition(_vA);
    this.callbacks.onUrdfTelemetry?.({
      robotName: this.urdfRig.robotName,
      joints: this.urdfRig.joints.map((j) => ({
        name: j.name,
        type: j.type,
        lower: j.lower,
        upper: j.upper,
        value: j.value,
      })),
      eePos: [
        Number(_vA.x.toFixed(1)),
        Number(_vA.y.toFixed(1)),
        Number(_vA.z.toFixed(1)),
      ],
      error,
    });
  }

  public mountUrdfRobot(xmlText: string, initialJoints: number[] = []): void {
    this.urdfXml = xmlText;
    if (this.urdfRig) {
      this.scene.remove(this.urdfRig.group);
      disposeObject3D(this.urdfRig.group);
      this.urdfRig = null;
    }
    try {
      const rig = buildUrdfRobotFromXml(xmlText, !this.isSoftwareGl);
      this.urdfRig = rig;
      this.scene.add(rig.group);
      this.urdfJointVals = rig.joints.map((_, idx) => initialJoints[idx] ?? 0);
      applyUrdfJointValues(rig, this.urdfJointVals);
      this.setUrdfDisplay(this.urdfShowAxes, this.urdfShowWireframe);
      this.emitUrdfTelemetry();
      this.requestRender();
    } catch (err) {
      this.emitUrdfTelemetry(err instanceof Error ? err.message : 'Failed to parse URDF XML');
    }
  }

  public setUrdfJointValues(values: number[]): void {
    this.urdfJointVals = values.slice();
    if (this.urdfRig && this.mode === 'zoo') {
      applyUrdfJointValues(this.urdfRig, this.urdfJointVals);
      this.emitUrdfTelemetry();
      this.requestRender();
    }
  }

  public setUrdfDisplay(showAxes: boolean, showWireframe: boolean): void {
    this.urdfShowAxes = showAxes;
    this.urdfShowWireframe = showWireframe;
    if (this.urdfRig) {
      this.urdfRig.joints.forEach((j) => {
        j.axisHelper.visible = showAxes;
      });
      this.urdfRig.wireframeMeshes.forEach((m) => {
        m.visible = showWireframe;
      });
      this.requestRender();
    }
  }

  public capturePngDataUrl(): string | null {
    if (this.disposed) return null;
    try {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  // ==================== POINTER & RAYCAST INTERACTION ====================
  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ptr.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _ptr.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const moveDist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (moveDist > 7) return; // orbit drag, not a tap

    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_ptr, this.camera);

    if (this.mode === 'boards' && this.boardBuilt) {
      const hits = _raycaster.intersectObject(this.boardBuilt.group, true);
      let foundPart: string | null = null;
      for (let i = 0; i < hits.length; i++) {
        let obj: THREE.Object3D | null = hits[i].object;
        while (obj) {
          if (obj.userData && typeof obj.userData.partId === 'string') {
            foundPart = obj.userData.partId;
            break;
          }
          obj = obj.parent;
        }
        if (foundPart) break;
      }
      this.selectBoardPart(foundPart);
      this.callbacks.onPartSelect?.(foundPart);
      return;
    }

    if (this.mode === 'arm' && this.armRig) {
      // Check if user tapped one of the 3 payload cubes first
      const blockMeshes = this.armRig.blocks.map((b) => b.mesh);
      const bHits = _raycaster.intersectObjects(blockMeshes, false);
      if (bHits.length > 0) {
        const hitMesh = bHits[0].object;
        const blk = this.armRig.blocks.find((b) => b.mesh === hitMesh);
        if (blk) {
          this.armAutoActive = false;
          this.armSeqActive = false;
          this.setArmTarget(blk.x, 4.2, blk.z, this.armTarget.elbowUp, this.armTarget.gripOpen);
          this.callbacks.onArmTargetPicked?.(blk.x, 4.2, blk.z);
          return;
        }
      }

      // Otherwise intersect cutting mat plane y = 0
      if (_raycaster.ray.intersectPlane(_floorPlane, _vA)) {
        const clampedX = clamp(_vA.x, -30, 30);
        const clampedZ = clamp(_vA.z, -24, 24);
        this.armAutoActive = false;
        this.armSeqActive = false;
        this.setArmTarget(
          Number(clampedX.toFixed(1)),
          this.armTarget.y,
          Number(clampedZ.toFixed(1)),
          this.armTarget.elbowUp,
          this.armTarget.gripOpen
        );
        this.callbacks.onArmTargetPicked?.(
          Number(clampedX.toFixed(1)),
          this.armTarget.y,
          Number(clampedZ.toFixed(1))
        );
      }
      return;
    }

    if (this.mode === 'circuit' && this.circuitRig) {
      const hits = _raycaster.intersectObject(this.circuitRig.group, true);
      for (let i = 0; i < hits.length; i++) {
        const ctrl = hits[i].object.userData?.circuitControl;
        if (ctrl === 'button') {
          this.callbacks.onCircuitButtonToggle?.();
          return;
        }
        if (ctrl === 'pot') {
          this.callbacks.onCircuitPotStep?.();
          return;
        }
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.mode !== 'boards' || !this.boardBuilt || !this.boardBuilt.pins.length || this.explodeTarget > 0.05) {
      return;
    }
    this.updatePointerNdc(e);
    _raycaster.setFromCamera(_ptr, this.camera);
    const hits = _raycaster.intersectObject(this.boardBuilt.group, true);
    if (!hits.length) {
      this.callbacks.onPinHover?.(null);
      return;
    }
    // Convert hit point back into board mm coords
    _vB.copy(hits[0].point);
    this.boardBuilt.group.worldToLocal(_vB);
    const bx = _vB.x + this.boardBuilt.w * 0.5;
    const by = -_vB.z + this.boardBuilt.h * 0.5;

    let closest = null;
    let bestD2 = 2.2 * 2.2;
    const pins = this.boardBuilt.pins;
    for (let i = 0; i < pins.length; i++) {
      const dx = pins[i].x - bx;
      const dy = pins[i].y - by;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        closest = pins[i];
      }
    }

    if (closest) {
      this.callbacks.onPinHover?.({
        name: closest.name,
        fn: closest.fn,
        kind: closest.kind,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    } else {
      this.callbacks.onPinHover?.(null);
    }
  };

  private onPointerLeave = (): void => {
    this.callbacks.onPinHover?.(null);
  };

  // ==================== ANIMATION LOOP ====================
  private startLoop(): void {
    if (this.disposed || this.rafId !== null) return;
    this.lastTickMs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (nowMs: number): void => {
    this.rafId = null;
    if (this.disposed) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;

    let moving = false;

    // Smooth camera preset flights
    if (this.camFlyPos && this.camFlyTarget) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.camFlyPos.x, 8, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.camFlyPos.y, 8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.camFlyPos.z, 8, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.camFlyTarget.x, 8, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.camFlyTarget.y, 8, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.camFlyTarget.z, 8, dt);
      moving = true;
      if (
        this.camera.position.distanceTo(this.camFlyPos) < 0.08 &&
        this.controls.target.distanceTo(this.camFlyTarget) < 0.08
      ) {
        this.camFlyPos = null;
        this.camFlyTarget = null;
      }
    }

    // Damped board explosion
    if (this.mode === 'boards' && Math.abs(this.explodeCur - this.explodeTarget) > 0.002) {
      this.explodeCur = THREE.MathUtils.damp(this.explodeCur, this.explodeTarget, 9, dt);
      this.applyExplodeOffsets(this.explodeCur);
      moving = true;
    }

    // Continuous simulation updates for Rover / Arm / Circuit / Hexapod
    if (this.mode === 'rover') {
      this.stepRoverPhysics(dt);
      moving = this.roverRunning || this.roverCameraMode === 'chase';
    } else if (this.mode === 'arm') {
      this.stepArmPhysics(dt);
      moving = true;
    } else if (this.mode === 'circuit') {
      moving = this.circuitRunning;
    } else if (this.mode === 'hexapod' && this.hexapodRig) {
      const tel = stepHexapodKinematics(this.hexapodRig, this.hexapodState, this.hexapodParams, dt);
      moving = this.hexapodState.autoCruise || Math.hypot(this.hexapodState.fwdCmd, this.hexapodState.turnCmd) > 0.05;
      this.telemetryTimer += dt;
      if (this.telemetryTimer > 0.1) {
        this.telemetryTimer = 0;
        this.callbacks.onHexapodTelemetry?.(tel);
      }
    }

    const controlsMoving = this.controls.update();
    if (controlsMoving || moving || this.needsRender) {
      this.needsRender = false;
      this.renderer.render(this.scene, this.camera);
    }

    const keepSpinning = controlsMoving || moving || this.needsRender;
    if (keepSpinning) {
      if (this.isSoftwareGl) {
        this.afterDraw(() => {
          if (!this.disposed && this.rafId === null) {
            this.rafId = requestAnimationFrame(this.tick);
          }
        });
      } else {
        this.rafId = requestAnimationFrame(this.tick);
      }
    }
  };

  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      requestAnimationFrame(fn);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      requestAnimationFrame(fn);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        try { gl.deleteSync(sync); } catch {}
        return;
      }
      const status = gl.clientWaitSync(sync, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) {
        setTimeout(poll, 16);
      } else {
        gl.deleteSync(sync);
        requestAnimationFrame(fn);
      }
    };
    setTimeout(poll, 8);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerleave', this.onPointerLeave);

    this.teardownActiveModeRig();

    this.scene.remove(this.floorRig.group);
    disposeObject3D(this.floorRig.group);

    this.shadowTex.userData.sharedTexture = false;
    this.shadowTex.dispose();
    if (this.shadowTex.image) {
      this.shadowTex.image.width = 0;
      this.shadowTex.image.height = 0;
    }

    if (this.scene.environment) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }

    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.host) {
      this.host.removeChild(dom);
    }
  }
}
