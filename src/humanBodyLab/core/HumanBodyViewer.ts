import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BodySystemId } from '../data/anatomyData';
import { ORGANS } from '../data/anatomyData';
import { buildHumanAnatomyModel, type BuiltAnatomyModel } from './anatomyModel';
import { isLowRamDevice } from '../../utils/deviceMemory';

export type BodyViewPreset = 'iso' | 'front' | 'back' | 'left' | 'right' | 'head' | 'thorax' | 'abdomen';
export type SliceAxis = 'none' | 'sagittal' | 'coronal' | 'axial';

export interface LandmarkProjection {
  id: string;
  name: string;
  tag: string;
  color: string;
  x: number;
  y: number;
  visible: boolean;
}

const PRESET_VECTORS: Record<BodyViewPreset, { dir: [number, number, number]; targetY?: number; zoomMul?: number }> = {
  iso: { dir: [-0.46, 0.14, 0.88] },
  front: { dir: [0, 0.04, 1] },
  back: { dir: [0, 0.04, -1] },
  left: { dir: [1, 0.05, 0] },
  right: { dir: [-1, 0.05, 0] },
  head: { dir: [-0.28, 0.12, 0.95], targetY: 0.72, zoomMul: 0.34 },
  thorax: { dir: [-0.22, 0.06, 0.97], targetY: 0.28, zoomMul: 0.42 },
  abdomen: { dir: [-0.18, 0.04, 0.98], targetY: 0.0, zoomMul: 0.45 },
};

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const _projVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface HumanBodyViewerCallbacks {
  onSelectOrgan?: (organId: string | null) => void;
  onHoverOrgan?: (organId: string | null) => void;
  onLandmarksUpdate?: (pins: LandmarkProjection[]) => void;
  onContextLost?: () => void;
}

export class HumanBodyViewer {
  private container: HTMLElement;
  private callbacks: HumanBodyViewerCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTex: THREE.Texture;
  private model: BuiltAnatomyModel;
  private ground: THREE.Mesh;
  private groundMat: THREE.ShadowMaterial;
  private hemiLight: THREE.HemisphereLight;
  private sliceRing: THREE.LineSegments;
  private raycaster = new THREE.Raycaster();
  private ptr = new THREE.Vector2();
  private ro: ResizeObserver | null = null;
  private rafId = 0;
  private syncTimerId = 0;
  private disposed = false;
  private dirty = true;
  private pinsDirty = true;
  private pickDirty = false;
  private dragging = false;
  private lowMem = false;
  private isSoftwareGl = false;
  private autoRotate = false;
  private physiologyPlaying = true;
  private heartRateBpm = 72;
  private showLandmarks = true;
  private explodeCurrent = 0;
  private explodeTarget = 0;
  private lastShadowExplode = 0;
  private lastTickTime = performance.now();
  private lastRenderAt = 0;
  private hiddenOrgans = new Set<string>();
  private systemVisibility: Record<BodySystemId, boolean> = {
    integumentary: true,
    skeletal: true,
    articular: true,
    muscular: false,
    cardiovascular: true,
    respiratory: true,
    nervous: true,
    digestive: true,
    urinary: true,
    endocrine: true,
    lymphatic: true,
  };
  private width = 800;
  private height = 600;
  private pointerDown: { x: number; y: number; pt: string } | null = null;
  private camAnim: {
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    t0: number;
    dur: number;
  } | null = null;
  private clockStart = performance.now();
  private currentHoverId: string | null = null;
  private lastHoverCheck = 0;
  private onContextLostHandler: (e: Event) => void;
  private onContextRestoredHandler: () => void;
  private onWinResizeHandler: () => void;

