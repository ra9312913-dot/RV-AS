// Lightweight Warm Studio Drafting Mat scene for the 3D board stage (< 1.5 MB RAM).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const MAT_T = 2.0;
const MAT_W = 340;
const MAT_D = 220;
const MAT_Z = 2;

function createLightStudioMatTexture() {
  const W = 680;
  const H = 440;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // Subtle Slate monochrome drafting backdrop
  const bg = g.createRadialGradient(W * 0.5, H * 0.45, 24, W * 0.5, H * 0.5, W * 0.75);
  bg.addColorStop(0, '#f5f5f2');
  bg.addColorStop(1, '#e5e5e1');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  const pxPerMm = W / MAT_W;
  const pad = 12 * pxPerMm;

  // Hairline 10mm minor & 50mm major architectural grid
  for (let x = 0; x <= MAT_W; x += 10) {
    const major = x % 50 === 0;
    const xp = x * pxPerMm;
    g.fillStyle = major ? 'rgba(12, 12, 12, 0.095)' : 'rgba(12, 12, 12, 0.04)';
    g.fillRect(xp - (major ? 0.6 : 0.35), pad, major ? 1.2 : 0.7, H - pad * 2);
  }
  for (let y = 0; y <= MAT_D; y += 10) {
    const major = y % 50 === 0;
    const yp = y * pxPerMm;
    g.fillStyle = major ? 'rgba(12, 12, 12, 0.095)' : 'rgba(12, 12, 12, 0.04)';
    g.fillRect(pad, yp - (major ? 0.6 : 0.35), W - pad * 2, major ? 1.2 : 0.7);
  }

  g.strokeStyle = 'rgba(12, 12, 12, 0.14)';
  g.lineWidth = 1.2;
  g.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  g.fillStyle = 'rgba(12, 12, 12, 0.38)';
  g.font = '600 9.5px ui-monospace, Consolas, monospace';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText('INSPECTION PAD · 340 × 220 MM', pad + 4, H - pad * 0.45);
  g.textAlign = 'right';
  g.fillText('1 DIV = 10 MM', W - pad - 4, H - pad * 0.45);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

export function buildLabScene(viewer) {
  const scene = viewer.scene;
  const group = new THREE.Group();
  group.name = 'studio-mat-environment';

  const matTex = createLightStudioMatTexture();
  const topMat = new THREE.MeshStandardMaterial({
    map: matTex,
    roughness: 0.9,
    metalness: 0.01,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    color: 0xd7d7d3,
    roughness: 0.86,
    metalness: 0.02,
  });

  const matGeo = new RoundedBoxGeometry(MAT_W, MAT_T, MAT_D, 1, 0.8);
  const matMesh = new THREE.Mesh(matGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
  matMesh.position.set(0, -MAT_T / 2 - 0.1, MAT_Z);
  matMesh.receiveShadow = true;
  matMesh.name = 'studio-mat';

  const floorGeo = new THREE.PlaneGeometry(2400, 2400);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.18, color: 0x0c0c0c });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -MAT_T - 0.12;
  floor.receiveShadow = true;
  floor.name = 'studio-floor';

  group.add(matMesh, floor);
  scene.add(group);

  let visible = true;
  let below = false;

  function apply() {
    group.visible = visible;
    if (visible) {
      viewer.ground.visible = false;
      below = viewer.camera.position.y < -0.5;
      matMesh.visible = !below;
      floor.visible = !below;
    } else {
      viewer.ground.visible = true;
    }
    viewer.dirty = true;
  }

  viewer.on('tick', () => {
    if (!visible) return;
    const b = viewer.camera.position.y < -0.5;
    if (b !== below) {
      below = b;
      matMesh.visible = !b;
      floor.visible = !b;
      viewer.dirty = true;
    }
  });

  apply();

  return {
    group,
    setBoard() {
      if (visible) apply();
    },
    setVisible(v) {
      visible = !!v;
      apply();
    },
    setMode() {
      viewer.dirty = true;
    },
    stats() {
      return { tris: 24, meshes: 2 };
    },
    dispose() {
      scene.remove(group);
      matGeo.dispose();
      floorGeo.dispose();
      matTex.dispose();
      if (matTex.image) { matTex.image.width = 0; matTex.image.height = 0; }
      topMat.dispose();
      sideMat.dispose();
      floorMat.dispose();
    },
  };
}
