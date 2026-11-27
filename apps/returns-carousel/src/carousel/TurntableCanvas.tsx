/** Default export so the Canvas turntable renderer is lazy-loaded into its own chunk. */
import { useEffect, useRef, useState } from 'react';
import { useThemeColors } from '@x10/shared/ui';

import type { ReturnView } from '../domain/returns';
import { dispositionToBin, type BinTotals, type ChuteBin } from '../domain/rules';
import type { CarouselLens } from '../domain/today';
import { buildCarouselPalette, type CarouselPalette } from './theme';

export interface TurntableCanvasProps {
  views: ReturnView[];
  bins: BinTotals[];
  lens: CarouselLens;
  focusItemId: string | null;
  sweepingBin: ChuteBin | null;
  reduced: boolean;
  shiftPx: number;
  label: string;
  onPickItem(itemId: string | null): void;
}

const BIN_ANGLES: Record<ChuteBin, number> = {
  restock: -Math.PI / 4, // NE
  refurbish: Math.PI / 4, // SE
  salvage: (3 * Math.PI) / 4, // SW
  scrap: (-3 * Math.PI) / 4, // NW
};

function parcelColor(v: ReturnView, lens: CarouselLens, pal: CarouselPalette): string {
  switch (lens) {
    case 'disposition': {
      const disp = v.item.disposition ?? v.previewRank.recommended.disposition;
      return pal.binColors[dispositionToBin(disp)];
    }
    case 'recovery': {
      const net = v.item.recovered ?? v.previewRank.recommended.netValue;
      const ratio = v.item.unitCost > 0 ? net / v.item.unitCost : 0;
      if (ratio >= 0.9) return pal.brassBright;
      if (ratio >= 0.35) return pal.info;
      if (ratio >= 0) return pal.warn;
      return pal.bad;
    }
    case 'age': {
      if (v.aged) return pal.bad;
      if (v.ageDays >= 8) return pal.warn;
      return pal.info;
    }
    case 'category':
      return pal.categoryColors[v.item.category];
    case 'grader': {
      if (!v.item.gradedBy) return pal.muted;
      if (v.item.gradedBy === 'demo-admin') return pal.brassBright;
      if (v.item.gradedBy === 'demo-grader-1') return pal.info;
      return pal.accent;
    }
  }
}

function drawParcelShape(
  ctx: CanvasRenderingContext2D,
  category: ReturnView['item']['category'],
  r: number,
) {
  ctx.beginPath();
  if (category === 'food-gift') {
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  } else if (category === 'seasonal') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
  } else if (category === 'electronics') {
    const c = r * 0.42;
    ctx.moveTo(-r + c, -r);
    ctx.lineTo(r - c, -r);
    ctx.lineTo(r, -r + c);
    ctx.lineTo(r, r - c);
    ctx.lineTo(r - c, r);
    ctx.lineTo(-r + c, r);
    ctx.lineTo(-r, r - c);
    ctx.lineTo(-r, -r + c);
    ctx.closePath();
  } else if (category === 'apparel') {
    ctx.roundRect(-r * 1.15, -r * 0.72, r * 2.3, r * 1.44, 4);
  } else if (category === 'toys') {
    ctx.roundRect(-r * 0.95, -r * 0.95, r * 1.9, r * 1.9, 6);
  } else {
    ctx.rect(-r * 0.95, -r * 0.85, r * 1.9, r * 1.7);
  }
}

