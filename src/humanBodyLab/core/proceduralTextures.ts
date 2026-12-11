import * as THREE from 'three';

export interface AnatomyTextureSet {
  brainAlbedo: THREE.CanvasTexture;
  brainBump: THREE.CanvasTexture;
  cerebellumAlbedo: THREE.CanvasTexture;
  muscleAlbedo: THREE.CanvasTexture;
  muscleBump: THREE.CanvasTexture;
  boneAlbedo: THREE.CanvasTexture;
  boneBump: THREE.CanvasTexture;
  lungAlbedo: THREE.CanvasTexture;
  lungBump: THREE.CanvasTexture;
  heartAlbedo: THREE.CanvasTexture;
  heartBump: THREE.CanvasTexture;
  liverAlbedo: THREE.CanvasTexture;
  intestineAlbedo: THREE.CanvasTexture;
  intestineBump: THREE.CanvasTexture;
  stageRingLightAlbedo: THREE.CanvasTexture;
  stageRingDarkAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(w: number, h: number, scale = 1): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(32, Math.round(w * scale));
  c.height = Math.max(32, Math.round(h * scale));
  const ctx = c.getContext('2d')!;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createStageRingCanvas(dark: boolean, scale = 1): HTMLCanvasElement {
  const [stC, st] = makeCanvas(256, 256, scale);
  st.clearRect(0, 0, 256, 256);
  const rad = st.createRadialGradient(128, 128, 12, 128, 128, 124);
  if (dark) {
    rad.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    rad.addColorStop(0.55, 'rgba(148, 163, 184, 0.06)');
    rad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  } else {
    rad.addColorStop(0, 'rgba(12, 12, 12, 0.15)');
    rad.addColorStop(0.55, 'rgba(12, 12, 12, 0.05)');
    rad.addColorStop(1, 'rgba(12, 12, 12, 0)');
  }
  st.fillStyle = rad;
  st.fillRect(0, 0, 256, 256);

  st.strokeStyle = dark ? 'rgba(148, 163, 184, 0.24)' : 'rgba(12, 12, 12, 0.18)';
  st.lineWidth = 1.5;
  st.beginPath();
  st.arc(128, 128, 92, 0, Math.PI * 2);
  st.stroke();

  st.strokeStyle = dark ? 'rgba(255, 107, 26, 0.45)' : 'rgba(255, 107, 26, 0.38)';
  st.lineWidth = 1.5;
  st.beginPath();
  st.arc(128, 128, 114, 0, Math.PI * 2);
  st.stroke();

  for (let d = 0; d < 12; d++) {
    const a = (d / 12) * Math.PI * 2;
    st.strokeStyle =
      d % 3 === 0
        ? 'rgba(255, 107, 26, 0.52)'
        : dark
        ? 'rgba(148, 163, 184, 0.22)'
        : 'rgba(12, 12, 12, 0.18)';
    st.beginPath();
    st.moveTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    st.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    st.stroke();
  }
  return stC;
}

export function createAnatomyTextureSet(maxAnisotropy = 4, lowMem = false): AnatomyTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const texScale = lowMem ? 0.5 : 1;
  const effAniso = lowMem ? 1 : maxAnisotropy;
  const reg = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Cerebral Cortex: convoluted gyri ridges + dark sulci crevices + pia vessels
  const [bColC, bCol] = makeCanvas(256, 256, texScale);
  const [bBmpC, bBmp] = makeCanvas(256, 256, texScale);
  bCol.fillStyle = '#e6c289';
  bCol.fillRect(0, 0, 256, 256);
  bBmp.fillStyle = '#c8c8c8';
  bBmp.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 16; row++) {
    const yBase = 8 + row * 16;
    const drawFold = (ctx: CanvasRenderingContext2D, color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y =
          yBase +
          Math.sin(x * 0.07 + row * 1.35) * 6.5 +
          Math.cos(x * 0.13 - row * 0.8) * 3.8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    drawFold(bCol, '#9b6c45', 4.6);
    drawFold(bCol, '#f0d5a4', 1.6);
    drawFold(bBmp, '#262626', 5.2);
  }
  bCol.strokeStyle = 'rgba(180, 46, 52, 0.25)';
  bCol.lineWidth = 1;
  for (let v = 0; v < 14; v++) {
    bCol.beginPath();
    let vx = hash2(v, 1) * 256;
    let vy = hash2(v, 2) * 256;
    bCol.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (hash2(v + s, 5) - 0.5) * 34;
      vy += (hash2(v + s, 8) - 0.5) * 34;
      bCol.lineTo(vx, vy);
    }
    bCol.stroke();
  }
  const brainAlbedo = reg(finalizeTexture(bColC, true, effAniso, 2, 2));
  const brainBump = reg(finalizeTexture(bBmpC, false, effAniso, 2, 2));

  // 2. Cerebellum Folia
  const [cerC, cer] = makeCanvas(128, 128, texScale);
  cer.fillStyle = '#cf9a42';
  cer.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 5) {
    cer.fillStyle = y % 10 === 0 ? '#9e6b20' : '#e6bb68';
    cer.fillRect(0, y, 128, 2);
  }
  const cerebellumAlbedo = reg(finalizeTexture(cerC, true, effAniso, 2, 3));

  // 3. Striated Skeletal Muscle Fiber + Perimysium Fascia
  const [mColC, mCol] = makeCanvas(256, 256, texScale);
  const [mBmpC, mBmp] = makeCanvas(256, 256, texScale);
  mCol.fillStyle = '#a43835';
  mCol.fillRect(0, 0, 256, 256);
  mBmp.fillStyle = '#808080';
  mBmp.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const x = i * 4;
    const tone = i % 3 === 0 ? '#7c211f' : i % 2 === 0 ? '#c44d48' : '#b23f3b';
    mCol.fillStyle = tone;
    mCol.fillRect(x, 0, 2.2, 256);
    mBmp.fillStyle = i % 2 === 0 ? '#b8b8b8' : '#4a4a4a';
    mBmp.fillRect(x, 0, 2, 256);
  }
  mCol.fillStyle = 'rgba(245, 224, 218, 0.2)';
  for (let s = 0; s < 18; s++) {
    const x = hash2(s, 31) * 256;
    mCol.fillRect(x, 0, 1.5, 256);
  }
  const muscleAlbedo = reg(finalizeTexture(mColC, true, effAniso, 2, 1));
  const muscleBump = reg(finalizeTexture(mBmpC, false, effAniso, 2, 1));

  // 4. Cortical Bone Grain
  const [boColC, boCol] = makeCanvas(256, 256, texScale);
  const [boBmpC, boBmp] = makeCanvas(256, 256, texScale);
  boCol.fillStyle = '#ddd6c6';
  boCol.fillRect(0, 0, 256, 256);
  boBmp.fillStyle = '#808080';
  boBmp.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 11) * 256;
    const y = hash2(i, 19) * 256;
    const len = 14 + hash2(i, 23) * 32;
    boCol.fillStyle = i % 2 === 0 ? 'rgba(175, 165, 146, 0.34)' : 'rgba(249, 246, 238, 0.38)';
    boCol.fillRect(x, y, 1.4, len);
    boBmp.fillStyle = i % 2 === 0 ? '#686868' : '#9c9c9c';
    boBmp.fillRect(x, y, 1.4, len);
  }
  const boneAlbedo = reg(finalizeTexture(boColC, true, effAniso, 2, 2));
  const boneBump = reg(finalizeTexture(boBmpC, false, effAniso, 2, 2));

  // 5. Pulmonary Alveolar Lobules
  const [lColC, lCol] = makeCanvas(256, 256, texScale);
  const [lBmpC, lBmp] = makeCanvas(256, 256, texScale);
  lCol.fillStyle = '#d78f89';
  lCol.fillRect(0, 0, 256, 256);
  lBmp.fillStyle = '#a0a0a0';
  lBmp.fillRect(0, 0, 256, 256);
  lCol.strokeStyle = 'rgba(128, 66, 68, 0.36)';
  lCol.lineWidth = 1.6;
  lBmp.strokeStyle = '#383838';
  lBmp.lineWidth = 2;
  const cell = 24;
  for (let gy = 0; gy <= 256; gy += cell) {
    for (let gx = 0; gx <= 256; gx += cell) {
      const cx = gx + ((gy / cell) % 2 ? cell * 0.5 : 0);
      const cy = gy;
      const r = cell * 0.56;
      const traceHex = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.15;
          const jx = cx + Math.cos(a) * r + (hash2(gx + k, gy) - 0.5) * 3;
          const jy = cy + Math.sin(a) * r + (hash2(gx, gy + k) - 0.5) * 3;
          if (k === 0) ctx.moveTo(jx, jy);
          else ctx.lineTo(jx, jy);
        }
        ctx.closePath();
        ctx.stroke();
      };
      traceHex(lCol);
      traceHex(lBmp);
    }
  }
  const lungAlbedo = reg(finalizeTexture(lColC, true, effAniso, 2, 2));
  const lungBump = reg(finalizeTexture(lBmpC, false, effAniso, 2, 2));

  // 6. Myocardium with Diagonal Muscle Fibers + Coronary Arteries
  const [hColC, hCol] = makeCanvas(256, 256, texScale);
  const [hBmpC, hBmp] = makeCanvas(256, 256, texScale);
  hCol.fillStyle = '#ad272a';
  hCol.fillRect(0, 0, 256, 256);
  hBmp.fillStyle = '#808080';
  hBmp.fillRect(0, 0, 256, 256);
  for (let y = -128; y < 384; y += 6) {
    hCol.strokeStyle = y % 12 === 0 ? 'rgba(130, 18, 22, 0.38)' : 'rgba(224, 78, 72, 0.25)';
    hCol.lineWidth = 2;
    hCol.beginPath();
    hCol.moveTo(0, y);
    hCol.lineTo(256, y + 68);
    hCol.stroke();

    hBmp.strokeStyle = y % 12 === 0 ? '#5c5c5c' : '#a8a8a8';
    hBmp.lineWidth = 2;
    hBmp.beginPath();
    hBmp.moveTo(0, y);
    hBmp.lineTo(256, y + 68);
    hBmp.stroke();
  }
  hCol.strokeStyle = '#ff4b4b';
  hCol.lineWidth = 2.6;
  hCol.beginPath();
  hCol.moveTo(128, 12);
  hCol.bezierCurveTo(132, 84, 114, 152, 126, 240);
  hCol.stroke();
  for (let b = 0; b < 6; b++) {
    const by = 45 + b * 32;
    const dir = b % 2 === 0 ? 1 : -1;
    hCol.lineWidth = 1.6;
    hCol.beginPath();
    hCol.moveTo(126, by);
    hCol.quadraticCurveTo(126 + dir * 28, by + 12, 126 + dir * 56, by + 32);
    hCol.stroke();
  }
  const heartAlbedo = reg(finalizeTexture(hColC, true, effAniso, 1, 1));
  const heartBump = reg(finalizeTexture(hBmpC, false, effAniso, 1, 1));

  // 7. Hepatic Parenchyma
  const [liC, li] = makeCanvas(128, 128, texScale);
  li.fillStyle = '#7e2f24';
  li.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    const lx = hash2(i, 41) * 128;
    const ly = hash2(i, 47) * 128;
    li.fillStyle = i % 2 === 0 ? 'rgba(155, 62, 48, 0.22)' : 'rgba(72, 22, 16, 0.22)';
    li.beginPath();
    li.arc(lx, ly, 2.2, 0, Math.PI * 2);
    li.fill();
  }
  const liverAlbedo = reg(finalizeTexture(liC, true, effAniso, 2, 2));

  // 8. Intestinal Haustra
  const [inColC, inCol] = makeCanvas(256, 128, texScale);
  const [inBmpC, inBmp] = makeCanvas(256, 128, texScale);
  inCol.fillStyle = '#cf7f69';
  inCol.fillRect(0, 0, 256, 128);
  inBmp.fillStyle = '#808080';
  inBmp.fillRect(0, 0, 256, 128);
  for (let x = 0; x < 256; x += 16) {
    inCol.fillStyle = 'rgba(138, 58, 42, 0.34)';
    inCol.fillRect(x, 0, 4, 128);
    inCol.fillStyle = 'rgba(248, 195, 178, 0.28)';
    inCol.fillRect(x + 6, 0, 4, 128);
    inBmp.fillStyle = '#363636';
    inBmp.fillRect(x, 0, 5, 128);
    inBmp.fillStyle = '#cfcfcf';
    inBmp.fillRect(x + 7, 0, 6, 128);
  }
  const intestineAlbedo = reg(finalizeTexture(inColC, true, effAniso, 6, 1));
  const intestineBump = reg(finalizeTexture(inBmpC, false, effAniso, 6, 1));

  // 9. Calibrated Anatomical Specimen Plinth Rings (Light + Dark theme)
  const stageRingLightAlbedo = reg(finalizeTexture(createStageRingCanvas(false, texScale), true, effAniso, 1, 1));
  const stageRingDarkAlbedo = reg(finalizeTexture(createStageRingCanvas(true, texScale), true, effAniso, 1, 1));

  return {
    brainAlbedo,
    brainBump,
    cerebellumAlbedo,
    muscleAlbedo,
    muscleBump,
    boneAlbedo,
    boneBump,
    lungAlbedo,
    lungBump,
    heartAlbedo,
    heartBump,
    liverAlbedo,
    intestineAlbedo,
    intestineBump,
    stageRingLightAlbedo,
    stageRingDarkAlbedo,
    dispose() {
      for (const t of created) {
        t.dispose();
      }
      created.length = 0;
    },
  };
}
