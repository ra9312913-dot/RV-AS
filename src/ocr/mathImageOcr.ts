// 100% Offline Camera / Image Math Equation OCR Engine (HTML5 Canvas + Typed Arrays)
// Pipeline:
//  1. Contrast-normalized grayscale + Bradley-Roth integral-image adaptive thresholding
//  2. Speckle & horizontal notebook-line filtering
//  3. Connected-component segmentation + multi-part symbol merging (=, i, ÷, ±)
//  4. Line grouping + superscript (exponent ^) spatial detection
//  5. Multi-channel directional Sobel + intensity + hole/crossing template matching
//  6. Math grammar normalization (clean equation string ready for solveOfflineMath)

export interface ImageOcrResult {
  text: string;
  confidence: number;
  componentCount: number;
}

const GRID = 20;
const INNER = 16;
const DIR_GRID = 8;

interface CompBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  area: number;
  massOffsetX: number; // (meanX - cx) / w in [-0.5..0.5]
  isMergedEq?: boolean;
}

interface GlyphFeat {
  intensity: Float32Array;
  dirs: Float32Array;
  hCrossTop: number;
  hCrossMid: number;
  hCrossBot: number;
  vCrossMid: number;
  holeCount: number;
  aspect: number;
  massOffsetX: number;
}

interface MathTemplate {
  char: string;
  feat: GlyphFeat;
}

let cachedMathTemplates: MathTemplate[] | null = null;

function l2Norm(arr: Float32Array): void {
  let sq = 0;
  for (let i = 0; i < arr.length; i++) sq += arr[i] * arr[i];
  const m = Math.sqrt(sq) || 1;
  for (let i = 0; i < arr.length; i++) arr[i] /= m;
}

function blur20(src: Float32Array): Float32Array {
  const dst = new Float32Array(GRID * GRID);
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      let acc = 0;
      let ws = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const nx = x + kx;
          const ny = y + ky;
          if (nx >= 0 && nx < GRID && ny >= 0 && ny < GRID) {
            const w = kx === 0 && ky === 0 ? 4 : kx === 0 || ky === 0 ? 2 : 1;
            acc += src[ny * GRID + nx] * w;
            ws += w;
          }
        }
      }
      dst[y * GRID + x] = acc / ws;
    }
  }
  return dst;
}

function countRowCross(grid: Float32Array, y: number): number {
  let c = 0;
  let inside = false;
  for (let x = 0; x < GRID; x++) {
    const on = grid[y * GRID + x] > 0.25;
    if (on && !inside) c++;
    inside = on;
  }
  return c;
}

function countColCross(grid: Float32Array, x: number): number {
  let c = 0;
  let inside = false;
  for (let y = 0; y < GRID; y++) {
    const on = grid[y * GRID + x] > 0.25;
    if (on && !inside) c++;
    inside = on;
  }
  return c;
}