  constructor(container: HTMLElement, callbacks: HumanBodyViewerCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const lowMem = (this.lowMem = isLowRamDevice());
    this.isSoftwareGl = detectSoftwareGl();

    const renderer = (this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !lowMem,
      alpha: true,
      powerPreference: 'high-performance',
    }));
    const targetDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, lowMem ? 1.0 : 1.75);
    renderer.setPixelRatio(targetDpr);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = lowMem ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    Object.assign(renderer.domElement.style, {
      display: 'block',
      width: '100%',
      height: '100%',
      touchAction: 'none',
      outline: 'none',
    });
    container.appendChild(renderer.domElement);

    const scene = (this.scene = new THREE.Scene());
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    pmrem.dispose();
    roomEnv.dispose();
    scene.environment = this.envTex;
    scene.environmentIntensity = 0.6;

    this.camera = new THREE.PerspectiveCamera(27, 1, 0.05, 40);

    // 3-Point Studio Illumination Rig
    const key = new THREE.DirectionalLight(0xfff5e8, 2.25);
    key.position.set(-2.3, 3.3, 2.7);
    key.castShadow = !this.isSoftwareGl;
    const shadowRes = Math.min(lowMem ? 512 : 1024, renderer.capabilities.maxTextureSize);
    key.shadow.mapSize.set(shadowRes, shadowRes);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.camera.left = -1.6;
    key.shadow.camera.right = 1.6;
    key.shadow.camera.top = 1.6;
    key.shadow.camera.bottom = -1.6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.018;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xeef5ff, 0.72);
    fill.position.set(1.8, 1.2, 2.5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xcbe2ff, 0.96);
    rim.position.set(2.4, 2.0, -2.8);
    scene.add(rim);

    this.hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0x2a3140, 0.46);
    scene.add(this.hemiLight);

    this.groundMat = new THREE.ShadowMaterial({ opacity: 0.28, color: 0x04070d });
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(1.4, 36), this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.958;
    this.ground.receiveShadow = true;
    scene.add(this.ground);

    const ringGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.68, 0.68));
    this.sliceRing = new THREE.LineSegments(
      ringGeo,
      new THREE.LineBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.78 })
    );
    this.sliceRing.visible = false;
    scene.add(this.sliceRing);

    const maxAniso = lowMem ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.model = buildHumanAnatomyModel(maxAniso, lowMem);
    scene.add(this.model.group);
    this.model.setSystemVisibility(this.systemVisibility);

    const controls = (this.controls = new OrbitControls(this.camera, renderer.domElement));
    controls.enableDamping = !this.isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.92;
    controls.panSpeed = 0.8;
    controls.minDistance = 0.4;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    if (THREE.TOUCH) {
      controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    }
    controls.addEventListener('change', () => {
      this.dirty = true;
      this.pinsDirty = true;
    });
    controls.addEventListener('start', () => {
      this.dragging = true;
      this.camAnim = null;
    });
    controls.addEventListener('end', () => {
      this.dragging = false;
    });

    const dom = renderer.domElement;
    dom.addEventListener('pointermove', (e) => {
      this.updatePtr(e);
      this.pickDirty = true;
    });
    dom.addEventListener('pointerleave', () => {
      this.pickDirty = false;
      this.setHover(null);
    });
    dom.addEventListener('pointerdown', (e) => {
      this.updatePtr(e);
      this.pointerDown = { x: e.clientX, y: e.clientY, pt: e.pointerType || 'mouse' };
    });
    dom.addEventListener('pointerup', (e) => {
      if (!this.pointerDown) return;
      const dist = Math.hypot(e.clientX - this.pointerDown.x, e.clientY - this.pointerDown.y);
      const pt = this.pointerDown.pt;
      this.pointerDown = null;
      const tol = pt === 'touch' ? 16 : pt === 'pen' ? 11 : 6;
      if (dist > tol) return;
      this.updatePtr(e);
      const hitId = this.pickOrgan();
      this.callbacks.onSelectOrgan?.(hitId);
    });

    this.onContextLostHandler = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    };
    this.onContextRestoredHandler = () => {
      this.dirty = true;
    };
    dom.addEventListener('webglcontextlost', this.onContextLostHandler, false);
    dom.addEventListener('webglcontextrestored', this.onContextRestoredHandler, false);

    this.onWinResizeHandler = () => this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(container);
    } else {
      window.addEventListener('resize', this.onWinResizeHandler);
    }

    this.resize();
    this.setViewPreset('iso', false);
    if (!this.isSoftwareGl) {
      try {
        renderer.compile(scene, this.camera);
      } catch {
        // Ignore shader pre-warm issues on quirky mobile drivers
      }
    }
    this.scheduleNextTick();
  }

  public setCallbacks(next: Partial<HumanBodyViewerCallbacks>) {
    Object.assign(this.callbacks, next);
  }

  public setTheme(theme: 'dark' | 'light') {
    if (theme === 'dark') {
      this.hemiLight.groundColor.set('#2a3140');
      this.groundMat.color.set('#04070d');
      this.groundMat.opacity = 0.28;
      this.scene.environmentIntensity = 0.62;
    } else {
      this.hemiLight.groundColor.set('#c7c2b8');
      this.groundMat.color.set('#161614');
      this.groundMat.opacity = 0.22;
      this.scene.environmentIntensity = 0.56;
    }
    this.model.setTheme(theme);
    this.dirty = true;
  }

  private updatePtr(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.ptr.set(x, y);
  }

  private pickOrgan(): string | null {
    this.raycaster.setFromCamera(this.ptr, this.camera);
    const hits = this.raycaster.intersectObjects(this.model.allPickMeshes, false);
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      let visible = true;
      while (cur) {
        if (!cur.visible) {
          visible = false;
          break;
        }
        cur = cur.parent;
      }
      const organId = h.object.userData.organId ? String(h.object.userData.organId) : null;
      if (!visible || !organId) continue;
      // Let rays pass cleanly through the semi-transparent surface shell to internal anatomy
      if (organId === 'skin_envelope' && hits.some((other) => other.object.userData.organId !== 'skin_envelope' && this.isMeshVisible(other.object))) {
        continue;
      }
      return organId;
    }
    return null;
  }

  private isMeshVisible(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private setHover(organId: string | null) {
    if (this.currentHoverId === organId) return;
    this.currentHoverId = organId;
    this.model.setHoveredOrgan(organId);
    this.renderer.domElement.style.cursor = organId ? 'pointer' : 'grab';
    this.callbacks.onHoverOrgan?.(organId);
    this.dirty = true;
  }

  public resize() {
    const w = Math.max(10, this.container.clientWidth);
    const h = Math.max(10, this.container.clientHeight);
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
    this.pinsDirty = true;
  }

  private animateCameraTo(endTarget: THREE.Vector3, endPos: THREE.Vector3, durMs = 620) {
    if (durMs <= 0) {
      this.controls.target.copy(endTarget);
      this.camera.position.copy(endPos);
      this.controls.update();
      this.camAnim = null;
      this.dirty = true;
      return;
    }
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: endPos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: endTarget.clone(),
      t0: performance.now(),
      dur: durMs,
    };
    this.dirty = true;
  }

  public setViewPreset(preset: BodyViewPreset, animate = true) {
    const cfg = PRESET_VECTORS[preset] || PRESET_VECTORS.iso;
    const targetY = cfg.targetY ?? this.model.center.y + 0.04;
    const target = new THREE.Vector3(0, targetY, 0);
    const fitD = this.model.radius * 2.15 * (cfg.zoomMul ?? 1.0);
    const dir = new THREE.Vector3(...cfg.dir).normalize();
    this.animateCameraTo(target, target.clone().addScaledVector(dir, fitD), animate ? 600 : 0);
  }

  public focusOrgan(organId: string, animate = true) {
    const grp = this.model.organGroups[organId];
    const anchor = this.model.anchors[organId];
    if (!grp && !anchor) return;
    const target = anchor ? anchor.clone() : new THREE.Vector3();
    if (grp) {
      target.add(grp.position);
    }
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.lengthSq() < 0.001) dir.set(0, 0.1, 1).normalize();
    const box = grp ? new THREE.Box3().setFromObject(grp) : null;
    const size = box ? box.getSize(new THREE.Vector3()).length() : 0.25;
    const dist = Math.max(0.62, Math.min(2.3, size * 2.5 + 0.44));
    this.animateCameraTo(target, target.clone().addScaledVector(dir, dist), animate ? 600 : 0);
  }

  public zoomStep(factor: number) {
    const target = this.controls.target.clone();
    const off = this.camera.position.clone().sub(target);
    const nextLen = Math.max(this.controls.minDistance, Math.min(this.controls.maxDistance, off.length() * factor));
    off.setLength(nextLen);
    this.animateCameraTo(target, target.clone().add(off), 220);
  }

  public setAutoRotate(enabled: boolean) {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 1.6;
    this.dirty = true;
  }

  private invalidateShadows() {
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  public setSystemVisibility(vis: Record<BodySystemId, boolean>) {
    this.systemVisibility = { ...vis };
    this.model.setSystemVisibility(this.systemVisibility);
    this.invalidateShadows();
    this.dirty = true;
    this.pinsDirty = true;
  }

  public setHiddenOrgans(hiddenIds: Set<string>) {
    this.hiddenOrgans = new Set(hiddenIds);
    this.model.setHiddenOrgans(this.hiddenOrgans);
    this.invalidateShadows();
    this.dirty = true;
    this.pinsDirty = true;
  }

  public setExplode(amount: number) {
    this.explodeTarget = Math.max(0, Math.min(1, amount));
    this.dirty = true;
    this.pinsDirty = true;
  }

  public setXRay(enabled: boolean) {
    this.model.setXRay(enabled);
    this.dirty = true;
  }

  public setIsolateOrgan(organId: string | null) {
    this.model.setIsolateOrgan(organId);
    this.dirty = true;
  }

  public setSelectedOrgan(organId: string | null) {
    this.model.setSelectedOrgan(organId);
    this.dirty = true;
  }

  public setSlice(axis: SliceAxis, offsetNorm: number) {
    if (axis === 'none') {
      this.model.setClipPlane(null);
      this.sliceRing.visible = false;
      this.invalidateShadows();
      this.dirty = true;
      return;
    }
    const plane = new THREE.Plane();
    if (axis === 'sagittal') {
      const x = offsetNorm * 0.28;
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(x, 0.02, 0));
      this.sliceRing.position.set(x, 0.02, 0);
      this.sliceRing.rotation.set(0, Math.PI / 2, 0);
      this.sliceRing.scale.set(1.1, 2.6, 1);
    } else if (axis === 'coronal') {
      const z = offsetNorm * 0.16;
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.02, z));
      this.sliceRing.position.set(0, 0.02, z);
      this.sliceRing.rotation.set(0, 0, 0);
      this.sliceRing.scale.set(1.1, 2.6, 1);
    } else {
      const y = offsetNorm * 0.78 + 0.04;
      plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, y, 0));
      this.sliceRing.position.set(0, y, 0);
      this.sliceRing.rotation.set(Math.PI / 2, 0, 0);
      this.sliceRing.scale.set(1.1, 0.85, 1);
    }
    this.sliceRing.visible = true;
    this.model.setClipPlane(plane);
    this.invalidateShadows();
    this.dirty = true;
  }

  public setPhysiology(playing: boolean, bpm: number) {
    this.physiologyPlaying = playing;
    this.heartRateBpm = bpm;
    this.dirty = true;
  }

  public setShowLandmarks(show: boolean) {
    this.showLandmarks = show;
    this.dirty = true;
    this.pinsDirty = true;
  }

  private emitLandmarks() {
    if (!this.callbacks.onLandmarksUpdate) return;
    if (!this.showLandmarks) {
      this.callbacks.onLandmarksUpdate([]);
      return;
    }
    const out: LandmarkProjection[] = [];
    for (const org of ORGANS) {
      if (!this.systemVisibility[org.systemId] || this.hiddenOrgans.has(org.id)) continue;
      if (org.id === 'skin_envelope') continue;
      const anchor = this.model.anchors[org.id];
      const grp = this.model.organGroups[org.id];
      if (!anchor) continue;
      _projVec.copy(anchor);
      if (grp) _projVec.add(grp.position);
      _projVec.project(this.camera);
      const inView =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        Math.abs(_projVec.x) <= 1.05 &&
        Math.abs(_projVec.y) <= 1.05;
      out.push({
        id: org.id,
        name: org.name.split('(')[0].trim(),
        tag: org.tag,
        color: org.color,
        x: (_projVec.x * 0.5 + 0.5) * this.width,
        y: (-_projVec.y * 0.5 + 0.5) * this.height,
        visible: inView,
      });
    }
    this.callbacks.onLandmarksUpdate(out);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.syncTimerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.syncTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.syncTimerId = window.setTimeout(cb, 80);
      }
    };
    this.syncTimerId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.loop(performance.now());
      });
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTickTime) / 1000));
    this.lastTickTime = now;

    let interactiveChange = false;

    if (this.camAnim) {
      const t = Math.min(1, (now - this.camAnim.t0) / this.camAnim.dur);
      const k = easeInOutCubic(t);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, k);
      this.controls.target.lerpVectors(this.camAnim.startTarget, this.camAnim.endTarget, k);
      if (t >= 1) this.camAnim = null;
      this.dirty = true;
      this.pinsDirty = true;
      interactiveChange = true;
    }

    if (Math.abs(this.explodeCurrent - this.explodeTarget) > 0.002) {
      this.explodeCurrent = THREE.MathUtils.damp(this.explodeCurrent, this.explodeTarget, 11, dt);
      this.model.setExplode(this.explodeCurrent);
      if (Math.abs(this.explodeCurrent - this.lastShadowExplode) >= 0.12) {
        this.lastShadowExplode = this.explodeCurrent;
        this.invalidateShadows();
      }
      this.dirty = true;
      this.pinsDirty = true;
      interactiveChange = true;
    } else if (this.explodeCurrent !== this.explodeTarget) {
      this.explodeCurrent = this.explodeTarget;
      this.model.setExplode(this.explodeCurrent);
      this.lastShadowExplode = this.explodeCurrent;
      this.invalidateShadows();
      this.dirty = true;
      this.pinsDirty = true;
      interactiveChange = true;
    }

    const hoverInterval = this.lowMem ? 85 : 45;
    if (this.pickDirty && !this.dragging && now - this.lastHoverCheck > hoverInterval) {
      this.pickDirty = false;
      this.lastHoverCheck = now;
      this.setHover(this.pickOrgan());
    }

    if (this.controls.update()) {
      this.dirty = true;
      this.pinsDirty = true;
      interactiveChange = true;
    }

    // Pace passive idle animations (heartbeat/breathing + autoRotate) at ~30 FPS on 2 GB tablets
    // while keeping touch drag, pinch zoom, camera flights & sliders at full 60 FPS
    const passiveDue = !this.lowMem || interactiveChange || this.dragging || now - this.lastRenderAt >= 33;

    if (this.physiologyPlaying && passiveDue) {
      const elapsedSec = (now - this.clockStart) / 1000;
      this.model.updatePhysiology(elapsedSec, this.heartRateBpm);
      this.dirty = true;
    }

    if (this.autoRotate && !this.dragging && !this.camAnim && passiveDue) {
      this.dirty = true;
      this.pinsDirty = true;
    }

    if (this.dirty && passiveDue) {
      this.dirty = false;
      this.lastRenderAt = now;
      this.renderer.render(this.scene, this.camera);
      if (this.pinsDirty) {
        this.pinsDirty = false;
        this.emitLandmarks();
      }
    }

    this.scheduleNextTick();
  };

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.syncTimerId) clearTimeout(this.syncTimerId);
    this.ro?.disconnect();
    window.removeEventListener('resize', this.onWinResizeHandler);
    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.onContextLostHandler);
    dom.removeEventListener('webglcontextrestored', this.onContextRestoredHandler);
    this.controls.dispose();
    this.model.dispose();
    this.ground.geometry.dispose();
    this.groundMat.dispose();
    this.sliceRing.geometry.dispose();
    (this.sliceRing.material as THREE.Material).dispose();
    this.envTex.dispose();
    this.renderer.dispose();
    try {
      this.renderer.forceContextLoss();
    } catch {
      // Ignore
    }
    dom.remove();
  }
}