export default function TurntableCanvas({
  views,
  bins,
  lens,
  focusItemId,
  sweepingBin,
  reduced,
  shiftPx,
  label,
  onPickItem,
}: TurntableCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colors = useThemeColors();
  const pal = buildCarouselPalette(colors);
  const [size, setSize] = useState({ w: 960, h: 640 });

  const angleRef = useRef(0);
  const sweepProgressRef = useRef<Record<ChuteBin, number>>({
    restock: 0,
    refurbish: 0,
    salvage: 0,
    scrap: 0,
  });
  const hitBoxesRef = useRef<Array<{ id: string; x: number; y: number; r: number }>>([]);

  // Open parcels riding the outer conveyor ring (capped at 48 for crisp visual readability)
  const beltParcels = views.filter((v) => v.item.status === 'received' || v.item.status === 'graded').slice(0, 48);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setSize({ w: Math.max(300, el.clientWidth), h: Math.max(300, el.clientHeight) });
    });
    ro.observe(el);
    setSize({ w: Math.max(300, el.clientWidth), h: Math.max(300, el.clientHeight) });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!reduced && !document.hidden) {
        angleRef.current = (angleRef.current + dt * 0.14) % (Math.PI * 2);
      }

      // Smooth brass diverter arm sweep toward active bin
      for (const b of ['restock', 'refurbish', 'salvage', 'scrap'] as ChuteBin[]) {
        const target = sweepingBin === b ? 1 : 0;
        const cur = sweepProgressRef.current[b];
        sweepProgressRef.current[b] = reduced ? target : cur + (target - cur) * Math.min(1, dt * 8);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size.w, size.h);

      const isCompact = size.w < 540;
      const cx = (size.w - shiftPx) * 0.5;
      const cy = isCompact ? size.h * 0.43 : size.h * 0.5;
      const maxR = Math.min(size.w - shiftPx - (isCompact ? 56 : 64), size.h - (isCompact ? 200 : 140)) * 0.44;
      const outerR = Math.max(96, Math.min(255, maxR));
      const beltOuterR = outerR * 0.92;
      const beltInnerR = outerR * 0.56;
      const hubR = outerR * 0.34;

      // Warm overhead warehouse spotlight glow
      const spot = ctx.createRadialGradient(cx, cy - outerR * 0.15, hubR * 0.4, cx, cy, outerR * 1.45);
      spot.addColorStop(0, pal.spotGlow);
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, size.w, size.h);

      // Four perimeter chute channels radiating to bins
      for (const b of bins) {
        const ang = BIN_ANGLES[b.bin];
        const isActive = sweepingBin === b.bin;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);

        ctx.fillStyle = pal.dark ? 'rgba(38, 31, 26, 0.85)' : 'rgba(244, 236, 224, 0.9)';
        ctx.strokeStyle = isActive ? pal.brassBright : pal.binColors[b.bin];
        ctx.lineWidth = isActive ? 3 : 1.6;
        ctx.beginPath();
        ctx.roundRect(outerR - 6, -24, 62, 48, 8);
        ctx.fill();
        ctx.stroke();

        // Brass chute rails
        ctx.strokeStyle = pal.brass;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(outerR - 4, -20);
        ctx.lineTo(outerR + 50, -20);
        ctx.moveTo(outerR - 4, 20);
        ctx.lineTo(outerR + 50, 20);
        ctx.stroke();
        ctx.restore();
      }

      // Outer oak carousel rim
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = pal.oakRim;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.brass;
      ctx.stroke();

      // Dark slatted conveyor ring
      ctx.beginPath();
      ctx.arc(cx, cy, beltOuterR, 0, Math.PI * 2);
      ctx.fillStyle = pal.beltBase;
      ctx.fill();

      // Moving conveyor slats
      const slatCount = 48;
      ctx.strokeStyle = pal.beltSlat;
      ctx.lineWidth = 2;
      for (let i = 0; i < slatCount; i++) {
        const a = angleRef.current + (i / slatCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * beltInnerR, cy + Math.sin(a) * beltInnerR);
        ctx.lineTo(cx + Math.cos(a) * beltOuterR, cy + Math.sin(a) * beltOuterR);
        ctx.stroke();
      }

      // Inner oak & brass turntable hub
      ctx.beginPath();
      ctx.arc(cx, cy, beltInnerR, 0, Math.PI * 2);
      ctx.fillStyle = pal.oakInner;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = pal.brassBright;
      ctx.stroke();

      // Radial brass spokes on hub
      for (let i = 0; i < 8; i++) {
        const a = angleRef.current * 0.4 + (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (hubR * 0.35), cy + Math.sin(a) * (hubR * 0.35));
        ctx.lineTo(cx + Math.cos(a) * (beltInnerR - 6), cy + Math.sin(a) * (beltInnerR - 6));
        ctx.strokeStyle = pal.brassDark;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Center brass cap
      ctx.beginPath();
      ctx.arc(cx, cy, hubR * 0.46, 0, Math.PI * 2);
      ctx.fillStyle = pal.brass;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = pal.brassBright;
      ctx.stroke();

      // Center summary text (two lines so it always fits inside the brass cap even on 390px phone)
      ctx.fillStyle = pal.dark ? '#18120c' : '#261a0e';
      const capFont = Math.max(8, Math.round(outerR * 0.055));
      ctx.font = `700 ${capFont + 2}px ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(beltParcels.length), cx, cy - capFont * 0.55);
      ctx.font = `600 ${Math.max(7, capFont - 1)}px ui-monospace, monospace`;
      ctx.fillText('ON BELT', cx, cy + capFont * 0.65);

      // Four mechanical brass diverter arms
      for (const b of ['restock', 'refurbish', 'salvage', 'scrap'] as ChuteBin[]) {
        const baseAng = BIN_ANGLES[b] - 0.18;
        const sweep = sweepProgressRef.current[b];
        const pivotX = cx + Math.cos(baseAng) * (beltInnerR + 4);
        const pivotY = cy + Math.sin(baseAng) * (beltInnerR + 4);
        const armAngle = baseAng + 0.15 + sweep * 0.62;
        const armLen = (beltOuterR - beltInnerR) * (0.72 + sweep * 0.34);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(pivotX + Math.cos(armAngle) * armLen, pivotY + Math.sin(armAngle) * armLen);
        ctx.strokeStyle = sweep > 0.1 ? pal.brassBright : pal.brass;
        ctx.lineWidth = sweep > 0.1 ? 5.5 : 4;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Brass pivot rivet
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = pal.brassBright;
        ctx.fill();
        ctx.restore();
      }

      // Draw parcels riding the conveyor ring
      const hits: Array<{ id: string; x: number; y: number; r: number }> = [];
      const trackMid = (beltInnerR + beltOuterR) * 0.5;
      const trackSpan = (beltOuterR - beltInnerR) * 0.28;

      beltParcels.forEach((v, idx) => {
        const lane = idx % 2 === 0 ? -0.45 : 0.45;
        const a = angleRef.current + (idx / Math.max(1, beltParcels.length)) * Math.PI * 2;
        const radius = trackMid + lane * trackSpan;
        const px = cx + Math.cos(a) * radius;
        const py = cy + Math.sin(a) * radius;
        const pSize = Math.max(7, Math.min(15, 6.5 + Math.sqrt(v.item.originalPrice) * 0.42));
        const isFocused = v.item.id === focusItemId;
        const fill = parcelColor(v, lens, pal);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a + Math.PI / 2);

        if (isFocused) {
          ctx.beginPath();
          ctx.arc(0, 0, pSize + 5, 0, Math.PI * 2);
          ctx.strokeStyle = pal.brassBright;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        drawParcelShape(ctx, v.item.category, pSize);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = v.aged ? 2 : 1.1;
        ctx.strokeStyle = v.aged ? pal.bad : pal.dark ? '#17130f' : '#fdf7ee';
        ctx.stroke();

        // Scuffed corner diagonal ticks for aged parcels (>14 days)
        if (v.aged) {
          ctx.strokeStyle = pal.brassBright;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-pSize * 0.7, -pSize * 0.3);
          ctx.lineTo(-pSize * 0.3, -pSize * 0.7);
          ctx.moveTo(pSize * 0.3, pSize * 0.7);
          ctx.lineTo(pSize * 0.7, pSize * 0.3);
          ctx.stroke();
        }

        ctx.restore();
        hits.push({ id: v.item.id, x: px, y: py, r: pSize + 6 });
      });

      hitBoxesRef.current = hits;
      ctx.restore();

      if (!reduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [size, pal, beltParcels, bins, lens, focusItemId, sweepingBin, reduced, shiftPx]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best: { id: string; dist: number } | null = null;
    for (const h of hitBoxesRef.current) {
      const d = Math.hypot(x - h.x, y - h.y);
      if (d <= h.r && (!best || d < best.dist)) {
        best = { id: h.id, dist: d };
      }
    }
    onPickItem(best ? best.id : null);
  };

  // Position the 4 accessible chute total plaques cleanly at the four corners of the carousel
  const isCompact = size.w < 540;
  const cx = (size.w - shiftPx) * 0.5;
  const cy = isCompact ? size.h * 0.43 : size.h * 0.5;
  const outerR = Math.max(96, Math.min(255, Math.min(size.w - shiftPx - (isCompact ? 56 : 64), size.h - (isCompact ? 200 : 140)) * 0.44));

  return (
    <div
      ref={hostRef}
      role="group"
      aria-label={label}
      data-testid="turntable-canvas"
      data-renderer="canvas"
      className="relative h-full w-full overflow-hidden"
    >
      <canvas ref={canvasRef} onClick={handleClick} className="block h-full w-full cursor-pointer" />

      {/* Accessible chute bin total plaques (exact totals matching Recovery Ledger & List View) */}
      {bins.map((b) => {
        const ang = BIN_ANGLES[b.bin];
        const dist = outerR + 74;
        const left = Math.max(84, Math.min(size.w - shiftPx - 84, cx + Math.cos(ang) * dist));
        const top = Math.max(82, Math.min(size.h - 110, cy + Math.sin(ang) * dist));
        return (
          <div
            key={b.bin}
            data-testid={`chute-bin-${b.bin}`}
            style={{ left, top }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line bg-[var(--glass)] px-2.5 py-1 text-center backdrop-blur-md"
          >
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-fg">
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: pal.binColors[b.bin] }} />
              {b.label}
            </div>
            <div className="font-mono text-[11px] text-muted">
              <span data-testid={`chute-count-${b.bin}`}>{b.count}</span> ·{' '}
              <span data-testid={`chute-recovered-${b.bin}`} className="font-semibold text-fg">
                ${b.recoveredTotal.toFixed(2)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