function countHoles(rawInt: Float32Array): number {
  const thresh = 0.24;
  const visited = new Uint8Array(GRID * GRID);
  const queue: number[] = [];

  for (let i = 0; i < GRID; i++) {
    const border = [i, (GRID - 1) * GRID + i, i * GRID, i * GRID + (GRID - 1)];
    for (const idx of border) {
      if (!visited[idx] && rawInt[idx] <= thresh) {
        visited[idx] = 1;
        queue.push(idx);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const x = cur % GRID;
    const y = (cur - x) / GRID;
    if (x > 0 && !visited[cur - 1] && rawInt[cur - 1] <= thresh) {
      visited[cur - 1] = 1;
      queue.push(cur - 1);
    }
    if (x + 1 < GRID && !visited[cur + 1] && rawInt[cur + 1] <= thresh) {
      visited[cur + 1] = 1;
      queue.push(cur + 1);
    }
    if (y > 0 && !visited[cur - GRID] && rawInt[cur - GRID] <= thresh) {
      visited[cur - GRID] = 1;
      queue.push(cur - GRID);
    }
    if (y + 1 < GRID && !visited[cur + GRID] && rawInt[cur + GRID] <= thresh) {
      visited[cur + GRID] = 1;
      queue.push(cur + GRID);
    }
  }

  let holes = 0;
  for (let idx = 0; idx < GRID * GRID; idx++) {
    if (!visited[idx] && rawInt[idx] <= thresh) {
      const q = [idx];
      visited[idx] = 1;
      let count = 0;
      let ch = 0;
      while (ch < q.length) {
        const cur = q[ch++];
        count++;
        const x = cur % GRID;
        const y = (cur - x) / GRID;
        const nbrs = [
          x > 0 ? cur - 1 : -1,
          x + 1 < GRID ? cur + 1 : -1,
          y > 0 ? cur - GRID : -1,
          y + 1 < GRID ? cur + GRID : -1,
        ];
        for (const n of nbrs) {
          if (n >= 0 && !visited[n] && rawInt[n] <= thresh) {
            visited[n] = 1;
            q.push(n);
          }
        }
      }
      if (count >= 2) holes++;
    }
  }
  return Math.min(3, holes);
}

function buildFeatFromMask(
  mask: Uint8Array,
  imgW: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  massOffsetX: number
): GlyphFeat {
  const bw = Math.max(1, maxX - minX + 1);
  const bh = Math.max(1, maxY - minY + 1);
  const rawInt = new Float32Array(GRID * GRID);
  const scale = Math.min(INNER / bw, INNER / bh);
  const dw = bw * scale;
  const dh = bh * scale;
  const dx0 = (GRID - dw) / 2;
  const dy0 = (GRID - dh) / 2;

  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const sx = minX + (gx + 0.5 - dx0) / scale;
      const sy = minY + (gy + 0.5 - dy0) / scale;
      if (sx >= minX - 0.5 && sx <= maxX + 0.5 && sy >= minY - 0.5 && sy <= maxY + 0.5) {
        const ix = Math.max(minX, Math.min(maxX, Math.round(sx)));
        const iy = Math.max(minY, Math.min(maxY, Math.round(sy)));
        rawInt[gy * GRID + gx] = mask[iy * imgW + ix] ? 1 : 0;
      }
    }
  }

  const dirs = new Float32Array(4 * DIR_GRID * DIR_GRID);
  const dirPlane = DIR_GRID * DIR_GRID;
  for (let gy = 1; gy < GRID - 1; gy++) {
    for (let gx = 1; gx < GRID - 1; gx++) {
      const val = rawInt[gy * GRID + gx];
      if (val < 0.08) continue;
      const gxG =
        -rawInt[(gy - 1) * GRID + (gx - 1)] +
        rawInt[(gy - 1) * GRID + (gx + 1)] -
        2 * rawInt[gy * GRID + (gx - 1)] +
        2 * rawInt[gy * GRID + (gx + 1)] -
        rawInt[(gy + 1) * GRID + (gx - 1)] +
        rawInt[(gy + 1) * GRID + (gx + 1)];
      const gyG =
        -rawInt[(gy - 1) * GRID + (gx - 1)] -
        2 * rawInt[(gy - 1) * GRID + gx] -
        rawInt[(gy - 1) * GRID + (gx + 1)] +
        rawInt[(gy + 1) * GRID + (gx - 1)] +
        2 * rawInt[(gy + 1) * GRID + gx] +
        rawInt[(gy + 1) * GRID + (gx + 1)];
      const mag = Math.hypot(gxG, gyG);
      if (mag < 0.1) continue;
      const ux = -gyG / mag;
      const uy = gxG / mag;
      const h = ux * ux;
      const v = uy * uy;
      const d1 = Math.pow(Math.abs(ux - uy) * Math.SQRT1_2, 2);
      const d2 = Math.pow(Math.abs(ux + uy) * Math.SQRT1_2, 2);

      const cx = Math.min(DIR_GRID - 1, Math.floor((gx / GRID) * DIR_GRID));
      const cy = Math.min(DIR_GRID - 1, Math.floor((gy / GRID) * DIR_GRID));
      const idx = cy * DIR_GRID + cx;
      dirs[idx] += h * val;
      dirs[dirPlane + idx] += v * val;
      dirs[2 * dirPlane + idx] += d1 * val;
      dirs[3 * dirPlane + idx] += d2 * val;
    }
  }

  const hCrossTop = countRowCross(rawInt, 5);
  const hCrossMid = countRowCross(rawInt, 10);
  const hCrossBot = countRowCross(rawInt, 14);
  const vCrossMid = countColCross(rawInt, 10);
  const holeCount = countHoles(rawInt);

  const intensity = blur20(rawInt);
  l2Norm(intensity);
  l2Norm(dirs);

  return {
    intensity,
    dirs,
    hCrossTop,
    hCrossMid,
    hCrossBot,
    vCrossMid,
    holeCount,
    aspect: bw / bh,
    massOffsetX,
  };
}

