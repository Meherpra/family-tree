import { FamilyTreeState, TreeLayout } from '../types';
import { buildEdgePath } from './layoutEngine';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxW && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

/** Exports the current layout as a crisp 2x cosmic starry golden PNG poster */
export async function exportTreeAsPng(state: FamilyTreeState, layout: TreeLayout) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const scale = Math.min(2, 4200 / Math.max(layout.width, layout.height, 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(layout.width * scale);
  canvas.height = Math.ceil(layout.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // 1. Deep cosmic night sky gradient matched to selected theme
  const theme = state.meta.theme ?? 'emerald-aurora';
  const themeBg: Record<string, [string, string, string, string]> = {
    'nebula-gold': ['#132448', '#0a1226', '#050811', 'rgba(255, 206, 102, 0.25)'],
    'emerald-aurora': ['#0c3238', '#061a1e', '#020809', 'rgba(130, 232, 198, 0.22)'],
    'royal-crimson': ['#38142e', '#1a0918', '#060208', 'rgba(248, 184, 98, 0.24)'],
    obsidian: ['#0f172a', '#060911', '#020306', 'rgba(232, 188, 100, 0.14)'],
  };
  const [c0, c1, c2, auraColor] = themeBg[theme] ?? themeBg['nebula-gold'];

  const bg = ctx.createRadialGradient(
    layout.width * 0.5,
    layout.height * 0.16,
    60,
    layout.width * 0.5,
    layout.height * 0.45,
    Math.max(layout.width, layout.height) * 0.85
  );
  bg.addColorStop(0, c0);
  bg.addColorStop(0.36, c1);
  bg.addColorStop(0.8, c2);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Warm golden nebula dust behind banner
  const aura = ctx.createRadialGradient(
    layout.bannerX + layout.bannerW / 2,
    layout.bannerY + layout.bannerH * 0.65,
    10,
    layout.bannerX + layout.bannerW / 2,
    layout.bannerY + layout.bannerH * 0.65,
    360
  );
  aura.addColorStop(0, auraColor);
  aura.addColorStop(0.45, 'rgba(240, 168, 48, 0.08)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, layout.width, layout.height);

  // Deterministic twinkling stars
  const starCount = Math.min(480, Math.floor((layout.width * layout.height) / 3600));
  for (let i = 0; i < starCount; i++) {
    const sx = ((i * 7919) % 9973) / 9973 * layout.width;
    const sy = ((i * 6271) % 9967) / 9967 * layout.height;
    const sr = (i % 7 === 0 ? 1.7 : i % 3 === 0 ? 1.15 : 0.7);
    const alpha = 0.25 + ((i * 31) % 70) / 100;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fillStyle = i % 11 === 0 ? `rgba(255, 232, 168, ${alpha})` : `rgba(220, 232, 255, ${alpha})`;
    ctx.fill();
  }

  // 2. Glowing golden Bezier branches
  for (const edge of layout.edges) {
    const d = buildEdgePath(edge, layout.dividerY);
    const path = new Path2D(d);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = edge.kind === 'root-lower' ? 'rgba(240, 168, 48, 0.34)' : 'rgba(245, 190, 75, 0.42)';
    ctx.lineWidth = edge.kind === 'branch' ? 5 : 7;
    ctx.shadowColor = '#f5b841';
    ctx.shadowBlur = edge.kind === 'branch' ? 10 : 16;
    ctx.stroke(path);
    ctx.restore();

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = edge.kind === 'root-lower' ? 'rgba(255, 230, 150, 0.85)' : '#ffe59c';
    ctx.lineWidth = edge.kind === 'branch' ? 1.8 : 2.3;
    ctx.stroke(path);
    ctx.restore();

    // Terminal glowing golden arrowhead
    const aw = edge.kind === 'branch' ? 4.2 : 5.2;
    const ah = edge.kind === 'branch' ? 6.8 : 8.5;
    ctx.beginPath();
    ctx.moveTo(edge.toX, edge.toY - 0.5);
    ctx.lineTo(edge.toX - aw, edge.toY - 0.5 - ah);
    ctx.lineTo(edge.toX + aw, edge.toY - 0.5 - ah);
    ctx.closePath();
    ctx.fillStyle = '#ffebb0';
    ctx.fill();
  }

  // 3. Banner (antique gold ribbon + dark plaque)
  const bx = layout.bannerX;
  const by = layout.bannerY;
  const bw = layout.bannerW;

  // Ribbon pill
  const ribbonGrad = ctx.createLinearGradient(bx, by, bx + bw, by + 76);
  ribbonGrad.addColorStop(0, '#c29234');
  ribbonGrad.addColorStop(0.25, '#f2d483');
  ribbonGrad.addColorStop(0.5, '#fae4a4');
  ribbonGrad.addColorStop(0.75, '#e0b350');
  ribbonGrad.addColorStop(1, '#a97b24');

  ctx.save();
  ctx.shadowColor = 'rgba(245, 190, 75, 0.55)';
  ctx.shadowBlur = 24;
  drawRoundRect(ctx, bx + 12, by + 12, bw - 24, 66, 30);
  ctx.fillStyle = ribbonGrad;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#6c4d14';
  ctx.lineWidth = 2;
  drawRoundRect(ctx, bx + 12, by + 12, bw - 24, 66, 30);
  ctx.stroke();

  ctx.fillStyle = '#1f1505';
  ctx.font = '700 22px "Noto Serif Telugu", "Cinzel", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.meta.title, bx + bw / 2, by + 46, bw - 60);

  // Subtitle plaque
  const pw = 230;
  const px = bx + (bw - pw) / 2;
  const py = by + 76;
  const plaqueGrad = ctx.createLinearGradient(px, py, px, py + 52);
  plaqueGrad.addColorStop(0, '#2a2114');
  plaqueGrad.addColorStop(1, '#12100c');
  drawRoundRect(ctx, px, py, pw, 50, 12);
  ctx.fillStyle = plaqueGrad;
  ctx.fill();
  ctx.strokeStyle = '#e2b755';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f8e3a3';
  ctx.font = '700 22px "Noto Serif Telugu", serif';
  ctx.fillText(state.meta.subtitle, bx + bw / 2, py + 26, pw - 24);

  // 4. Nodes
  for (const n of layout.nodes) {
    const isDeceased = n.person.status === 'child_death';
    ctx.save();
    if (!isDeceased) {
      ctx.shadowColor = 'rgba(225, 174, 72, 0.28)';
      ctx.shadowBlur = 12;
    }
    drawRoundRect(ctx, n.x, n.y, n.width, n.height, 9);
    const cardGrad = ctx.createLinearGradient(n.x, n.y, n.x, n.y + n.height);
    cardGrad.addColorStop(0, isDeceased ? 'rgba(20, 22, 30, 0.65)' : 'rgba(24, 27, 36, 0.94)');
    cardGrad.addColorStop(1, isDeceased ? 'rgba(12, 14, 20, 0.65)' : 'rgba(11, 13, 20, 0.94)');
    ctx.fillStyle = cardGrad;
    ctx.fill();
    ctx.restore();

    drawRoundRect(ctx, n.x, n.y, n.width, n.height, 9);
    ctx.strokeStyle = isDeceased ? 'rgba(160, 150, 130, 0.45)' : n.depth === 1 ? '#e2ba60' : '#c69e49';
    ctx.lineWidth = n.depth === 1 ? 1.8 : 1.3;
    ctx.stroke();

    const label = n.person.spouse
      ? `${n.person.code}. ${n.person.name} / ${n.person.spouse}`
      : `${n.person.code}. ${n.person.name}`;

    ctx.fillStyle = isDeceased ? '#a7a093' : '#f7f1e1';
    ctx.font =
      n.depth === 1
        ? '600 13.5px "Noto Sans Telugu", "Inter", sans-serif'
        : '500 12px "Noto Sans Telugu", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, label, n.width - 18);
    if (lines.length === 1) {
      ctx.fillText(lines[0], n.x + n.width / 2, n.y + n.height / 2 + 1);
    } else {
      ctx.fillText(lines[0], n.x + n.width / 2, n.y + n.height / 2 - 8);
      ctx.fillText(lines[1], n.x + n.width / 2, n.y + n.height / 2 + 10);
    }
  }

  // Watermark footer
  ctx.fillStyle = 'rgba(226, 190, 110, 0.45)';
  ctx.font = '500 11px "Inter", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(
    `${state.meta.title} • ${layout.nodes.length} shown`,
    layout.width - 28,
    layout.height - 20
  );

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'marni-vamsa-vruksham.png';
  a.click();
}
