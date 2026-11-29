import type { PageTextBox, PaperStyle, Stroke } from '../types';

export const LOGICAL_W = 1400;
export const LOGICAL_H = 1000;

export function drawPaperPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  paper: PaperStyle
) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  if (paper === 'blank') return;

  if (paper === 'ruled') {
    ctx.strokeStyle = '#dbe5ec';
    ctx.lineWidth = 1;
    const step = 36;
    for (let y = 72; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f2c6c2';
    ctx.beginPath();
    ctx.moveTo(96, 0);
    ctx.lineTo(96, h);
    ctx.stroke();
  } else if (paper === 'grid') {
    ctx.strokeStyle = '#e3ebf0';
    ctx.lineWidth = 1;
    const step = 32;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (paper === 'dot') {
    ctx.fillStyle = '#c2d0da';
    const step = 32;
    for (let y = step; y < h; y += step) {
      for (let x = step; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (paper === 'axes') {
    const step = 32;
    // Minor grid aligned to center origin
    const ox = Math.round(w / 2 / step) * step;
    const oy = Math.round(h / 2 / step) * step;
    ctx.strokeStyle = '#e5edf2';
    ctx.lineWidth = 1;
    for (let x = ox % step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = oy % step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Major 5-unit gridlines
    ctx.strokeStyle = '#cad8e2';
    ctx.lineWidth = 1.2;
    for (let x = ox % (step * 5); x < w; x += step * 5) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = oy % (step * 5); y < h; y += step * 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Main X and Y axes
    ctx.strokeStyle = '#334e68';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, oy);
    ctx.lineTo(w - 24, oy);
    ctx.moveTo(ox, h - 24);
    ctx.lineTo(ox, 24);
    ctx.stroke();

    // Axis arrowheads
    ctx.fillStyle = '#334e68';
    ctx.beginPath();
    ctx.moveTo(w - 16, oy);
    ctx.lineTo(w - 28, oy - 6);
    ctx.lineTo(w - 28, oy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, oy);
    ctx.lineTo(32, oy - 6);
    ctx.lineTo(32, oy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox, 16);
    ctx.lineTo(ox - 6, 28);
    ctx.lineTo(ox + 6, 28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox, h - 16);
    ctx.lineTo(ox - 6, h - 28);
    ctx.lineTo(ox + 6, h - 28);
    ctx.closePath();
    ctx.fill();

    // Tick marks & numeric unit labels
    ctx.font = '600 13px sans-serif';
    ctx.fillStyle = '#486581';
    ctx.textBaseline = 'top';
    for (let i = -20; i <= 20; i++) {
      if (i === 0) continue;
      const x = ox + i * step;
      if (x > 40 && x < w - 40) {
        ctx.beginPath();
        ctx.moveTo(x, oy - 4);
        ctx.lineTo(x, oy + 4);
        ctx.stroke();
        if (i % 5 === 0) {
          ctx.fillText(String(i), x - 6, oy + 7);
        }
      }
      const y = oy - i * step;
      if (y > 40 && y < h - 40) {
        ctx.beginPath();
        ctx.moveTo(ox - 4, y);
        ctx.lineTo(ox + 4, y);
        ctx.stroke();
        if (i % 5 === 0) {
          ctx.fillText(String(i), ox + 8, y - 6);
        }
      }
    }
    ctx.font = '700 16px sans-serif';
    ctx.fillStyle = '#1d2b3a';
    ctx.fillText('x', w - 34, oy + 12);
    ctx.fillText('y', ox + 12, 20);
    ctx.fillText('0', ox + 7, oy + 6);
  } else if (paper === 'isometric') {
    // 30-degree isometric dot & faint triangle grid for 3D geometry
    const dx = 32;
    const dy = Math.round(dx * Math.tan(Math.PI / 6)); // ~18.5
    ctx.strokeStyle = '#e7eef3';
    ctx.lineWidth = 1;
    // Vertical lines
    for (let x = 0; x < w; x += dx) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    // Diagonal +30 and -30 deg lines
    for (let startY = -h; startY < h * 2; startY += dy * 2) {
      ctx.beginPath();
      ctx.moveTo(0, startY);
      ctx.lineTo(w, startY + (w * dy) / dx);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, startY);
      ctx.lineTo(w, startY - (w * dy) / dx);
      ctx.stroke();
    }
    ctx.fillStyle = '#b9c9d4';
    for (let row = 0; row * dy < h; row++) {
      const offsetX = row % 2 === 0 ? 0 : dx;
      for (let x = offsetX; x < w; x += dx * 2) {
        ctx.beginPath();
        ctx.arc(x, row * dy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function renderStroke(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = stroke.geometric ? 'miter' : 'round';

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = stroke.color;
  } else if (stroke.tool === 'eraser') {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
  } else {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = stroke.color;
  }

  if (pts.length === 1) {
    const p = pts[0];
    const radius = Math.max(0.8, (stroke.width * (0.5 + p.p * 0.8)) / 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stroke.geometric) {
    ctx.lineWidth = Math.max(1.2, stroke.width);
    if (stroke.dashed) {
      ctx.setLineDash([12, 8]);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = (prev.x + curr.x) / 2;
    const midY = (prev.y + curr.y) / 2;
    const pressureScale = stroke.tool === 'pen' ? 0.45 + ((prev.p + curr.p) / 2) * 0.95 : 1;
    ctx.lineWidth = Math.max(1, stroke.width * pressureScale);

    ctx.beginPath();
    if (i === 1) {
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(midX, midY);
    } else {
      const prev2 = pts[i - 2];
      const prevMidX = (prev2.x + prev.x) / 2;
      const prevMidY = (prev2.y + prev.y) / 2;
      ctx.moveTo(prevMidX, prevMidY);
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export function renderTextBoxes(
  ctx: CanvasRenderingContext2D,
  textBoxes: PageTextBox[]
) {
  for (const box of textBoxes) {
    if (!box.text) continue;
    ctx.save();
    ctx.fillStyle = box.color || '#1d2b3a';
    const fontSize = box.fontSize || 26;
    ctx.font = `500 ${fontSize}px sans-serif`;
    ctx.textBaseline = 'top';
    const lineHeight = Math.round(fontSize * 1.32);
    const lines = box.text.replace(/\r\n/g, '\n').split('\n');
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], box.x, box.y + i * lineHeight);
    }
    ctx.restore();
  }
}

export function renderNotebookPageToCanvas(
  strokes: Stroke[],
  paper: PaperStyle,
  header?: { subjectName: string; pageTitle: string; updatedAt?: number },
  textBoxes?: PageTextBox[]
): HTMLCanvasElement {
  const headerH = header ? 72 : 0;
  const out = document.createElement('canvas');
  out.width = LOGICAL_W;
  out.height = LOGICAL_H + headerH;
  const ctx = out.getContext('2d')!;

  if (header) {
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(0, 0, LOGICAL_W, headerH);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 24px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${header.subjectName} — ${header.pageTitle}`, 32, headerH / 2);

    if (header.updatedAt) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '400 18px sans-serif';
      const dateStr = new Date(header.updatedAt).toLocaleDateString();
      const mw = ctx.measureText(dateStr).width;
      ctx.fillText(dateStr, LOGICAL_W - mw - 32, headerH / 2);
    }
  }

  // Draw paper pattern
  ctx.save();
  ctx.translate(0, headerH);
  drawPaperPattern(ctx, LOGICAL_W, LOGICAL_H, paper);

  // Offscreen ink layer so eraser strokes don't wipe paper lines
  const ink = document.createElement('canvas');
  ink.width = LOGICAL_W;
  ink.height = LOGICAL_H;
  const inkCtx = ink.getContext('2d')!;

  for (const s of strokes) {
    if (s.tool === 'eraser') {
      inkCtx.save();
      inkCtx.globalCompositeOperation = 'destination-out';
      renderStroke(inkCtx, { ...s, color: '#000000' });
      inkCtx.restore();
    } else {
      renderStroke(inkCtx, s);
    }
  }
  ctx.drawImage(ink, 0, 0);

  if (textBoxes && textBoxes.length > 0) {
    renderTextBoxes(ctx, textBoxes);
  }
  ctx.restore();

  return out;
}