function getMathTemplates(): MathTemplate[] {
  if (cachedMathTemplates) return cachedMathTemplates;
  const templates: MathTemplate[] = [];
  if (typeof document === 'undefined') return templates;

  const canvas = document.createElement('canvas');
  canvas.width = 56;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  if (!ctx) return templates;

  const chars = [
    ...'0123456789',
    'x', 'y', 'z', 'a', 'b', 'c', 'd', 'e', 'g', 'h', 'i', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w',
    '+', '-', '=', '/', '(', ')', '*', '%', '<', '>',
  ];

  const fonts = [
    { font: '500 36px Arial, Helvetica, sans-serif', tilt: 0 },
    { font: '600 36px "Times New Roman", Georgia, serif', tilt: 0 },
    { font: 'italic 500 36px Georgia, serif', tilt: 0.08 },
    { font: '500 34px monospace', tilt: 0 },
  ];

  for (const ch of chars) {
    for (const st of fonts) {
      // Italic serif only needed for math variables to keep printed digits crisp
      if (st.tilt > 0 && !/[a-z]/.test(ch)) continue;
      ctx.clearRect(0, 0, 56, 56);
      ctx.save();
      ctx.translate(28, 30);
      if (st.tilt) ctx.transform(1, 0, st.tilt, 1, 0, 0);
      ctx.font = st.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000000';
      ctx.fillText(ch, 0, 0);
      ctx.restore();

      const img = ctx.getImageData(0, 0, 56, 56);
      const mask = new Uint8Array(56 * 56);
      let minX = 56;
      let minY = 56;
      let maxX = -1;
      let maxY = -1;
      let sumX = 0;
      let area = 0;
      for (let y = 0; y < 56; y++) {
        for (let x = 0; x < 56; x++) {
          if (img.data[(y * 56 + x) * 4 + 3] > 32) {
            mask[y * 56 + x] = 1;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            sumX += x;
            area++;
          }
        }
      }
      if (area === 0 || maxX < minX || maxY < minY) continue;
      const bw = Math.max(1, maxX - minX + 1);
      const cx = (minX + maxX) / 2;
      const massOffsetX = (sumX / area - cx) / bw;
      const feat = buildFeatFromMask(mask, 56, minX, minY, maxX, maxY, massOffsetX);
      templates.push({ char: ch, feat });
    }
  }

  cachedMathTemplates = templates;
  return templates;
}

// ---------- Image Preprocessing & Bradley-Roth Adaptive Thresholding ----------

