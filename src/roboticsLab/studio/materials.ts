// Procedural textures, low-RAM WebGL helpers, and deterministic GPU disposal for the 3D Robotics Studio.
import * as THREE from 'three';

export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const info = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(info)) {
        return true;
      }
    }
    const vendor = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software/i.test(vendor);
  } catch {
    return false;
  }
}

export function disposeMaterial(mat: THREE.Material | null | undefined): void {
  if (!mat) return;
  const record = mat as unknown as Record<string, unknown>;
  const texKeys = ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap'];
  for (let i = 0; i < texKeys.length; i++) {
    const tex = record[texKeys[i]];
    if (tex && tex instanceof THREE.Texture && !tex.userData?.sharedTexture) {
      tex.dispose();
      const img = tex.image as { width?: number; height?: number } | undefined;
      if (img && typeof img.width === 'number' && typeof img.height === 'number') {
        img.width = 0;
        img.height = 0;
      }
    }
  }
  mat.dispose();
}

export function disposeObject3D(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  const disposedMats = new Set<THREE.Material>();
  const disposedGeos = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && mesh.geometry instanceof THREE.BufferGeometry) {
      if (!mesh.geometry.userData?.sharedGeometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
    }
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) {
      for (let i = 0; i < mat.length; i++) {
        if (mat[i] && !disposedMats.has(mat[i])) {
          disposedMats.add(mat[i]);
          disposeMaterial(mat[i]);
        }
      }
    } else if (mat && !disposedMats.has(mat)) {
      disposedMats.add(mat);
      disposeMaterial(mat);
    }
  });
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  grad.addColorStop(0, 'rgba(10, 14, 22, 0.55)');
  grad.addColorStop(0.55, 'rgba(10, 14, 22, 0.24)');
  grad.addColorStop(1, 'rgba(10, 14, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedTexture = true;
  return tex;
}

export function createCuttingMatTexture(anisotropy: number): THREE.CanvasTexture {
  const W = 768;
  const H = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Matte precision green-slate engineering surface
  ctx.fillStyle = '#1e2c2a';
  ctx.fillRect(0, 0, W, H);

  // Subtle perimeter border inset
  const pad = 18;
  ctx.strokeStyle = 'rgba(208, 228, 222, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // 90cm x 56cm grid lines every 5 cm
  const pxPerCmX = W / 90;
  const pxPerCmY = H / 56;

  for (let xCm = -40; xCm <= 40; xCm += 5) {
    const px = W * 0.5 + xCm * pxPerCmX;
    const isMajor = xCm % 10 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(210, 234, 226, 0.16)' : 'rgba(210, 234, 226, 0.065)';
    ctx.lineWidth = isMajor ? 1.3 : 1;
    ctx.beginPath();
    ctx.moveTo(px, pad);
    ctx.lineTo(px, H - pad);
    ctx.stroke();

    if (isMajor && xCm !== 0) {
      ctx.fillStyle = 'rgba(220, 238, 232, 0.45)';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(xCm), px, H - 6);
    }
  }

  for (let zCm = -25; zCm <= 25; zCm += 5) {
    const py = H * 0.5 + zCm * pxPerCmY;
    const isMajor = zCm % 10 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(210, 234, 226, 0.16)' : 'rgba(210, 234, 226, 0.065)';
    ctx.lineWidth = isMajor ? 1.3 : 1;
    ctx.beginPath();
    ctx.moveTo(pad, py);
    ctx.lineTo(W - pad, py);
    ctx.stroke();
  }

  // Center axes & reticle
  ctx.strokeStyle = 'rgba(232, 101, 43, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W * 0.5, pad);
  ctx.lineTo(W * 0.5, H - pad);
  ctx.moveTo(pad, H * 0.5);
  ctx.lineTo(W - pad, H * 0.5);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.5, 22, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(226, 240, 236, 0.48)';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('ROBOTICS WORKBENCH · 900 × 560 MM · ORIGIN (0,0)', pad + 8, pad + 16);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  return tex;
}

export function createCubeLabelTexture(
  label: string,
  baseColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, S, S);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 6;
  traceRoundedRect(ctx, 10, 10, S - 20, S - 20, 14);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.font = '800 44px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, S * 0.5, S * 0.52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(2, anisotropy);
  return tex;
}

export function createBreadboardTexture(anisotropy: number): THREE.CanvasTexture {
  const W = 512;
  const H = 288;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Warm off-white ABS plastic
  ctx.fillStyle = '#f2efe7';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#d3cdc0';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  // Top & bottom power rails
  const drawRail = (yBase: number) => {
    ctx.strokeStyle = '#dc3c30';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, yBase - 8);
    ctx.lineTo(W - 26, yBase - 8);
    ctx.stroke();

    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, yBase + 22);
    ctx.lineTo(W - 26, yBase + 22);
    ctx.stroke();

    ctx.fillStyle = '#232325';
    for (let c = 0; c < 25; c++) {
      const gap = Math.floor(c / 5) * 6;
      const x = 34 + c * 17.2 + gap;
      ctx.fillRect(x - 2, yBase - 2, 4, 4);
      ctx.fillRect(x - 2, yBase + 12, 4, 4);
    }
  };
  drawRail(24);
  drawRail(H - 38);

  // Center IC ravine
  ctx.fillStyle = '#e1dccf';
  ctx.fillRect(16, H * 0.5 - 9, W - 32, 18);

  // Terminal strips (30 columns, 5 rows top & bottom)
  ctx.fillStyle = '#1f2328';
  const colCount = 30;
  const xStart = 32;
  const xStep = (W - 64) / (colCount - 1);

  for (let c = 0; c < colCount; c++) {
    const x = xStart + c * xStep;
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(x - 2, 66 + r * 13, 4, 4);
      ctx.fillRect(x - 2, H - 70 - r * 13, 4, 4);
    }
    if (c === 0 || (c + 1) % 5 === 0) {
      ctx.fillStyle = '#6f6c64';
      ctx.font = '700 9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(c + 1), x, 58);
      ctx.fillStyle = '#1f2328';
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, anisotropy);
  return tex;
}

export function createLcdDisplayTexture(): {
  texture: THREE.CanvasTexture;
  update: (grid: string[], pixels: Uint8Array, ready: boolean) => void;
} {
  const W = 168;
  const H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearFilter;

  const update = (grid: string[], pixels: Uint8Array, ready: boolean) => {
    ctx.fillStyle = ready ? '#8fc497' : '#65806a';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#15251a';
    if (!ready) {
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PCD8544 84×48', W * 0.5, 42);
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText('Awaiting sketch...', W * 0.5, 58);
      texture.needsUpdate = true;
      return;
    }

    // Binary pixel overlay
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 84; x++) {
        if (pixels[y * 84 + x]) {
          ctx.fillRect(x * 2, y * 2, 2, 2);
        }
      }
    }

    // Character matrix
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (let r = 0; r < grid.length; r++) {
      const line = grid[r];
      if (line && line.trim()) {
        ctx.fillText(line, 4, 4 + r * 15);
      }
    }
    texture.needsUpdate = true;
  };

  update([], new Uint8Array(84 * 48), false);
  return { texture, update };
}
