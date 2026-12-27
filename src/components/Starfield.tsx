import React, { useEffect, useRef } from 'react';
import { CosmicTheme } from '../types';

interface StarfieldProps {
  theme: CosmicTheme;
}

interface Palette {
  skyTop: string;
  skyMid: string;
  skyEdge: string;
  nebulaA: [number, number, number]; // left/upper cool glow
  nebulaB: [number, number, number]; // right/lower deep glow
  dustCore: [number, number, number]; // central galactic warm dust
  dustAccent: [number, number, number]; // secondary ribbon accent
  starTint: [number, number, number];
}

const PALETTES: Record<CosmicTheme, Palette> = {
  'nebula-gold': {
    skyTop: '#0d1936',
    skyMid: '#060c1d',
    skyEdge: '#02040a',
    nebulaA: [42, 86, 178],
    nebulaB: [88, 52, 138],
    dustCore: [255, 198, 92],
    dustAccent: [110, 168, 255],
    starTint: [255, 228, 158],
  },
  'emerald-aurora': {
    skyTop: '#082228',
    skyMid: '#041216',
    skyEdge: '#020708',
    nebulaA: [24, 138, 126],
    nebulaB: [36, 98, 148],
    dustCore: [214, 212, 124],
    dustAccent: [74, 222, 178],
    starTint: [212, 255, 232],
  },
  'royal-crimson': {
    skyTop: '#240f24',
    skyMid: '#120714',
    skyEdge: '#060208',
    nebulaA: [148, 38, 82],
    nebulaB: [76, 36, 118],
    dustCore: [248, 184, 92],
    dustAccent: [224, 108, 128],
    starTint: [255, 218, 164],
  },
  obsidian: {
    skyTop: '#0a0f1d',
    skyMid: '#05070e',
    skyEdge: '#020306',
    nebulaA: [28, 42, 74],
    nebulaB: [22, 32, 54],
    dustCore: [230, 184, 92],
    dustAccent: [84, 110, 158],
    starTint: [255, 226, 168],
  },
};

function rgba(rgb: [number, number, number], a: number) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
}

/** Deterministic pseudo-random helper so stars never jump on resize */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Painted static cosmic nebula + Milky Way dust + star clusters.
 * Renders ONCE per resize/theme change => 0% ongoing GPU/CPU cost while panning,
 * zooming, or editing on phones!
 */
