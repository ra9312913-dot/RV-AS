import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isLowRamDevice } from '../utils/deviceMemory';
import { ATOM_VISUALS, type Molecule3DDef } from '../utils/organicChemData';

export type MoleculeStyle = 'ballstick' | 'spacefill';

interface Molecule3DViewerProps {
  molecule: Molecule3DDef;
  styleMode: MoleculeStyle;
  showLonePairs: boolean;
  showDipole: boolean;
  showAngles: boolean;
  autoRotate: boolean;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _perp = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const Molecule3DViewer: React.FC<Molecule3DViewerProps> = ({
  molecule,
  styleMode,
  showLonePairs,
  showDipole,
  showAngles,
  autoRotate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelLayerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const propsRef = useRef({
    molecule,
    styleMode,
    showLonePairs,
    showDipole,
    showAngles,
    autoRotate,
  });
  propsRef.current = { molecule, styleMode, showLonePairs, showDipole, showAngles, autoRotate };

  const sceneApiRef = useRef<{ rebuild: () => void; requestRender: () => void } | null>(null);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const lowMem = isLowRamDevice();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !lowMem,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, lowMem ? 1.25 : 2)
    );
    renderer.shadowMap.enabled = false; // Zero shadow-pass cost keeps 2GB tablet silky smooth