function binarizeImageData(img: ImageData): { mask: Uint8Array; w: number; h: number } {
  const { width: w, height: h, data } = img;
  const gray = new Float32Array(w * h);
  let gMin = 255;
  let gMax = 0;

  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = l;
    if (l < gMin) gMin = l;
    if (l > gMax) gMax = l;
  }

  // Normalize full contrast range
  const span = Math.max(20, gMax - gMin);
  for (let i = 0; i < w * h; i++) {
    gray[i] = ((gray[i] - gMin) * 255) / span;
  }

  // 2D Integral image for fast O(1) local mean computation
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    for (let x = 1; x <= w; x++) {
      rowSum += gray[(y - 1) * w + (x - 1)];
      integral[y * (w + 1) + x] = integral[(y - 1) * (w + 1) + x] + rowSum;
    }
  }

  const radius = Math.max(10, Math.round(Math.min(w, h) * 0.08));
  const darkMask = new Uint8Array(w * h);
  const brightMask = new Uint8Array(w * h);
  let darkCount = 0;
  let brightCount = 0;
  let globalSum = 0;

  for (let y = 0; y < h; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(w - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (w + 1) + (x2 + 1)] -
        integral[y1 * (w + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (w + 1) + x1] +
        integral[y1 * (w + 1) + x1];
      const mean = sum / count;
      const px = gray[y * w + x];
      globalSum += px;
      if (px < mean * 0.85 && mean - px > 14) {
        darkMask[y * w + x] = 1;
        darkCount++;
      } else if (px > mean * 1.15 && px - mean > 14) {
        brightMask[y * w + x] = 1;
        brightCount++;
      }
    }
  }

  const avgLuma = globalSum / Math.max(1, w * h);
  const useBright =
    avgLuma < 110 &&
    brightCount > w * h * 0.005 &&
    brightCount < w * h * 0.45 &&
    brightCount < darkCount * 1.15;
  const mask = useBright ? brightMask : darkMask;

  // Despeckle isolated 1px dots
  const clean = new Uint8Array(mask);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!mask[idx]) continue;
      let nbr = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          if (kx === 0 && ky === 0) continue;
          if (mask[(y + ky) * w + (x + kx)]) nbr++;
        }
      }
      if (nbr <= 1) clean[idx] = 0;
    }
  }

  return { mask: clean, w, h };
}

function extractComponents(mask: Uint8Array, w: number, h: number): CompBox[] {
  const visited = new Uint8Array(w * h);
  const comps: CompBox[] = [];
  const queue = new Int32Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (!mask[start] || visited[start]) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let sumX = 0;
      let area = 0;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        sumX += cx;
        area++;

        for (let ky = -1; ky <= 1; ky++) {
          const ny = cy + ky;
          if (ny < 0 || ny >= h) continue;
          for (let kx = -1; kx <= 1; kx++) {
            const nx = cx + kx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (mask[nIdx] && !visited[nIdx]) {
              visited[nIdx] = 1;
              queue[tail++] = nIdx;
            }
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      // Reject dust specks, giant borders, or notebook ruled hairlines
      if (area < 6 || (bw < 3 && bh < 3)) continue;
      if (bw > w * 0.85 && bh > h * 0.85) continue;
      if (bw > w * 0.55 && bh <= Math.max(4, h * 0.035)) continue;

      const boxCx = (minX + maxX) / 2;
      comps.push({
        minX,
        minY,
        maxX,
        maxY,
        w: bw,
        h: bh,
        cx: boxCx,
        cy: (minY + maxY) / 2,
        area,
        massOffsetX: (sumX / area - boxCx) / Math.max(1, bw),
      });
    }
  }

  return comps;
}

