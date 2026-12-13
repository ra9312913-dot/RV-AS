// Pure 2D PCB & Assembly Viewer for Robotics Lab (zero WebGL contexts, ~2 GB RAM tablet friendly).
import * as THREE from 'three';
import { Board } from './board.js';
import { encodeCanvasThumb } from './thumbCache.js';

const DEG = Math.PI / 180;
const MODEL_CACHE = new Map();

const PIN_KIND_COLORS = {
  pwr: '#e0392f',
  gnd: '#22262b',
  dig: '#2b7fe0',
  ana: '#2fa457',
  com: '#9050c8',
  ctl: '#ee8a1e',
  nc: '#8a8a8a',
};

const KITS = {
  uno: {
    order: ['usbchip', 'reg5v', 'led_on', 'led_l', 'led_txrx', 'crystal', 'reset', 'caps', 'mcu', 'icsp', 'hdr_power', 'hdr_analog', 'hdr_digital', 'usb', 'jack'],
    power: 'led_on',
  },
  nano: {
    order: ['mcu', 'crystal', 'leds_serial', 'led_pwr', 'led_l', 'reset', 'usb', 'icsp', 'hdr_top', 'hdr_bottom'],
    power: 'led_pwr',
  },
  mega: {
    order: ['mcu', 'usbchip', 'crystal', 'reg5v', 'led_on', 'led_l', 'led_txrx', 'reset', 'icsp', 'hdr_power', 'hdr_analog', 'hdr_pwm', 'hdr_comm', 'hdr_digital', 'usb', 'jack'],
    power: 'led_on',
  },
  esp32: {
    ride: { antenna: 'module' },
    order: ['usbchip', 'autoreset', 'diode', 'led_pwr', 'led_d2', 'tant', 'reg3v3', 'btn_en', 'btn_boot', 'usb', 'module', 'hdr_top', 'hdr_bottom'],
    power: 'led_pwr',
  },
  nodemcu: {
    skip: ['autoreset', 'divider'],
    ride: { antenna: 'module', led: 'module' },
    order: ['usbchip', 'diode', 'led_d0', 'reg3v3', 'btn_rst', 'btn_flash', 'usb', 'module', 'hdr_top', 'hdr_bottom'],
    power: 'led',
  },
  pico: {
    skip: ['pads_gpio', 'debug', 'testpads'],
    order: ['mcu', 'flash', 'crystal', 'reg', 'coil', 'diode', 'led', 'bootsel', 'usb'],
    power: 'led',
  },
  bluepill: {
    skip: ['passives'],
    order: ['mcu', 'led_pc13', 'led_pwr', 'crystal32k', 'reset', 'usb', 'crystal', 'swd', 'boot', 'hdr_top', 'hdr_bottom'],
    power: 'led_pwr',
  },
  rpi4: {
    order: ['soc', 'ram', 'usbctrl', 'ethphy', 'pmic', 'wifi', 'leds', 'usbc', 'hdmi', 'audio', 'csi', 'dsi', 'poe', 'gpio', 'ethernet', 'usb2', 'usb3'],
    power: 'leds',
  },
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function firstSentence(text = '') {
  const m = /[.!?…](?=\s+[A-Z“"'(]|\s*$)/.exec(text.length > 24 ? text.slice(24) : text);
  return m ? text.slice(0, (text.length > 24 ? 24 : 0) + m.index + 1) : text;
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
  } else {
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
}

export function extractBoard2DModel(def) {
  if (!def || !def.id) return null;
  if (MODEL_CACHE.has(def.id)) return MODEL_CACHE.get(def.id);

  let built = null;
  const prevSkip = Board.skipPaint;
  try {
    Board.skipPaint = true;
    built = def.build({ quality: 0.25 });
  } finally {
    Board.skipPaint = prevSkip;
  }

  const meta = built.meta || {
    w: built.w || 68,
    h: built.h || 53,
    r: 1.5,
    outline: null,
    holes: [],
    theme: { pour: '#0d7d8a', base: '#085863', trace: '#1391a0', silk: '#f3f3ec', edge: '#9fae9a' },
    plating: 'gold',
    layers: { top: { keep: [], traces: [], vias: [], pads: [], holes: [], silk: [] }, bottom: { keep: [], traces: [], vias: [], pads: [], holes: [], silk: [] } },
    placed: [],
  };

  // Extract clean plain-JS objects & immediately release all Three.js geometries
  const placed = [];
  const partMap = {};

  for (const item of meta.placed || []) {
    if (item.name === 'passives' && !item.partId) continue;
    const xMin = Number(item.xMin) || 0;
    const xMax = Number(item.xMax) || 0;
    const yMin = Number(item.yMin) || 0;
    const yMax = Number(item.yMax) || 0;
    const wMm = Math.max(0.4, xMax - xMin);
    const hMm = Math.max(0.4, yMax - yMin);
    const side = (item.place && item.place.side) || 'top';
    const entry = {
      partId: item.partId || null,
      name: item.name || '',
      rot: (item.place && item.place.rot) || 0,
      px: (item.place && item.place.x) ?? (xMin + xMax) / 2,
      py: (item.place && item.place.y) ?? (yMin + yMax) / 2,
      side,
      xMin,
      xMax,
      yMin,
      yMax,
      w: wMm,
      h: hMm,
      area: wMm * hMm,
      cx: (xMin + xMax) / 2,
      cy: (yMin + yMax) / 2,
    };
    placed.push(entry);
    if (entry.partId) {
      if (!partMap[entry.partId]) {
        partMap[entry.partId] = {
          id: entry.partId,
          boxes: [],
          sides: new Set(),
          xMin: Infinity,
          xMax: -Infinity,
          yMin: Infinity,
          yMax: -Infinity,
        };
      }
      const pm = partMap[entry.partId];
      pm.boxes.push(entry);
      pm.sides.add(side);
      pm.xMin = Math.min(pm.xMin, xMin);
      pm.xMax = Math.max(pm.xMax, xMax);
      pm.yMin = Math.min(pm.yMin, yMin);
      pm.yMax = Math.max(pm.yMax, yMax);
    }
  }

  for (const pm of Object.values(partMap)) {
    const first = pm.boxes[0];
    pm.cx = first ? first.cx : (pm.xMin + pm.xMax) / 2;
    pm.cy = first ? first.cy : (pm.yMin + pm.yMax) / 2;
    pm.side = pm.sides.size > 1 ? 'both' : (pm.sides.has('bottom') ? 'bottom' : 'top');
  }

  // Also grab any passives child positions from built.group before disposing
  const smdPassives = [];
  if (built.group) {
    built.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(built.group.matrixWorld).invert();
    for (const ch of built.group.children) {
      if (ch.name === 'passives') {
        for (const sub of ch.children) {
          if (!sub.isMesh || !sub.geometry) continue;
          // compute box only if small count, otherwise skip giant merged mesh
          if (sub.geometry.attributes?.position?.count > 4000) continue;
          const bx = new THREE.Box3().setFromObject(sub).applyMatrix4(inv);
          const sw = bx.max.x - bx.min.x;
          const sh = bx.max.z - bx.min.z;
          if (sw > 0.2 && sw < 12 && sh > 0.2 && sh < 12) {
            smdPassives.push({
              xMin: bx.min.x + meta.w / 2,
              xMax: bx.max.x + meta.w / 2,
              yMin: meta.h / 2 - bx.max.z,
              yMax: meta.h / 2 - bx.min.z,
              side: 'top',
            });
          }
        }
      }
    }
  }

  const pins = (built.pins || []).map((p) => ({ ...p }));
  try { built.dispose(); } catch {}

  const model = {
    id: def.id,
    w: meta.w,
    h: meta.h,
    r: meta.r || 1.5,
    outline: meta.outline ? meta.outline.map((pt) => [pt[0], pt[1]]) : null,
    holes: (meta.holes || []).map((hl) => ({ ...hl })),
    theme: { ...meta.theme },
    plating: meta.plating || 'gold',
    layers: meta.layers,
    placed,
    partMap,
    pins,
    smdPassives,
  };

  MODEL_CACHE.set(def.id, model);
  return model;
}

// ───────────────────────── 2D PCB & Component Painting (in board mm) ─────────────────────────
function traceBoardOutlinePath(ctx, model) {
  const { w, h, r, outline } = model;
  if (outline && outline.length >= 3) {
    ctx.beginPath();
    outline.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
  } else {
    drawRoundedRectPath(ctx, 0, 0, w, h, Math.max(0.4, r || 1.2));
  }
  for (const hl of model.holes || []) {
    ctx.moveTo(hl.x + hl.d / 2, hl.y);
    ctx.arc(hl.x, hl.y, hl.d / 2, 0, Math.PI * 2, true);
  }
}

function drawPcbLayers(ctx, model, side) {
  const L = model.layers[side] || { keep: [], traces: [], vias: [], pads: [], holes: [], silk: [] };
  const th = model.theme;
  const bottom = side === 'bottom';

  ctx.save();
  // Board drop shadow & thickness edge
  ctx.save();
  ctx.shadowColor = 'rgba(36, 16, 11, 0.24)';
  ctx.shadowBlur = 1.8;
  ctx.shadowOffsetY = -0.6;
  traceBoardOutlinePath(ctx, model);
  ctx.fillStyle = th.base;
  ctx.fill('evenodd');
  ctx.restore();

  // Clip inside PCB outline + mounting holes
  traceBoardOutlinePath(ctx, model);
  ctx.clip('evenodd');

  // Solder mask pour
  ctx.fillStyle = th.pour;
  ctx.fillRect(-2, -2, model.w + 4, model.h + 4);

  // Subtle FR-4 weave / copper texture lines
  ctx.fillStyle = th.base;
  for (const k of L.keep || []) {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate((k.rot || 0) * DEG);
    ctx.fillRect(-k.w / 2, -k.h / 2, k.w, k.h);
    ctx.restore();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Copper trace clearance halo
  ctx.strokeStyle = th.base;
  for (const t of L.traces || []) {
    ctx.lineWidth = (t.w || 0.25) + 0.36;
    ctx.beginPath();
    t.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }

  // Copper traces
  ctx.strokeStyle = th.trace;
  for (const t of L.traces || []) {
    ctx.lineWidth = Math.max(0.18, t.w || 0.25);
    ctx.beginPath();
    t.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }

  // Vias
  for (const v of L.vias || []) {
    ctx.fillStyle = th.trace;
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.d / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f0c0a';
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.d * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pads
  for (const p of L.pads || []) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((p.rot || 0) * DEG);
    ctx.fillStyle = p.fin === 'tin' ? '#d4d8dc' : '#dfb95d';
    if (p.shape === 'round') {
      ctx.beginPath();
      ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawRoundedRectPath(ctx, -p.w / 2, -p.h / 2, p.w, p.h, p.shape === 'oval' ? Math.min(p.w, p.h) / 2 : Math.min(p.w, p.h) * 0.14);
      ctx.fill();
    }
    ctx.restore();
  }

  // Drilled holes
  ctx.fillStyle = '#18110e';
  for (const hl of L.holes || []) {
    ctx.beginPath();
    ctx.arc(hl.x, hl.y, hl.d / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Silkscreen
  for (const o of L.silk || []) {
    ctx.save();
    const col = o.color || th.silk;
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    if (o.k === 'text') {
      ctx.translate(o.x, o.y);
      if (bottom) {
        // Because bottom viewport mirrors X, flip text locally so it always reads left-to-right & upright
        ctx.scale(-1, -1);
        ctx.rotate((-(o.rot || 0) + 180) * DEG);
      } else {
        ctx.rotate((o.rot || 0) * DEG);
        ctx.scale(1, -1);
      }
      const pxSize = Math.max(0.5, (o.size || 1) * 1.28);
      ctx.font = `${o.weight || 600} ${pxSize * 16}px "Arial Narrow", "Plus Jakarta Sans", Arial, sans-serif`;
      ctx.scale(1 / 16, 1 / 16);
      ctx.textAlign = o.align || 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.str, 0, 0);
    } else if (o.k === 'line') {
      ctx.lineWidth = o.w || 0.16;
      ctx.beginPath();
      o.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (o.closed) ctx.closePath();
      ctx.stroke();
    } else if (o.k === 'rect') {
      ctx.translate(o.x, o.y);
      ctx.rotate((o.rot || 0) * DEG);
      ctx.lineWidth = o.lw || 0.16;
      drawRoundedRectPath(ctx, -o.w / 2, -o.h / 2, o.w, o.h, o.r || 0);
      o.fill ? ctx.fill() : ctx.stroke();
    } else if (o.k === 'circle') {
      ctx.lineWidth = o.lw || 0.16;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
      o.fill ? ctx.fill() : ctx.stroke();
    }
    ctx.restore();
  }

  // Board outer bezel stroke
  ctx.strokeStyle = th.edge || 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 0.28;
  traceBoardOutlinePath(ctx, model);
  ctx.stroke();

  ctx.restore();
}

function drawPinDotsAndSockets(ctx, item, model) {
  const { xMin, yMin, w, h } = item;
  const pitch = 2.54;
  const nx = Math.max(1, Math.round(w / pitch));
  const ny = Math.max(1, Math.round(h / pitch));
  const isFemale = item.name.includes('female');

  ctx.save();
  drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.25);
  ctx.fillStyle = isFemale ? '#1c1e22' : '#26292e';
  ctx.fill();
  ctx.strokeStyle = '#0c0d0f';
  ctx.lineWidth = 0.18;
  ctx.stroke();

  const dx = w / nx;
  const dy = h / ny;
  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      const px = xMin + (ix + 0.5) * dx;
      const py = yMin + (iy + 0.5) * dy;
      if (isFemale) {
        ctx.fillStyle = '#0b0c0e';
        ctx.fillRect(px - 0.55, py - 0.55, 1.1, 1.1);
        ctx.fillStyle = '#5f563d';
        ctx.fillRect(px - 0.25, py - 0.25, 0.5, 0.5);
      } else {
        ctx.fillStyle = '#18191c';
        ctx.beginPath();
        ctx.arc(px, py, 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2be58';
        ctx.fillRect(px - 0.34, py - 0.34, 0.68, 0.68);
      }
    }
  }
  ctx.restore();
}

function drawComponent2D(ctx, item, model, { ghost = false, hot = false, selected = false, powered = false, bottomMirror = false } = {}) {
  const { xMin, yMin, w, h, cx, cy, name, partId } = item;
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.32;

  // Component types
  if (name.startsWith('header-') || name === 'swd-base') {
    drawPinDotsAndSockets(ctx, item, model);
  } else if (name === 'dip') {
    // DIP IC in socket
    const horizontal = w >= h;
    ctx.fillStyle = '#1a1c1f';
    drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.35);
    ctx.fill();
    ctx.strokeStyle = '#36393e';
    ctx.lineWidth = 0.18;
    ctx.stroke();

    // Silver pins on long edges
    ctx.fillStyle = '#cfd4d8';
    const count = Math.max(4, Math.round((horizontal ? w : h) / 2.54));
    for (let i = 0; i < count; i++) {
      if (horizontal) {
        const px = xMin + ((i + 0.5) / count) * w;
        ctx.fillRect(px - 0.35, yMin - 0.25, 0.7, 0.9);
        ctx.fillRect(px - 0.35, yMin + h - 0.65, 0.7, 0.9);
      } else {
        const py = yMin + ((i + 0.5) / count) * h;
        ctx.fillRect(xMin - 0.25, py - 0.35, 0.9, 0.7);
        ctx.fillRect(xMin + w - 0.65, py - 0.35, 0.9, 0.7);
      }
    }
    // Inner molded chip body
    const m = Math.min(w, h) * 0.14;
    ctx.fillStyle = '#24272b';
    drawRoundedRectPath(ctx, xMin + m, yMin + m, w - 2 * m, h - 2 * m, 0.3);
    ctx.fill();
    // Notch + IC label
    ctx.fillStyle = '#3a3e44';
    ctx.beginPath();
    ctx.arc(horizontal ? xMin + m + 0.8 : cx, horizontal ? cy : yMin + m + 0.8, 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === 'qfp' || name === 'qfn' || name === 'soic' || name === 'bga') {
    // Gull-wing leads or perimeter terminals
    if (name === 'qfp' || name === 'soic') {
      ctx.fillStyle = '#d3d8dc';
      const padStep = name === 'soic' ? 1.15 : 0.7;
      const nX = Math.max(3, Math.floor(w / padStep));
      const nY = Math.max(3, Math.floor(h / padStep));
      for (let i = 1; i < nX; i++) {
        const lx = xMin + (i / nX) * w;
        ctx.fillRect(lx - 0.16, yMin, 0.32, h);
      }
      if (name === 'qfp') {
        for (let i = 1; i < nY; i++) {
          const ly = yMin + (i / nY) * h;
          ctx.fillRect(xMin, ly - 0.16, w, 0.32);
        }
      }
    }
    const inset = name === 'qfp' ? Math.min(w, h) * 0.14 : name === 'soic' ? Math.min(w, h) * 0.18 : 0.15;
    ctx.fillStyle = '#202226';
    drawRoundedRectPath(ctx, xMin + inset, yMin + inset, Math.max(0.8, w - 2 * inset), Math.max(0.8, h - 2 * inset), 0.3);
    ctx.fill();
    ctx.strokeStyle = '#3f434a';
    ctx.lineWidth = 0.15;
    ctx.stroke();
    // Pin-1 dot
    ctx.fillStyle = '#b4b8bd';
    ctx.beginPath();
    ctx.arc(xMin + inset + 0.55, yMin + inset + 0.55, Math.min(0.35, Math.min(w, h) * 0.08), 0, Math.PI * 2);
    ctx.fill();
  } else if (name.startsWith('usb') || name === 'rj45' || name === 'microHdmi' || name === 'shieldCan' || name === 'rfModule') {
    const isRf = name === 'rfModule';
    if (isRf) {
      // Dark module PCB base + silver RF shield can + gold PCB meander antenna
      ctx.fillStyle = '#1b1d20';
      drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.4);
      ctx.fill();
      const canFrac = 0.68;
      const cw = w >= h ? w * canFrac : w - 1.2;
      const ch = w >= h ? h - 1.2 : h * canFrac;
      const cx0 = w >= h ? (cx > model.w / 2 ? xMin + 0.6 : xMin + w - cw - 0.6) : xMin + 0.6;
      const cy0 = w >= h ? yMin + 0.6 : (cy > model.h / 2 ? yMin + 0.6 : yMin + h - ch - 0.6);
      ctx.fillStyle = '#b8bcc0';
      drawRoundedRectPath(ctx, cx0, cy0, cw, ch, 0.4);
      ctx.fill();
      ctx.strokeStyle = '#6f7479';
      ctx.lineWidth = 0.2;
      ctx.stroke();
      // Gold antenna trace bars
      ctx.strokeStyle = '#e0b857';
      ctx.lineWidth = 0.45;
      const antX = w >= h ? (cx0 > xMin + 1 ? xMin + 1.4 : xMin + w - 5) : xMin + 2.2;
      const antY = w >= h ? yMin + 2.5 : (cy0 > yMin + 1 ? yMin + 1.5 : yMin + h - 4.5);
      ctx.beginPath();
      if (w >= h) {
        ctx.moveTo(antX, antY); ctx.lineTo(antX + 3, antY); ctx.lineTo(antX + 3, antY + 4); ctx.lineTo(antX, antY + 4);
      } else {
        ctx.moveTo(antX, antY); ctx.lineTo(antX, antY + 2.5); ctx.lineTo(antX + 5, antY + 2.5); ctx.lineTo(antX + 5, antY);
      }
      ctx.stroke();
    } else {
      // Metallic connector shell
      const grad = ctx.createLinearGradient(xMin, yMin, xMin + w, yMin + h);
      grad.addColorStop(0, '#cfd4d8');
      grad.addColorStop(0.5, '#eef1f3');
      grad.addColorStop(1, '#aeb4b9');
      ctx.fillStyle = grad;
      drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.5);
      ctx.fill();
      ctx.strokeStyle = '#5f646a';
      ctx.lineWidth = 0.24;
      ctx.stroke();
      // Subtle seam / dark mouth detail
      ctx.strokeStyle = '#73787e';
      ctx.lineWidth = 0.18;
      ctx.strokeRect(xMin + 0.6, yMin + 0.6, Math.max(0.5, w - 1.2), Math.max(0.5, h - 1.2));
    }
  } else if (name === 'barrelJack' || name === 'audioJack' || name === 'fpc' || name === 'microSD' || name === 'jstPH') {
    ctx.fillStyle = name === 'fpc' || name === 'jstPH' ? '#e6dfcc' : (name === 'microSD' ? '#c2c7cc' : '#1b1d20');
    drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.4);
    ctx.fill();
    ctx.strokeStyle = '#4f5358';
    ctx.lineWidth = 0.22;
    ctx.stroke();
    if (name === 'barrelJack') {
      ctx.fillStyle = '#d3d7dc';
      ctx.beginPath();
      ctx.arc(xMin + 2.2, cy, Math.min(w, h) * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (name === 'capElec') {
    const r = Math.min(w, h) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#dce0e4';
    ctx.fill();
    ctx.clip();
    // Dark polarity band on one side
    ctx.fillStyle = '#1f2328';
    ctx.fillRect(cx - r, cy - r, r * 0.72, r * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#6c7075';
    ctx.lineWidth = 0.2;
    ctx.stroke();
  } else if (name.startsWith('crystal')) {
    ctx.fillStyle = '#d5d9dd';
    drawRoundedRectPath(ctx, xMin, yMin, w, h, Math.min(w, h) * 0.38);
    ctx.fill();
    ctx.strokeStyle = '#74797f';
    ctx.lineWidth = 0.18;
    ctx.stroke();
  } else if (name.startsWith('button') || name === 'slideSwitch') {
    ctx.fillStyle = '#c5c9cd';
    drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.35);
    ctx.fill();
    ctx.strokeStyle = '#686d73';
    ctx.lineWidth = 0.18;
    ctx.stroke();
    // Tactile plunger cap
    ctx.fillStyle = name === 'button-white' ? '#f5f4f0' : '#25272b';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (name === 'led') {
    ctx.fillStyle = '#f2efe9';
    drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.2);
    ctx.fill();
    const isPower = partId && (partId.includes('on') || partId.includes('pwr') || partId === 'led' || partId === 'leds');
    const col = isPower ? '#22e564' : '#ffaa1d';
    ctx.fillStyle = col;
    ctx.fillRect(cx - w * 0.26, cy - h * 0.28, w * 0.52, h * 0.56);
    if (powered || isPower) {
      const g = ctx.createRadialGradient(cx, cy, 0.1, cx, cy, Math.max(w, h) * 2.1);
      g.addColorStop(0, isPower ? 'rgba(34, 229, 100, 0.65)' : 'rgba(255, 176, 40, 0.45)');
      g.addColorStop(1, 'rgba(34, 229, 100, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(w, h) * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (name === 'sot223' || name === 'sot23' || name === 'inductor' || name === 'tantalum' || name === 'diode') {
    ctx.fillStyle = '#d3d7db';
    ctx.fillRect(xMin, yMin + h * 0.15, w, h * 0.7);
    ctx.fillStyle = name === 'tantalum' ? '#e59a24' : '#222428';
    drawRoundedRectPath(ctx, xMin + w * 0.12, yMin + h * 0.08, w * 0.76, h * 0.84, 0.22);
    ctx.fill();
  } else if (name === 'antenna' || name === 'pads' || name === 'debug' || name === 'testpads') {
    // PCB feature already painted on copper/silk, draw subtle outline only if selected/hot
    if (selected || hot) {
      drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.3);
      ctx.fillStyle = 'rgba(232, 68, 34, 0.12)';
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2d3136';
    drawRoundedRectPath(ctx, xMin, yMin, w, h, 0.25);
    ctx.fill();
    ctx.strokeStyle = '#60656d';
    ctx.lineWidth = 0.15;
    ctx.stroke();
  }

  // Subtle chip silkscreen tag on major ICs
  if ((name === 'dip' || name === 'qfp' || name === 'qfn') && Math.max(w, h) > 4.2 && !ghost) {
    ctx.save();
    ctx.translate(cx, cy);
    if (bottomMirror) ctx.scale(-1, -1);
    else ctx.scale(1, -1);
    const labelTxt = partId === 'mcu' || partId === 'soc' ? partId.toUpperCase() : partId === 'usbchip' ? 'USB' : '';
    if (labelTxt) {
      ctx.fillStyle = 'rgba(220, 224, 228, 0.62)';
      const fs = clamp(Math.min(w, h) * 0.26, 0.8, 2.6);
      ctx.font = `700 ${fs * 16}px "JetBrains Mono", monospace`;
      ctx.scale(1 / 16, 1 / 16);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelTxt, 0, 0);
    }
    ctx.restore();
  }

  // Hover or Selection Halo (Orangish-Reddish highlight)
  if (hot || selected) {
    const pad = 0.65;
    drawRoundedRectPath(ctx, xMin - pad, yMin - pad, w + pad * 2, h + pad * 2, 0.65);
    ctx.fillStyle = selected ? 'rgba(232, 68, 34, 0.22)' : 'rgba(232, 68, 34, 0.12)';
    ctx.fill();
    ctx.strokeStyle = '#e84422';
    ctx.lineWidth = selected ? 0.55 : 0.38;
    ctx.stroke();
  }

  ctx.restore();
}

export function renderBoard2DThumb(def, width = 180, height = 117) {
  const model = extractBoard2DModel(def);
  if (!model) return '';
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const pad = 10;
  const scale = Math.min((width - pad * 2) / model.w, (height - pad * 2) / model.h);

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(scale, -scale);
  ctx.translate(-model.w / 2, -model.h / 2);

  drawPcbLayers(ctx, model, 'top');
  for (const item of model.placed) {
    if (item.side === 'bottom') continue;
    drawComponent2D(ctx, item, model, {});
  }
  ctx.restore();

  const url = encodeCanvasThumb(c);
  c.width = 0;
  c.height = 0;
  return url;
}

// ───────────────────────── Interactive 2D Board & Disassembly Viewer ─────────────────────────
export class Board2DViewer {
  constructor(container) {
    this.el = container;
    this.handlers = {};
    this.model = null;
    this.def = null;
    this.viewName = 'top'; // 'top' | 'bottom' | 'both'
    this.rotDeg = 0;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.hoverPartId = null;
    this.selectedPartId = null;
    this.highlightPartId = null;
    this.hoverPin = null;
    this.autoRotate = false;
    this.frame = { top: 0, right: 0, bottom: 0, left: 0 };

    // Animation state
    this._anim = null;
    this._raf = 0;
    this._dirty = true;
    this.dragging = false;

    // 2D Kit Disassembly state
    this.asm = {
      active: false,
      phase: 'idle', // 'play' | 'done'
      challenge: false,
      pieces: [],
      carried: null,
      hold: null,
      t0: 0,
      seconds: 0,
      hints: 0,
      misses: 0,
      sparks: [],
      smoke: [],
      powerOn: false,
      trayRects: [],
      hoverFootId: null,
    };

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'b2d-canvas';
    Object.assign(this.canvas.style, {
      display: 'block',
      width: '100%',
      height: '100%',
      touchAction: 'none',
      outline: 'none',
    });
    this.el.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');

    this._ptrs = new Map();
    this._gesture = null;
    this._viewports = []; // [{ side, cx, cy, scale, mirrorX, rotRad }]

    this._bindEvents();
    this._measureCanvas();
    this._scheduleDraw();
  }

  on(name, fn) {
    (this.handlers[name] ||= []).push(fn);
    return this;
  }

  _emit(name, payload) {
    for (const fn of this.handlers[name] || []) {
      try { fn(payload); } catch (err) { console.error(err); }
    }
  }

  async show(def) {
    this._emit('loading', true);
    try {
      this.def = def;
      this.model = extractBoard2DModel(def);
      this.hoverPartId = null;
      this.selectedPartId = null;
      this.highlightPartId = null;
      this.hoverPin = null;
      this.rotDeg = 0;
      this.zoom = 1;
      this.panX = 0;
      this.panY = 0;
      this._dirty = true;
      this._scheduleDraw();
      this._emit('frame');
    } finally {
      this._emit('loading', false);
    }
  }

  partIds() {
    if (!this.model) return [];
    return Object.keys(this.model.partMap);
  }

  setFrame(f) {
    Object.assign(this.frame, f || {});
    this._dirty = true;
    this._scheduleDraw();
  }

  setView(viewName = 'top', animate = true) {
    const mapped = viewName === 'iso' || viewName === 'front' ? 'top' : viewName;
    this.viewName = ['top', 'bottom', 'both'].includes(mapped) ? mapped : 'top';
    this.panX = 0;
    this.panY = 0;
    this.zoom = 1;
    this._dirty = true;
    this._scheduleDraw();
    this._emit('frame');
  }

  rotate90() {
    const start = this.rotDeg;
    const end = start + 90;
    this._anim = { prop: 'rot', from: start, to: end, t0: performance.now(), dur: 220 };
    this._scheduleDraw();
  }

  zoomStep(factor = 0.8) {
    // Viewer convention: < 1 zooms in, > 1 zooms out
    const mult = factor < 1 ? 1.26 : 1 / 1.26;
    const target = clamp(this.zoom * mult, 0.55, 5.5);
    this._anim = { prop: 'zoom', from: this.zoom, to: target, t0: performance.now(), dur: 180 };
    this._scheduleDraw();
  }

  resetView() {
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.rotDeg = 0;
    this._dirty = true;
    this._scheduleDraw();
    this._emit('frame');
  }

  highlight(partId) {
    this.highlightPartId = partId || null;
    this._dirty = true;
    this._scheduleDraw();
  }

  focus(partId) {
    this.selectedPartId = partId || null;
    this.highlightPartId = partId || null;
    if (partId && this.model && this.model.partMap[partId]) {
      const pm = this.model.partMap[partId];
      // Auto-switch side if focused part is exclusively on bottom/top
      if (pm.side === 'bottom' && this.viewName === 'top') this.viewName = 'bottom';
      else if (pm.side === 'top' && this.viewName === 'bottom') this.viewName = 'top';
    }
    this._dirty = true;
    this._scheduleDraw();
    this._emit('frame');
  }

  project(partId) {
    if (!this.model || !this.model.partMap[partId]) return { visible: false, x: 0, y: 0 };
    const pm = this.model.partMap[partId];
    for (const vp of this._viewports) {
      if (pm.side === 'both' || pm.side === vp.side) {
        const pt = this._mmToScreen(pm.cx, pm.cy, vp);
        return { visible: true, x: pt.x, y: pt.y };
      }
    }
    return { visible: false, x: 0, y: 0 };
  }

  async thumbnail(def, { w = 180, h = 117 } = {}) {
    return renderBoard2DThumb(def, w, h);
  }

  // ───────────────────────── Coordinate Transforms ─────────────────────────
  _computeBaseLayout() {
    const W = this.W || 600;
    const H = this.H || 400;
    if (!this.model) return [];

    if (this.asm.active) {
      // Reserve bottom strip (or right column on wide screens? Bottom tray strip works great on both!)
      const trayH = clamp(Math.round(H * 0.30), 118, 176);
      const boardH = Math.max(180, H - trayH - 16);
      const padX = 28;
      const padY = 24;
      const s = Math.min((W - padX * 2) / (this.model.w + 10), (boardH - padY * 2) / (this.model.h + 10)) * this.zoom;
      return [{
        side: 'top',
        cx: W / 2 + this.panX,
        cy: boardH / 2 + 8 + this.panY,
        scale: s,
        mirrorX: false,
        rotRad: 0,
        trayTop: boardH + 8,
        trayH,
      }];
    }

    const rotatedQuarter = Math.abs(Math.round(this.rotDeg / 90)) % 2 === 1;
    const effW = (rotatedQuarter ? this.model.h : this.model.w) + 12;
    const effH = (rotatedQuarter ? this.model.w : this.model.h) + 12;
    const rotRad = this.rotDeg * DEG;

    if (this.viewName === 'both') {
      const horiz = W >= H * 1.05;
      if (horiz) {
        const cellW = W * 0.48;
        const cellH = H - 36;
        const s = Math.min(cellW / effW, cellH / effH) * this.zoom;
        return [
          { side: 'top', label: 'TOP SIDE · COMPONENTS', cx: W * 0.26 + this.panX, cy: H * 0.52 + this.panY, scale: s, mirrorX: false, rotRad },
          { side: 'bottom', label: 'BOTTOM SIDE · TRACES & SOLDER', cx: W * 0.74 + this.panX, cy: H * 0.52 + this.panY, scale: s, mirrorX: true, rotRad },
        ];
      }
      const cellW = W - 28;
      const cellH = H * 0.44;
      const s = Math.min(cellW / effW, cellH / effH) * this.zoom;
      return [
        { side: 'top', label: 'TOP SIDE', cx: W * 0.5 + this.panX, cy: H * 0.27 + this.panY, scale: s, mirrorX: false, rotRad },
        { side: 'bottom', label: 'BOTTOM SIDE', cx: W * 0.5 + this.panX, cy: H * 0.75 + this.panY, scale: s, mirrorX: true, rotRad },
      ];
    }

    const padX = 48;
    const padY = 44;
    const s = Math.min((W - padX * 2) / effW, (H - padY * 2) / effH) * this.zoom;
    return [{
      side: this.viewName === 'bottom' ? 'bottom' : 'top',
      label: this.viewName === 'bottom' ? 'BOTTOM COPPER & TRACES' : 'TOP SILKSCREEN & COMPONENTS',
      cx: W / 2 + this.panX,
      cy: H / 2 + this.panY,
      scale: s,
      mirrorX: this.viewName === 'bottom',
      rotRad,
    }];
  }

  _mmToScreen(mmX, mmY, vp) {
    const m = this.model;
    const dx = (mmX - m.w / 2) * (vp.mirrorX ? -vp.scale : vp.scale);
    const dy = (m.h / 2 - mmY) * vp.scale;
    const cs = Math.cos(vp.rotRad || 0);
    const sn = Math.sin(vp.rotRad || 0);
    return {
      x: vp.cx + dx * cs - dy * sn,
      y: vp.cy + dx * sn + dy * cs,
    };
  }

  _screenToMm(sx, sy, vp) {
    const m = this.model;
    const rx = sx - vp.cx;
    const ry = sy - vp.cy;
    const cs = Math.cos(-(vp.rotRad || 0));
    const sn = Math.sin(-(vp.rotRad || 0));
    const dx = rx * cs - ry * sn;
    const dy = rx * sn + ry * cs;
    return {
      x: dx / (vp.mirrorX ? -vp.scale : vp.scale) + m.w / 2,
      y: m.h / 2 - dy / vp.scale,
    };
  }

  // ───────────────────────── Hit Testing & Interaction ─────────────────────────
  _hitTest(sx, sy) {
    if (!this.model || !this._viewports.length) return null;
    for (const vp of this._viewports) {
      const mm = this._screenToMm(sx, sy, vp);
      if (mm.x < -14 || mm.x > this.model.w + 14 || mm.y < -14 || mm.y > this.model.h + 14) continue;

      // 1) Pin hover hit
      const pinTol = Math.max(1.35, 11 / vp.scale);
      let bestPin = null;
      let bestPinDist = pinTol;
      for (const pin of this.model.pins) {
        const d = Math.hypot(mm.x - pin.x, mm.y - pin.y);
        if (d <= bestPinDist) {
          bestPinDist = d;
          bestPin = pin;
        }
      }

      // 2) Tagged component hit (smallest bounding area wins so small LEDs over modules are easy to tap)
      const partPad = Math.max(0.9, 7 / vp.scale);
      let bestPart = null;
      let bestArea = Infinity;
      for (const item of this.model.placed) {
        if (!item.partId) continue;
        if (item.side !== vp.side && !item.name.startsWith('header-')) continue;
        if (
          mm.x >= item.xMin - partPad &&
          mm.x <= item.xMax + partPad &&
          mm.y >= item.yMin - partPad &&
          mm.y <= item.yMax + partPad
        ) {
          if (item.area < bestArea) {
            bestArea = item.area;
            bestPart = item;
          }
        }
      }

      if (bestPin) {
        return { type: 'pin', pin: bestPin, id: bestPart ? bestPart.partId : null, x: sx, y: sy, vp, mm };
      }
      if (bestPart) {
        return { type: 'part', id: bestPart.partId, x: sx, y: sy, vp, mm };
      }
    }
    return null;
  }

  // ───────────────────────── 2D Kit Assembly Mode ─────────────────────────
  startAssembly(def, opts = {}) {
    if (!this.model || (def && def.id !== this.model.id)) {
      this.def = def;
      this.model = extractBoard2DModel(def);
    }
    const targetDef = def || this.def;
    const kit = KITS[targetDef.id] || {};
    const skip = new Set(kit.skip || []);
    const ride = kit.ride || {};
    const order = kit.order || [];

    const rawPieces = [];
    for (const item of this.model.placed) {
      if (!item.partId || item.side === 'bottom') continue;
      if (skip.has(item.partId) || ride[item.partId]) continue;
      rawPieces.push(item);
    }

    const rank = (it) => {
      const idx = order.indexOf(it.partId);
      return idx < 0 ? 1000 + it.area : idx;
    };
    rawPieces.sort((a, b) => rank(a) - rank(b));

    const totalById = {};
    for (const it of rawPieces) totalById[it.partId] = (totalById[it.partId] || 0) + 1;
    const seenById = {};

    this.asm.pieces = rawPieces.map((it, idx) => {
      seenById[it.partId] = (seenById[it.partId] || 0) + 1;
      const pInfo = (targetDef.parts && targetDef.parts[it.partId]) || {};
      const base = pInfo.name || it.partId;
      const label = totalById[it.partId] > 1 ? `${base} (${seenById[it.partId]}/${totalById[it.partId]})` : base;
      return {
        idx,
        id: it.partId,
        label,
        text: firstSentence(pInfo.text || ''),
        item: it,
        state: 'tray', // 'tray' | 'carried' | 'tacked' | 'soldered'
      };
    });

    this.asm.active = true;
    this.asm.phase = 'play';
    this.asm.challenge = !!opts.challenge;
    this.asm.carried = null;
    this.asm.hold = null;
    this.asm.t0 = performance.now();
    this.asm.seconds = 0;
    this.asm.hints = 0;
    this.asm.misses = 0;
    this.asm.sparks = [];
    this.asm.smoke = [];
    this.asm.powerOn = false;
    this.asm.hoverFootId = null;

    this.viewName = 'top';
    this.rotDeg = 0;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.hoverPin = null;
    this.hoverPartId = null;
    this.selectedPartId = null;
    this._dirty = true;
    this._scheduleDraw();
    this._emit('asm:start', { pieces: this.asm.pieces });
  }

  stopAssembly() {
    if (!this.asm.active) return;
    this.asm.active = false;
    this.asm.carried = null;
    this.asm.hold = null;
    this.asm.sparks = [];
    this.asm.smoke = [];
    this._dirty = true;
    this._scheduleDraw();
    this._emit('asm:stop');
  }

  restartAssembly() {
    if (!this.asm.active) return;
    this.startAssembly(this.def, { challenge: this.asm.challenge });
  }

  setAssemblyChallenge(on) {
    this.asm.challenge = !!on;
    this._dirty = true;
    this._scheduleDraw();
  }

  pickNextAssemblyHint() {
    if (!this.asm.active || this.asm.phase !== 'play') return null;
    const next = this.asm.pieces.find((p) => p.state === 'tray' || p.state === 'carried' || p.state === 'tacked');
    if (!next) return null;
    this.asm.hints++;
    if (next.state === 'tray') {
      if (this.asm.carried && this.asm.carried !== next) this.asm.carried.state = 'tray';
      next.state = 'carried';
      this.asm.carried = next;
    }
    this.asm.hoverFootId = next.idx;
    this._dirty = true;
    this._scheduleDraw();
    this._emit('asm:update', this._asmSnapshot());
    return next;
  }

  autoSolderNext() {
    if (!this.asm.active || this.asm.phase !== 'play') return;
    let piece = this.asm.pieces.find((p) => p.state === 'tacked');
    if (!piece) {
      piece = this.asm.carried || this.asm.pieces.find((p) => p.state === 'tray');
    }
    if (!piece) return;
    if (this.asm.carried === piece) this.asm.carried = null;
    this._completeSolderPiece(piece);
  }

  _asmSnapshot() {
    const pieces = this.asm.pieces;
    const soldered = pieces.filter((p) => p.state === 'soldered').length;
    const tacked = pieces.filter((p) => p.state === 'tacked').length;
    const next = pieces.find((p) => p.state === 'tray') || null;
    return {
      phase: this.asm.phase,
      challenge: this.asm.challenge,
      carried: this.asm.carried,
      next,
      placed: soldered + tacked,
      soldered,
      total: pieces.length,
      seconds: this.asm.seconds,
      hints: this.asm.hints,
      misses: this.asm.misses,
      pieces,
    };
  }

  _completeSolderPiece(piece) {
    piece.state = 'soldered';
    this.asm.hold = null;
    if (this.asm.carried === piece) this.asm.carried = null;

    // Emit warm orangish-red soldering sparks & smoke puffs at component center
    const vp = this._viewports[0];
    if (vp) {
      const pt = this._mmToScreen(piece.item.cx, piece.item.cy, vp);
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
        const spd = 25 + Math.random() * 55;
        this.asm.sparks.push({ x: pt.x, y: pt.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 15, life: 0.42, max: 0.42 });
      }
      for (let i = 0; i < 5; i++) {
        this.asm.smoke.push({ x: pt.x + (Math.random() - 0.5) * 14, y: pt.y - 4, vy: -22 - Math.random() * 14, r: 4 + Math.random() * 5, life: 0.9, max: 0.9 });
      }
    }

    const doneAll = this.asm.pieces.every((p) => p.state === 'soldered');
    if (doneAll) {
      this.asm.phase = 'done';
      this.asm.powerOn = true;
      this.asm.seconds = Math.max(1, (performance.now() - this.asm.t0) / 1000);
      this._emit('asm:done', { seconds: this.asm.seconds, hints: this.asm.hints, misses: this.asm.misses });
    }
    this._emit('asm:update', this._asmSnapshot());
    this._dirty = true;
    this._scheduleDraw();
  }

  _handleAssemblyPointerDown(sx, sy) {
    if (!this.asm.active || this.asm.phase !== 'play') return false;

    // 1) Check tray pieces first
    for (const slot of this.asm.trayRects) {
      if (sx >= slot.x && sx <= slot.x + slot.w && sy >= slot.y && sy <= slot.y + slot.h) {
        const piece = slot.piece;
        if (piece.state === 'tray' || piece.state === 'carried') {
          if (this.asm.carried && this.asm.carried !== piece) this.asm.carried.state = 'tray';
          piece.state = 'carried';
          this.asm.carried = piece;
          this._emit('asm:update', this._asmSnapshot());
          this._dirty = true;
          this._scheduleDraw();
          return true;
        }
      }
    }

    // 2) Check PCB footprints
    const vp = this._viewports[0];
    if (!vp) return false;
    const mm = this._screenToMm(sx, sy, vp);
    const tol = Math.max(2.0, 14 / vp.scale);

    // If holding a carried piece, check if tap is on its matching footprint (or any identical group)
    if (this.asm.carried) {
      const c = this.asm.carried;
      const matches = (p) =>
        mm.x >= p.item.xMin - tol &&
        mm.x <= p.item.xMax + tol &&
        mm.y >= p.item.yMin - tol &&
        mm.y <= p.item.yMax + tol;

      if (matches(c)) {
        c.state = 'tacked';
        this.asm.carried = null;
        // Start instant solder hold while finger/mouse is down!
        this.asm.hold = { piece: c, t: 0, dur: 0.45 };
        this._emit('asm:update', this._asmSnapshot());
        this._dirty = true;
        this._scheduleDraw();
        return true;
      }
      // Check if user tapped another unplaced tray footprint with same partId
      const swap = this.asm.pieces.find((p) => p !== c && p.state === 'tray' && p.id === c.id && matches(p));
      if (swap) {
        c.state = 'tray';
        swap.state = 'tacked';
        this.asm.carried = null;
        this.asm.hold = { piece: swap, t: 0, dur: 0.45 };
        this._emit('asm:update', this._asmSnapshot());
        this._dirty = true;
        this._scheduleDraw();
        return true;
      }

      // Missed footprint
      if (mm.x >= -4 && mm.x <= this.model.w + 4 && mm.y >= -4 && mm.y <= this.model.h + 4) {
        this.asm.misses++;
        this._emit('asm:toast', `Try the highlighted ${c.label} footprint on the PCB.`);
        this._emit('asm:update', this._asmSnapshot());
        return true;
      }
    }

    // 3) If tapping an already-tacked part, hold to solder it!
    for (const p of this.asm.pieces) {
      if (p.state !== 'tacked') continue;
      if (
        mm.x >= p.item.xMin - tol &&
        mm.x <= p.item.xMax + tol &&
        mm.y >= p.item.yMin - tol &&
        mm.y <= p.item.yMax + tol
      ) {
        this.asm.hold = { piece: p, t: 0, dur: 0.45 };
        this._dirty = true;
        this._scheduleDraw();
        return true;
      }
    }
    return false;
  }

  // ───────────────────────── Events ─────────────────────────
  _bindEvents() {
    this._onResize = () => {
      this._measureCanvas();
      this._dirty = true;
      this._scheduleDraw();
      this._emit('frame');
    };

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(this._onResize);
      this._ro.observe(this.el);
    } else {
      window.addEventListener('resize', this._onResize);
    }

    this._onPointerDown = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      this._ptrs.set(e.pointerId, { x, y, type: e.pointerType || 'mouse' });
      try { this.canvas.setPointerCapture(e.pointerId); } catch {}

      if (this.asm.active && this._ptrs.size === 1) {
        if (this._handleAssemblyPointerDown(x, y)) return;
      }

      if (this._ptrs.size === 1) {
        this._gesture = { kind: 'pan', x0: x, y0: y, panX0: this.panX, panY0: this.panY, moved: false };
      } else if (this._ptrs.size === 2) {
        const pts = Array.from(this._ptrs.values());
        this._gesture = {
          kind: 'pinch',
          d0: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          zoom0: this.zoom,
        };
      }
    };

    this._onPointerMove = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      if (this._ptrs.has(e.pointerId)) {
        this._ptrs.set(e.pointerId, { x, y, type: e.pointerType || 'mouse' });
      }

      if (this._gesture) {
        if (this._gesture.kind === 'pan' && this._ptrs.size === 1) {
          const dx = x - this._gesture.x0;
          const dy = y - this._gesture.y0;
          if (Math.hypot(dx, dy) > 5) {
            this._gesture.moved = true;
            this.dragging = true;
            this.panX = this._gesture.panX0 + dx;
            this.panY = this._gesture.panY0 + dy;
            this._dirty = true;
            this._scheduleDraw();
            this._emit('frame');
          }
          return;
        }
        if (this._gesture.kind === 'pinch' && this._ptrs.size === 2) {
          const pts = Array.from(this._ptrs.values());
          const d = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          this.zoom = clamp(this._gesture.zoom0 * (d / this._gesture.d0), 0.55, 5.5);
          this.dragging = true;
          this._dirty = true;
          this._scheduleDraw();
          this._emit('frame');
          return;
        }
      }

      if (this.asm.active) return;

      // Hover readout
      const hit = this._hitTest(x, y);
      const nextPart = hit && hit.type === 'part' ? hit.id : null;
      const nextPin = hit && hit.type === 'pin' ? hit.pin : null;
      if (nextPart !== this.hoverPartId || nextPin !== this.hoverPin) {
        this.hoverPartId = nextPart;
        this.hoverPin = nextPin;
        this.canvas.style.cursor = hit ? 'pointer' : 'grab';
        this._dirty = true;
        this._scheduleDraw();
      }
      this._emit('hover', hit);
    };

    this._onPointerUp = (e) => {
      const r = this.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      if (this.asm.active && this.asm.hold) {
        // Release early cancels soldering hold unless complete
        if (this.asm.hold.t < this.asm.hold.dur) {
          this.asm.hold = null;
          this._dirty = true;
          this._scheduleDraw();
        }
      }

      const wasTap = this._gesture && this._gesture.kind === 'pan' && !this._gesture.moved;
      this._ptrs.delete(e.pointerId);
      if (this._ptrs.size === 0) {
        this._gesture = null;
        this.dragging = false;
      }
      try { this.canvas.releasePointerCapture(e.pointerId); } catch {}

      if (wasTap && !this.asm.active) {
        const hit = this._hitTest(x, y);
        if (hit && hit.type === 'pin' && e.pointerType !== 'mouse') {
          // On touch screens, show pin tooltip on tap
          this._emit('hover', hit);
          if (hit.id) this._emit('select', { id: hit.id });
        } else if (hit && hit.id) {
          this._emit('select', { id: hit.id });
        } else {
          this._emit('hover', null);
          this._emit('select', null);
        }
      }
    };

    this._onWheel = (e) => {
      if (this.asm.active) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.zoom = clamp(this.zoom * factor, 0.55, 5.5);
      this._dirty = true;
      this._scheduleDraw();
      this._emit('frame');
    };

    this._onLeave = () => {
      this.hoverPartId = null;
      this.hoverPin = null;
      this._emit('hover', null);
      this._dirty = true;
      this._scheduleDraw();
    };

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('pointerleave', this._onLeave);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  _measureCanvas() {
    const r = this.el.getBoundingClientRect();
    this.W = Math.max(240, Math.round(r.width));
    this.H = Math.max(220, Math.round(r.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
  }

  _scheduleDraw() {
    if (this._raf) return;
    this._raf = requestAnimationFrame((now) => {
      this._raf = 0;
      this._tick(now);
    });
  }

  _tick(now) {
    let keepLoop = false;

    if (this._anim) {
      const k = clamp((now - this._anim.t0) / this._anim.dur, 0, 1);
      const ease = 1 - Math.pow(1 - k, 3);
      const val = this._anim.from + (this._anim.to - this._anim.from) * ease;
      if (this._anim.prop === 'rot') this.rotDeg = val;
      else if (this._anim.prop === 'zoom') this.zoom = val;
      this._dirty = true;
      if (k >= 1) {
        if (this._anim.prop === 'rot') this.rotDeg = ((this.rotDeg % 360) + 360) % 360;
        this._anim = null;
      } else {
        keepLoop = true;
      }
      this._emit('frame');
    }

    // 2D Kit Assembly animations (timer, soldering hold ring, sparks, smoke)
    if (this.asm.active) {
      const dt = 0.016;
      if (this.asm.phase === 'play') {
        this.asm.seconds = (now - this.asm.t0) / 1000;
        keepLoop = true;
      }
      if (this.asm.hold) {
        this.asm.hold.t += dt;
        this._dirty = true;
        keepLoop = true;
        if (this.asm.hold.t >= this.asm.hold.dur) {
          this._completeSolderPiece(this.asm.hold.piece);
        }
      }
      if (this.asm.sparks.length || this.asm.smoke.length) {
        for (const s of this.asm.sparks) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vy += 120 * dt;
          s.life -= dt;
        }
        this.asm.sparks = this.asm.sparks.filter((s) => s.life > 0);
        for (const sm of this.asm.smoke) {
          sm.y += sm.vy * dt;
          sm.r += 10 * dt;
          sm.life -= dt;
        }
        this.asm.smoke = this.asm.smoke.filter((sm) => sm.life > 0);
        this._dirty = true;
        keepLoop = true;
      }
    }

    if (this._dirty) {
      this._dirty = false;
      this._draw(now);
    }
    if (keepLoop) this._scheduleDraw();
  }

  _draw(now) {
    const ctx = this.ctx;
    if (!ctx || !this.model) return;
    const W = this.W, H = this.H;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle warm orangish-reddish engineering drafting grid
    ctx.strokeStyle = 'rgba(200, 62, 28, 0.065)';
    ctx.lineWidth = 1;
    const step = 28;
    ctx.beginPath();
    for (let x = (W / 2) % step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = (H / 2) % step; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    const vps = this._computeBaseLayout();
    this._viewports = vps;

    const asm = this.asm;
    const kit = KITS[this.def?.id] || {};
    const asmSkipSet = new Set(kit.skip || []);
    const asmHiddenSet = new Set();
    if (asm.active) {
      for (const p of asm.pieces) asmHiddenSet.add(p.item);
    }

    for (const vp of vps) {
      if (vp.label && !asm.active) {
        ctx.fillStyle = 'rgba(138, 91, 79, 0.86)';
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(vp.label, vp.cx, 20);
      }

      ctx.save();
      ctx.translate(vp.cx, vp.cy);
      if (vp.rotRad) ctx.rotate(vp.rotRad);
      ctx.scale(vp.mirrorX ? -vp.scale : vp.scale, -vp.scale);
      ctx.translate(-this.model.w / 2, -this.model.h / 2);

      drawPcbLayers(ctx, this.model, vp.side);

      // Draw SMD passives lightly
      for (const smd of this.model.smdPassives || []) {
        if (smd.side !== vp.side) continue;
        ctx.fillStyle = '#2c2f34';
        ctx.fillRect(smd.xMin, smd.yMin, smd.xMax - smd.xMin, smd.yMax - smd.yMin);
      }

      if (!asm.active) {
        for (const item of this.model.placed) {
          if (item.side !== vp.side) continue;
          const isSel = !!(item.partId && (item.partId === this.selectedPartId || item.partId === this.highlightPartId));
          const isHot = !!(item.partId && item.partId === this.hoverPartId);
          drawComponent2D(ctx, item, this.model, { selected: isSel, hot: isHot, bottomMirror: vp.mirrorX });
        }
      } else {
        // Draw permanent/skipped parts on PCB
        for (const item of this.model.placed) {
          if (item.side !== 'top') continue;
          if (!asmHiddenSet.has(item)) {
            drawComponent2D(ctx, item, this.model, {});
          }
        }
        // Draw unplaced footprints as orangish-red dashed targets & soldered parts normally
        const nextPiece = asm.carried || asm.pieces.find((p) => p.state === 'tray');
        for (const p of asm.pieces) {
          if (p.state === 'soldered' || p.state === 'tacked') {
            drawComponent2D(ctx, p.item, this.model, {
              ghost: p.state === 'tacked',
              hot: p.state === 'tacked',
              powered: asm.powerOn && p.id === kit.power,
            });
            if (p.state === 'tacked') {
              ctx.save();
              ctx.strokeStyle = '#e84422';
              ctx.lineWidth = 0.4;
              ctx.setLineDash([0.8, 0.6]);
              drawRoundedRectPath(ctx, p.item.xMin - 0.5, p.item.yMin - 0.5, p.item.w + 1, p.item.h + 1, 0.4);
              ctx.stroke();
              ctx.restore();
            }
          } else {
            const isTarget = nextPiece && nextPiece.idx === p.idx && !asm.challenge;
            ctx.save();
            drawRoundedRectPath(ctx, p.item.xMin - 0.3, p.item.yMin - 0.3, p.item.w + 0.6, p.item.h + 0.6, 0.35);
            ctx.fillStyle = isTarget ? 'rgba(232, 68, 34, 0.22)' : 'rgba(255, 255, 255, 0.08)';
            ctx.fill();
            ctx.setLineDash([0.9, 0.6]);
            ctx.strokeStyle = isTarget ? '#e84422' : 'rgba(255, 255, 255, 0.36)';
            ctx.lineWidth = isTarget ? 0.55 : 0.25;
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Highlight hovered pin
      if (this.hoverPin && !asm.active) {
        const col = PIN_KIND_COLORS[this.hoverPin.kind] || '#e84422';
        ctx.beginPath();
        ctx.arc(this.hoverPin.x, this.hoverPin.y, 1.35, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.32;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.35;
        ctx.stroke();
      }

      ctx.restore();
    }

    // Draw scale bar in mm (bottom-left)
    if (vps[0] && !asm.active) {
      const mmBar = 10;
      const pxLen = mmBar * vps[0].scale;
      if (pxLen > 24 && pxLen < 160) {
        const bx = 16;
        const by = H - 16;
        ctx.strokeStyle = 'rgba(138, 91, 79, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, by - 4); ctx.lineTo(bx, by); ctx.lineTo(bx + pxLen, by); ctx.lineTo(bx + pxLen, by - 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(138, 91, 79, 0.85)';
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`10 mm  (${this.model.w.toFixed(1)} × ${this.model.h.toFixed(1)} mm)`, bx + pxLen + 8, by - 1);
      }
    }

    // Draw 2D Assembly Tray + Soldering Ring + Sparks
    if (asm.active && vps[0]) {
      this._drawAssemblyTray(ctx, W, H, vps[0]);
      if (asm.hold) {
        const pt = this._mmToScreen(asm.hold.piece.item.cx, asm.hold.piece.item.cy, vps[0]);
        const frac = clamp(asm.hold.t / asm.hold.dur, 0, 1);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 24, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(36, 16, 11, 0.68)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 20, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.strokeStyle = '#ff6d3b';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      for (const s of asm.sparks) {
        ctx.globalAlpha = clamp(s.life / s.max, 0, 1);
        ctx.fillStyle = '#ff7b3a';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const sm of asm.smoke) {
        ctx.globalAlpha = clamp((sm.life / sm.max) * 0.45, 0, 0.45);
        ctx.fillStyle = '#e5ded9';
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  _drawAssemblyTray(ctx, W, H, vp) {
    const ty = vp.trayTop;
    const th = vp.trayH;
    // Tray backdrop
    ctx.fillStyle = 'rgba(255, 250, 247, 0.96)';
    ctx.fillRect(0, ty, W, th);
    ctx.strokeStyle = 'rgba(180, 56, 24, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.lineTo(W, ty);
    ctx.stroke();

    ctx.fillStyle = '#8a5b4f';
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const remaining = this.asm.pieces.filter((p) => p.state === 'tray' || p.state === 'carried');
    ctx.fillText(`KIT PARTS TRAY (${remaining.length} REMAINING) — TAP A PART, THEN TAP ITS FOOTPRINT ON PCB`, 14, ty + 17);

    this.asm.trayRects = [];
    const slotW = 104;
    const slotH = Math.max(66, th - 36);
    const gap = 8;
    let x = 14;
    const y = ty + 26;

    for (const p of remaining) {
      if (x + slotW > W - 8) break;
      const isCarried = this.asm.carried === p;
      drawRoundedRectPath(ctx, x, y, slotW, slotH, 10);
      ctx.fillStyle = isCarried ? 'rgba(232, 68, 34, 0.14)' : '#faefe9';
      ctx.fill();
      ctx.strokeStyle = isCarried ? '#e84422' : 'rgba(154, 46, 20, 0.18)';
      ctx.lineWidth = isCarried ? 2 : 1;
      ctx.stroke();

      // Miniature 2D drawing of the piece inside the slot
      const s = Math.min((slotW - 22) / Math.max(2, p.item.w), (slotH - 30) / Math.max(2, p.item.h), 4.5);
      ctx.save();
      ctx.translate(x + slotW / 2, y + (slotH - 18) / 2);
      ctx.scale(s, -s);
      ctx.translate(-p.item.cx, -p.item.cy);
      drawComponent2D(ctx, p.item, this.model, { hot: isCarried });
      ctx.restore();

      // Label
      ctx.fillStyle = isCarried ? '#c63114' : '#24100b';
      ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      const shortName = p.label.length > 14 ? p.label.slice(0, 13) + '…' : p.label;
      ctx.fillText(shortName, x + slotW / 2, y + slotH - 7);

      this.asm.trayRects.push({ x, y, w: slotW, h: slotH, piece: p });
      x += slotW + gap;
    }
  }

  dispose() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    window.removeEventListener('resize', this._onResize);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('pointerleave', this._onLeave);
    this.canvas.removeEventListener('wheel', this._onWheel);
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.canvas.remove();
    this.handlers = {};
  }
}