    const w0 = Math.max(220, mount.clientWidth || 320);
    const h0 = Math.max(200, mount.clientHeight || 240);
    renderer.setSize(w0, h0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#141619');

    const camera = new THREE.PerspectiveCamera(42, w0 / h0, 0.1, 60);
    camera.position.set(0.4, 1.3, 5.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.65);
    keyLight.position.set(4, 6, 5);
    const hemi = new THREE.HemisphereLight(0xdcebff, 0x262930, 0.85);
    const rimLight = new THREE.DirectionalLight(0xff8c42, 0.7);
    rimLight.position.set(-4, -2, -5);
    scene.add(keyLight, hemi, rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.4;
    controls.maxDistance = 11;
    controls.autoRotateSpeed = 1.8;

    // Shared geometries reused across molecules to prevent allocation thrashing
    const unitSphereGeo = new THREE.SphereGeometry(1, lowMem ? 18 : 26, lowMem ? 14 : 20);
    const unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, lowMem ? 10 : 14);
    const coneGeo = new THREE.ConeGeometry(0.14, 0.34, 12);
    const lobeGeo = new THREE.ConeGeometry(0.32, 0.85, 14);

    const bondMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.25,
    });
    const lonePairMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.25,
      metalness: 0.05,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const dipoleMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });

    const atomMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getAtomMat = (el: string) => {
      let mat = atomMatCache.get(el);
      if (!mat) {
        const vis = ATOM_VISUALS[el] || { color: '#cbd5e1', r: 0.4, vdw: 0.85 };
        mat = new THREE.MeshStandardMaterial({
          color: vis.color,
          roughness: el === 'C' ? 0.42 : 0.28,
          metalness: 0.08,
        });
        atomMatCache.set(el, mat);
      }
      return mat;
    };

    const molGroup = new THREE.Group();
    scene.add(molGroup);

    // Subtle grounding radial shadow disc
    const groundGeo = new THREE.CircleGeometry(2.6, 28);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const groundDisc = new THREE.Mesh(groundGeo, groundMat);
    groundDisc.position.y = -2.0;
    scene.add(groundDisc);

    let atomAnchorNodes: Array<{ label: string; pos: THREE.Vector3; el: HTMLSpanElement }> = [];

    const rebuild = () => {
      const { molecule: m, styleMode: sm, showLonePairs: lp, showDipole: dp } = propsRef.current;
      molGroup.clear();
      atomAnchorNodes = [];
      if (labelLayerRef.current) labelLayerRef.current.innerHTML = '';

      // Atoms
      m.atoms.forEach((atom, idx) => {
        const vis = ATOM_VISUALS[atom.el] || { color: '#cbd5e1', r: 0.4, vdw: 0.85 };
        const rad = sm === 'spacefill' ? vis.vdw : vis.r;
        const mesh = new THREE.Mesh(unitSphereGeo, getAtomMat(atom.el));
        mesh.position.set(atom.pos[0], atom.pos[1], atom.pos[2]);
        mesh.scale.setScalar(rad);
        molGroup.add(mesh);

        if (labelLayerRef.current) {
          const badge = document.createElement('span');
          badge.textContent = `${atom.el}${idx === 0 && m.atoms.length > 1 ? '' : ''}`;
          badge.className =
            'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white';
          labelLayerRef.current.appendChild(badge);
          atomAnchorNodes.push({
            label: atom.el,
            pos: new THREE.Vector3(atom.pos[0], atom.pos[1], atom.pos[2]),
            el: badge,
          });
        }
      });

      // Bonds (hidden in pure spacefill unless internal)
      if (sm === 'ballstick') {
        m.bonds.forEach((b) => {
          const a = m.atoms[b.a];
          const c = m.atoms[b.b];
          if (!a || !c) return;
          _pA.set(a.pos[0], a.pos[1], a.pos[2]);
          _pB.set(c.pos[0], c.pos[1], c.pos[2]);
          _dir.subVectors(_pB, _pA);
          const len = _dir.length();
          if (len < 1e-4) return;
          _mid.addVectors(_pA, _pB).multiplyScalar(0.5);
          _dir.normalize();

          const order = b.order || 1;
          const offsets = order === 1 ? [0] : order === 2 ? [-0.075, 0.075] : [-0.1, 0, 0.1];
          // Find perpendicular offset vector
          _perp.set(0, 0, 1);
          if (Math.abs(_dir.dot(_perp)) > 0.92) _perp.set(1, 0, 0);
          _perp.crossVectors(_dir, _perp).normalize();

          const radius = order === 1 ? 0.085 : 0.048;
          offsets.forEach((off) => {
            const cyl = new THREE.Mesh(unitCylGeo, bondMat);
            cyl.position.copy(_mid).addScaledVector(_perp, off);
            cyl.scale.set(radius, len, radius);
            cyl.quaternion.setFromUnitVectors(_up, _dir);
            molGroup.add(cyl);
          });
        });
      }

      // Lone Pair Lobes
      if (lp && m.lonePairDirs) {
        m.lonePairDirs.forEach((entry) => {
          const host = m.atoms[entry.atomIdx];
          if (!host) return;
          _dir.set(entry.dir[0], entry.dir[1], entry.dir[2]).normalize();
          const lobe = new THREE.Mesh(lobeGeo, lonePairMat);
          lobe.position.set(host.pos[0], host.pos[1], host.pos[2]).addScaledVector(_dir, 0.72);
          // Point cone tip toward atom center
          lobe.quaternion.setFromUnitVectors(_up, _dir.clone().negate());
          molGroup.add(lobe);
        });
      }

      // Dipole Arrow
      if (dp && m.dipoleVec && m.dipoleDebye > 0.01) {
        _dir.set(m.dipoleVec[0], m.dipoleVec[1], m.dipoleVec[2]);
        const len = Math.max(1.2, _dir.length());
        _dir.normalize();
        const shaft = new THREE.Mesh(unitCylGeo, dipoleMat);
        shaft.position.set(0, 0, 0).addScaledVector(_dir, len * 0.35);
        shaft.scale.set(0.055, len * 0.7, 0.055);
        shaft.quaternion.setFromUnitVectors(_up, _dir);
        const head = new THREE.Mesh(coneGeo, dipoleMat);
        head.position.set(0, 0, 0).addScaledVector(_dir, len * 0.78);
        head.quaternion.setFromUnitVectors(_up, _dir);
        molGroup.add(shaft, head);
      }

      requestRender();
    };

    const syncLabels = () => {
      if (!labelLayerRef.current) return;
      const show = propsRef.current.showAngles;
      labelLayerRef.current.style.display = show ? 'block' : 'none';
      if (!show) return;
      const cw = renderer.domElement.clientWidth;
      const ch = renderer.domElement.clientHeight;
      for (const item of atomAnchorNodes) {
        _pA.copy(item.pos).project(camera);
        if (_pA.z > 1) {
          item.el.style.display = 'none';
          continue;
        }
        item.el.style.display = 'block';
        const sx = ((_pA.x + 1) * 0.5) * cw;
        const sy = ((-_pA.y + 1) * 0.5) * ch;
        item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.autoRotate = !isSoftwareGl && propsRef.current.autoRotate;
        controls.update();
        renderer.render(scene, camera);
        syncLabels();
        const done = () => {
          renderBusy = false;
          if (renderDirty || (!isSoftwareGl && propsRef.current.autoRotate)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    sceneApiRef.current = { rebuild, requestRender };
    rebuild();

    controls.addEventListener('change', requestRender);

    const onResize = () => {
      if (!mount || disposed) return;
      const w = Math.max(220, mount.clientWidth);
      const h = Math.max(200, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      unitSphereGeo.dispose();
      unitCylGeo.dispose();
      coneGeo.dispose();
      lobeGeo.dispose();
      groundGeo.dispose();
      bondMat.dispose();
      lonePairMat.dispose();
      dipoleMat.dispose();
      groundMat.dispose();
      atomMatCache.forEach((m) => m.dispose());
      envTex.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  // Rebuild molecule geometry whenever selection/display props change
  useEffect(() => {
    sceneApiRef.current?.rebuild();
  }, [molecule, styleMode, showLonePairs, showDipole]);

  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [showAngles, autoRotate]);

  if (contextLost) {
    return (
      <div className="flex h-[250px] flex-col items-center justify-center rounded-2xl bg-[#141619] p-4 text-center text-white">
        <div className="font-mono text-lg font-bold text-amber-400">{molecule.formula}</div>
        <div className="mt-1 text-xs text-slate-300">
          {molecule.name} · {molecule.hybridisation} · {molecule.geometry} ({molecule.bondAngle})
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[260px] w-full overflow-hidden rounded-2xl bg-[#141619]">
      <div ref={containerRef} className="h-full w-full touch-none" />
      <div ref={labelLayerRef} className="pointer-events-none absolute top-0 right-0 bottom-0 left-0 overflow-hidden" />
      <div className="pointer-events-none absolute left-3 top-2.5 rounded-lg bg-black/70 px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
        {molecule.formula} · {molecule.hybridisation} · {molecule.bondAngle}
      </div>
      <div className="pointer-events-none absolute bottom-2.5 right-3 rounded-lg bg-black/70 px-2 py-0.5 font-mono text-[10px] text-slate-300">
        Drag to rotate · Pinch/Scroll zoom
      </div>
    </div>
  );
};