function mergeEquationMultiParts(comps: CompBox[]): CompBox[] {
  const sorted = [...comps].sort((a, b) => a.minX - b.minX);
  const used = new Array<boolean>(sorted.length).fill(false);
  const merged: CompBox[] = [];

  for (let i = 0; i < sorted.length; i++) {
    if (used[i]) continue;
    let cur = sorted[i];
    used[i] = true;

    for (let j = i + 1; j < sorted.length; j++) {
      if (used[j]) continue;
      const other = sorted[j];
      if (other.minX > cur.maxX + Math.max(cur.w, other.w) * 0.5) break;

      const xOverlap = Math.min(cur.maxX, other.maxX) - Math.max(cur.minX, other.minX);
      const minW = Math.min(cur.w, other.w);
      const centerClose = Math.abs(cur.cx - other.cx) <= Math.max(cur.w, other.w) * 0.45;
      const vGap =
        other.minY > cur.maxY
          ? other.minY - cur.maxY
          : cur.minY > other.maxY
            ? cur.minY - other.maxY
            : 0;

      // Case 1: Two stacked horizontal bars -> '='
      const curFlat = cur.w >= cur.h * 1.65;
      const otherFlat = other.w >= other.h * 1.65;
      if (
        curFlat &&
        otherFlat &&
        (xOverlap >= minW * 0.4 || centerClose) &&
        vGap <= Math.max(cur.w, other.w) * 1.15
      ) {
        const minX = Math.min(cur.minX, other.minX);
        const minY = Math.min(cur.minY, other.minY);
        const maxX = Math.max(cur.maxX, other.maxX);
        const maxY = Math.max(cur.maxY, other.maxY);
        cur = {
          minX,
          minY,
          maxX,
          maxY,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
          cx: (minX + maxX) / 2,
          cy: (minY + maxY) / 2,
          area: cur.area + other.area,
          massOffsetX: 0,
          isMergedEq: true,
        };
        used[j] = true;
        continue;
      }

      // Case 2: Dot above a stem (i / j)
      const oneSmall = cur.area < other.area * 0.45 || other.area < cur.area * 0.45;
      const dot = cur.area < other.area ? cur : other;
      const host = cur.area < other.area ? other : cur;
      if (
        oneSmall &&
        dot.maxY <= host.minY + host.h * 0.15 &&
        vGap <= host.h * 0.65 &&
        Math.abs(dot.cx - host.cx) <= Math.max(host.w * 0.85, 10)
      ) {
        const minX = Math.min(cur.minX, other.minX);
        const minY = Math.min(cur.minY, other.minY);
        const maxX = Math.max(cur.maxX, other.maxX);
        const maxY = Math.max(cur.maxY, other.maxY);
        cur = {
          minX,
          minY,
          maxX,
          maxY,
          w: maxX - minX + 1,
          h: maxY - minY + 1,
          cx: (minX + maxX) / 2,
          cy: (minY + maxY) / 2,
          area: cur.area + other.area,
          massOffsetX: host.massOffsetX,
        };
        used[j] = true;
      }
    }
    merged.push(cur);
  }

  return merged;
}

function classifyMathComp(
  comp: CompBox,
  mask: Uint8Array,
  imgW: number,
  typicalH: number,
  lineTopY: number,
  lineBotY: number
): { char: string; score: number; alt?: string } {
  if (comp.isMergedEq) {
    return { char: '=', score: 0.96 };
  }

  const aspect = comp.w / Math.max(1, comp.h);

  // Small baseline decimal dot vs superscript/multiply dot
  if (comp.w < typicalH * 0.28 && comp.h < typicalH * 0.28) {
    if (comp.cy > (lineTopY + lineBotY) / 2 + typicalH * 0.12) {
      return { char: '.', score: 0.92 };
    }
    return { char: '*', score: 0.8 };
  }

  // Flat horizontal minus sign
  if (aspect >= 2.0 && comp.h < typicalH * 0.34) {
    return { char: '-', score: 0.95 };
  }

  // Stacked double bar without split
  if (aspect >= 1.15 && comp.h < typicalH * 0.65 && comp.h >= typicalH * 0.28) {
    // Sample vertical middle slice; '=' has empty white band in middle row!
    const midY = Math.round(comp.cy);
    const midX = Math.round(comp.cx);
    let midInk = 0;
    for (let dx = -2; dx <= 2; dx++) {
      const sx = Math.max(comp.minX, Math.min(comp.maxX, midX + dx));
      if (mask[midY * imgW + sx]) midInk++;
    }
    if (midInk === 0) {
      return { char: '=', score: 0.94 };
    }
  }

  const feat = buildFeatFromMask(
    mask,
    imgW,
    comp.minX,
    comp.minY,
    comp.maxX,
    comp.maxY,
    comp.massOffsetX
  );
  const templates = getMathTemplates();

  let bestChar = '?';
  let bestScore = -Infinity;
  let altChar = '';
  let altScore = -Infinity;

  for (const tpl of templates) {
    const ratioDiff = Math.abs(
      Math.log(Math.max(0.15, feat.aspect) / Math.max(0.15, tpl.feat.aspect))
    );
    if (ratioDiff > 1.0) continue;

    let dotInt = 0;
    for (let i = 0; i < feat.intensity.length; i++) {
      dotInt += feat.intensity[i] * tpl.feat.intensity[i];
    }

    let dotDir = 0;
    for (let i = 0; i < feat.dirs.length; i++) {
      dotDir += feat.dirs[i] * tpl.feat.dirs[i];
    }

    const crossPen =
      (Math.abs(feat.hCrossMid - tpl.feat.hCrossMid) +
        Math.abs(feat.vCrossMid - tpl.feat.vCrossMid) +
        0.55 * Math.abs(feat.hCrossTop - tpl.feat.hCrossTop) +
        0.55 * Math.abs(feat.hCrossBot - tpl.feat.hCrossBot)) *
      0.026;

    let score = 0.54 * dotInt + 0.46 * dotDir - ratioDiff * 0.14 - crossPen;

    // Topological hole matching: separates 0/4/6/8/9/a/b/d/o/p/q cleanly
    if (feat.holeCount === tpl.feat.holeCount) {
      if (feat.holeCount > 0) score += 0.06;
    } else {
      score -= Math.min(0.1, Math.abs(feat.holeCount - tpl.feat.holeCount) * 0.05);
    }

    // Center-of-mass asymmetry for '(' vs ')' and '3'/'5'/'2'
    score -= Math.abs(feat.massOffsetX - tpl.feat.massOffsetX) * 0.12;

    // Prioritize common math digits & variables slightly over rare symbols
    if (/^[0-9xy+\-=()/.]$/.test(tpl.char)) {
      score += 0.025;
    }

    if (score > bestScore) {
      if (tpl.char !== bestChar) {
        altChar = bestChar;
        altScore = bestScore;
      }
      bestScore = score;
      bestChar = tpl.char;
    } else if (tpl.char !== bestChar && score > altScore) {
      altScore = score;
      altChar = tpl.char;
    }
  }

  return { char: bestChar, score: bestScore, alt: altChar };
}