export const Starfield: React.FC<StarfieldProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal = PALETTES[theme] ?? PALETTES['emerald-aurora'];

    const renderBackdrop = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const isMobile = width <= 768;
      // Lower DPR cap on mobile keeps fill-rate crisp and super battery-friendly
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Deep royal cosmic gradient base
      const maxDim = Math.max(width, height);
      const baseGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.22,
        maxDim * 0.04,
        width * 0.5,
        height * 0.48,
        maxDim * 0.92
      );
      baseGrad.addColorStop(0, pal.skyTop);
      baseGrad.addColorStop(0.55, pal.skyMid);
      baseGrad.addColorStop(1, pal.skyEdge);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Layered nebula clouds (skips heavy clouds on pure obsidian)
      if (theme !== 'obsidian') {
        const clouds = [
          { cx: width * 0.16, cy: height * 0.72, r: maxDim * 0.52, rgb: pal.nebulaA, a: 0.26 },
          { cx: width * 0.84, cy: height * 0.28, r: maxDim * 0.48, rgb: pal.nebulaB, a: 0.24 },
          { cx: width * 0.72, cy: height * 0.82, r: maxDim * 0.42, rgb: pal.nebulaA, a: 0.16 },
          { cx: width * 0.28, cy: height * 0.2, r: maxDim * 0.36, rgb: pal.dustAccent, a: 0.11 },
          // Warm golden aura glowing softly behind the top family banner
          { cx: width * 0.5, cy: height * 0.15, r: maxDim * 0.34, rgb: pal.dustCore, a: 0.19 },
        ];
        for (const c of clouds) {
          const g = ctx.createRadialGradient(c.cx, c.cy, 0, c.cx, c.cy, c.r);
          g.addColorStop(0, rgba(c.rgb, c.a));
          g.addColorStop(0.42, rgba(c.rgb, c.a * 0.45));
          g.addColorStop(1, rgba(c.rgb, 0));
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }

        // 3. Sweeping diagonal Milky Way stardust ribbon
        ctx.save();
        ctx.translate(width * 0.5, height * 0.46);
        ctx.rotate(-0.34);
        const bandLen = maxDim * 1.4;
        const bandH = maxDim * 0.22;
        const bandGrad = ctx.createLinearGradient(0, -bandH, 0, bandH);
        bandGrad.addColorStop(0, rgba(pal.dustAccent, 0));
        bandGrad.addColorStop(0.32, rgba(pal.dustAccent, 0.06));
        bandGrad.addColorStop(0.5, rgba(pal.dustCore, 0.095));
        bandGrad.addColorStop(0.68, rgba(pal.nebulaB, 0.065));
        bandGrad.addColorStop(1, rgba(pal.nebulaB, 0));
        ctx.fillStyle = bandGrad;
        ctx.fillRect(-bandLen / 2, -bandH, bandLen, bandH * 2);

        // Soft glowing nebula wisps inside the Milky Way band
        const wispCount = isMobile ? 16 : 26;
        for (let i = 0; i < wispCount; i++) {
          const wx = (hash(i + 1) - 0.5) * bandLen * 0.78;
          const wy = (hash(i + 51) - 0.5) * bandH * 0.9;
          const wr = 45 + hash(i + 101) * (maxDim * 0.12);
          const wg = ctx.createRadialGradient(wx, wy, 0, wx, wy, wr);
          const tint = i % 3 === 0 ? pal.dustCore : pal.dustAccent;
          wg.addColorStop(0, rgba(tint, 0.06 + hash(i + 151) * 0.05));
          wg.addColorStop(1, rgba(tint, 0));
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(wx, wy, wr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        // Minimal warm center aura for pure obsidian
        const g = ctx.createRadialGradient(width * 0.5, height * 0.14, 0, width * 0.5, height * 0.14, maxDim * 0.3);
        g.addColorStop(0, rgba(pal.dustCore, 0.1));
        g.addColorStop(1, rgba(pal.dustCore, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      // 4. Crisp multi-depth stars + delicate Milky Way dust specks
      const starCount = isMobile
        ? Math.min(180, Math.max(100, Math.floor((width * height) / 3000)))
        : Math.min(400, Math.max(190, Math.floor((width * height) / 4200)));

      for (let i = 0; i < starCount; i++) {
        const x = hash(i * 3.1 + 7) * width;
        const y = hash(i * 5.7 + 13) * height;
        const roll = hash(i * 7.3 + 29);
        const r = roll > 0.965 ? 2.0 : roll > 0.86 ? 1.35 : roll > 0.55 ? 0.9 : 0.55;
        const alpha = 0.22 + hash(i * 2.3 + 41) * 0.72;
        const isWarm = i % 6 === 0;
        const rgb: [number, number, number] = isWarm ? pal.starTint : [220, 234, 255];

        // Soft halo on brightest stars
        if (r >= 1.95) {
          const sg = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
          sg.addColorStop(0, rgba(rgb, alpha * 0.65));
          sg.addColorStop(1, rgba(rgb, 0));
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(x, y, r * 4.2, 0, Math.PI * 2);
          ctx.fill();

          // Delicate 4-point diffraction spikes
          ctx.strokeStyle = rgba(rgb, alpha * 0.48);
          ctx.lineWidth = 0.75;
          const arm = r * 4.4;
          ctx.beginPath();
          ctx.moveTo(x - arm, y);
          ctx.lineTo(x + arm, y);
          ctx.moveTo(x, y - arm);
          ctx.lineTo(x, y + arm);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = rgba(rgb, alpha);
        ctx.fill();
      }

      // 5. Subtle outer dark vignette so cards & golden edges always pop
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.28,
        width * 0.5,
        height * 0.5,
        maxDim * 0.78
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(1,3,8,0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    };

    renderBackdrop();
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(renderBackdrop, 160);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [theme]);

  return <canvas ref={canvasRef} className="starfield-canvas" aria-hidden="true" />;
};