function normalizeMathEquationText(raw: string): string {
  let s = raw
    .replace(/\s+/g, ' ')
    .replace(/÷/g, '/')
    .replace(/−|–/g, '-')
    .trim();

  // Fix common character confusions inside numeric/equation context:
  // 'O' / 'o' next to digits or operators (outside 'cos'/'log') -> '0'
  s = s.replace(/(?<=\d)[Oo](?=\d|\s|$|[+\-*/=^)])/g, '0');
  s = s.replace(/(?<=^|[+\-*/=(^]\s*)[Oo](?=\d)/g, '0');

  // 'l' adjacent to digits -> '1' (outside ln/log)
  s = s.replace(/(?<=\d)l/g, '1');
  s = s.replace(/l(?=\d)/g, '1');

  // Space out binary '=', '+', '-' neatly without breaking unary '-x' or 'x^-2'
  s = s
    .replace(/\s*=\s*/g, ' = ')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/(?<=[a-zA-Z0-9)])\s*-\s*(?=[a-zA-Z0-9(])/g, ' - ')
    .replace(/\s*\^\s*/g, '^')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return s;
}

export function recognizeMathFromImageData(img: ImageData): ImageOcrResult {
  const { mask, w, h } = binarizeImageData(img);
  const rawComps = extractComponents(mask, w, h);
  if (rawComps.length === 0) {
    return { text: '', confidence: 0, componentCount: 0 };
  }

  const comps = mergeEquationMultiParts(rawComps);

  // Typical main character height (70th percentile)
  const heights = comps
    .map((c) => c.h)
    .filter((ch) => ch >= 6)
    .sort((a, b) => a - b);
  const typicalH = Math.max(
    14,
    heights.length > 0 ? heights[Math.floor(heights.length * 0.7)] : 24
  );

  // Group into lines (prefer the dominant central line if single equation crop)
  interface LineGroup {
    comps: CompBox[];
    minY: number;
    maxY: number;
    cy: number;
  }
  const lines: LineGroup[] = [];
  const ySorted = [...comps].sort((a, b) => a.cy - b.cy);

  for (const c of ySorted) {
    let bestLine: LineGroup | null = null;
    let bestDist = Infinity;
    for (const ln of lines) {
      const dist = Math.abs(c.cy - ln.cy);
      const overlapY = Math.min(ln.maxY, c.maxY) - Math.max(ln.minY, c.minY);
      if ((overlapY > -typicalH * 0.15 || dist < typicalH * 0.85) && dist < bestDist) {
        bestDist = dist;
        bestLine = ln;
      }
    }
    if (bestLine) {
      bestLine.comps.push(c);
      bestLine.minY = Math.min(bestLine.minY, c.minY);
      bestLine.maxY = Math.max(bestLine.maxY, c.maxY);
      bestLine.cy = (bestLine.minY + bestLine.maxY) / 2;
    } else {
      lines.push({ comps: [c], minY: c.minY, maxY: c.maxY, cy: c.cy });
    }
  }

  lines.sort((a, b) => a.minY - b.minY);

  // Use the line with most math-like components (or join multiple lines if simultaneous system)
  const lineTexts: string[] = [];
  let scoreSum = 0;
  let charTotal = 0;

  for (const ln of lines) {
    ln.comps.sort((a, b) => a.minX - b.minX);
    const mainHs = ln.comps
      .map((c) => c.h)
      .filter((ch) => ch >= typicalH * 0.55)
      .sort((a, b) => a - b);
    const lineH = mainHs.length > 0 ? mainHs[Math.floor(mainHs.length * 0.6)] : typicalH;

    let out = '';
    let prevComp: CompBox | null = null;
    let prevChar = '';
    let inSuperscript = false;

    for (const c of ln.comps) {
      const res = classifyMathComp(c, mask, w, lineH, ln.minY, ln.maxY);
      let ch = res.char;
      scoreSum += res.score;
      charTotal++;

      // Check superscript position (e.g. '2' raised after 'x' or ')')
      if (prevComp) {
        const gap = c.minX - prevComp.maxX;
        const isSmallRaised =
          c.h <= lineH * 0.72 &&
          c.maxY <= ln.minY + lineH * 0.68 &&
          c.cy < prevComp.cy - lineH * 0.12;
        const prevOperand = /[a-zA-Z0-9)]/.test(prevChar);
        const supChar = /[0-9n]/.test(ch);

        if (!inSuperscript && isSmallRaised && prevOperand && supChar && gap < lineH * 0.85) {
          out += '^';
          inSuperscript = true;
        } else if (inSuperscript && !isSmallRaised) {
          inSuperscript = false;
        } else if (gap > lineH * 0.52) {
          out += ' ';
        }
      }

      // Context hint: if ch === 'x' between two digits like "3 x 4", keep '*' when small or centered
      if (ch === 'x' && /\d$/.test(out.trim()) && c.h < lineH * 0.65) {
        ch = '*';
      }

      out += ch;
      prevComp = c;
      prevChar = ch;
    }

    const norm = normalizeMathEquationText(out);
    if (norm) lineTexts.push(norm);
  }

  const finalText = lineTexts.join(', ');
  const avgConfidence = charTotal > 0 ? Math.max(0, Math.min(1, scoreSum / charTotal)) : 0;

  return {
    text: finalText,
    confidence: avgConfidence,
    componentCount: comps.length,
  };
}

/**
 * Downscales & crops a Blob / File / HTMLVideoElement / HTMLImageElement into an ImageData buffer
 * and transcribes any math equation offline.
 */
export async function recognizeMathFromFileOrDataUrl(
  source: File | Blob | string,
  cropRect?: { sx: number; sy: number; sw: number; sh: number }
): Promise<ImageOcrResult> {
  if (typeof document === 'undefined') {
    return { text: '', confidence: 0, componentCount: 0 };
  }

  let objectUrl: string | null = null;
  const srcUrl =
    typeof source === 'string'
      ? source
      : (objectUrl = URL.createObjectURL(source));

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode captured photo'));
      el.src = srcUrl;
    });

    const sx = cropRect ? cropRect.sx : 0;
    const sy = cropRect ? cropRect.sy : 0;
    const sw = cropRect ? cropRect.sw : img.naturalWidth || img.width;
    const sh = cropRect ? cropRect.sh : img.naturalHeight || img.height;

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(1, sw, sh));
    const dw = Math.max(32, Math.round(sw * scale));
    const dh = Math.max(32, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { text: '', confidence: 0, componentCount: 0 };

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
    const imgData = ctx.getImageData(0, 0, dw, dh);
    return recognizeMathFromImageData(imgData);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
