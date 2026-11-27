import { useThemeColors } from '@x10/shared/ui';

import type { ReturnView } from '../domain/returns';
import { dispositionToBin, type BinTotals, type ChuteBin } from '../domain/rules';
import type { CarouselLens } from '../domain/today';
import { buildCarouselPalette, type CarouselPalette } from './theme';

export interface TurntableSvgProps {
  views: ReturnView[];
  bins: BinTotals[];
  lens: CarouselLens;
  focusItemId: string | null;
  sweepingBin: ChuteBin | null;
  label: string;
  onPickItem(itemId: string | null): void;
}

const BIN_ANGLES: Record<ChuteBin, number> = {
  restock: -Math.PI / 4,
  refurbish: Math.PI / 4,
  salvage: (3 * Math.PI) / 4,
  scrap: (-3 * Math.PI) / 4,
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
    case 'age':
      return v.aged ? pal.bad : v.ageDays >= 8 ? pal.warn : pal.info;
    case 'category':
      return pal.categoryColors[v.item.category];
    case 'grader':
      if (!v.item.gradedBy) return pal.muted;
      if (v.item.gradedBy === 'demo-admin') return pal.brassBright;
      return pal.info;
  }
}

/**
 * Deterministic SVG fallback for ?nowebgl / reduced-motion with identical parcels,
 * four brass diverter arms, and exact chute bin totals.
 */
export function TurntableSvg({
  views,
  bins,
  lens,
  focusItemId,
  sweepingBin,
  label,
  onPickItem,
}: TurntableSvgProps) {
  const colors = useThemeColors();
  const pal = buildCarouselPalette(colors);
  const beltParcels = views.filter((v) => v.item.status === 'received' || v.item.status === 'graded').slice(0, 48);

  const cx = 360;
  const cy = 260;
  const outerR = 175;
  const beltOuterR = 160;
  const beltInnerR = 98;

  return (
    <div
      role="group"
      aria-label={label}
      data-testid="turntable-svg"
      data-renderer="svg"
      className="flex h-full w-[calc(100%-var(--side-w,0px))] flex-col items-center justify-center p-4 pb-24 pt-20"
    >
      <svg viewBox="0 0 720 520" className="h-full max-h-[540px] w-full max-w-[740px]" role="img" aria-label={label}>
        {/* Four chute channels + bin plaques */}
        {bins.map((b) => {
          const ang = BIN_ANGLES[b.bin];
          const px = cx + Math.cos(ang) * (outerR + 68);
          const py = cy + Math.sin(ang) * (outerR + 68);
          return (
            <g key={b.bin} data-testid={`chute-bin-${b.bin}`}>
              <line
                x1={cx + Math.cos(ang) * (outerR - 6)}
                y1={cy + Math.sin(ang) * (outerR - 6)}
                x2={px}
                y2={py}
                stroke={sweepingBin === b.bin ? pal.brassBright : pal.binColors[b.bin]}
                strokeWidth={sweepingBin === b.bin ? 14 : 10}
                strokeOpacity={0.35}
              />
              <rect
                x={px - 62}
                y={py - 22}
                width={124}
                height={44}
                rx={8}
                fill={pal.surface}
                stroke={pal.binColors[b.bin]}
                strokeWidth={1.6}
              />
              <text x={px} y={py - 4} textAnchor="middle" fontSize="11" fontWeight="600" fill={pal.fg}>
                {b.label}
              </text>
              <text x={px} y={py + 12} textAnchor="middle" fontSize="10" fontFamily="monospace" fill={pal.muted}>
                <tspan data-testid={`chute-count-${b.bin}`}>{b.count}</tspan> ·{' '}
                <tspan data-testid={`chute-recovered-${b.bin}`} fill={pal.fg} fontWeight="600">
                  ${b.recoveredTotal.toFixed(2)}
                </tspan>
              </text>
            </g>
          );
        })}

        {/* Oak rim & slatted belt */}
        <circle cx={cx} cy={cy} r={outerR} fill={pal.oakRim} stroke={pal.brass} strokeWidth={3} />
        <circle cx={cx} cy={cy} r={beltOuterR} fill={pal.beltBase} />
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i / 36) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={cx + Math.cos(a) * beltInnerR}
              y1={cy + Math.sin(a) * beltInnerR}
              x2={cx + Math.cos(a) * beltOuterR}
              y2={cy + Math.sin(a) * beltOuterR}
              stroke={pal.beltSlat}
              strokeWidth={1.5}
            />
          );
        })}

        {/* Inner oak hub */}
        <circle cx={cx} cy={cy} r={beltInnerR} fill={pal.oakInner} stroke={pal.brassBright} strokeWidth={2.5} />
        <circle cx={cx} cy={cy} r={34} fill={pal.brass} stroke={pal.brassBright} strokeWidth={2} />
        <text x={cx} y={cy + 3} textAnchor="middle" fontSize="10" fontFamily="monospace" fontWeight="700" fill="#1d140c">
          {beltParcels.length} ON BELT
        </text>

        {/* Four brass diverter arms */}
        {(['restock', 'refurbish', 'salvage', 'scrap'] as ChuteBin[]).map((b) => {
          const baseAng = BIN_ANGLES[b] - 0.18;
          const active = sweepingBin === b;
          const x1 = cx + Math.cos(baseAng) * (beltInnerR + 4);
          const y1 = cy + Math.sin(baseAng) * (beltInnerR + 4);
          const armAng = baseAng + (active ? 0.65 : 0.15);
          const len = active ? 60 : 44;
          return (
            <g key={b}>
              <line
                x1={x1}
                y1={y1}
                x2={x1 + Math.cos(armAng) * len}
                y2={y1 + Math.sin(armAng) * len}
                stroke={active ? pal.brassBright : pal.brass}
                strokeWidth={active ? 5 : 3.5}
                strokeLinecap="round"
              />
              <circle cx={x1} cy={y1} r={4} fill={pal.brassBright} />
            </g>
          );
        })}

        {/* Parcels on the conveyor ring */}
        {beltParcels.map((v, idx) => {
          const lane = idx % 2 === 0 ? -14 : 14;
          const a = (idx / Math.max(1, beltParcels.length)) * Math.PI * 2;
          const rad = (beltInnerR + beltOuterR) * 0.5 + lane;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          const r = Math.max(6, Math.min(12, 5.5 + Math.sqrt(v.item.originalPrice) * 0.35));
          const focused = v.item.id === focusItemId;
          const fill = parcelColor(v, lens, pal);

          return (
            <g key={v.item.id} className="cursor-pointer" onClick={() => onPickItem(focused ? null : v.item.id)}>
              {focused && <circle cx={px} cy={py} r={r + 4} fill="none" stroke={pal.brassBright} strokeWidth={2.2} />}
              {v.item.category === 'food-gift' ? (
                <circle cx={px} cy={py} r={r} fill={fill} stroke={v.aged ? pal.bad : pal.fg} strokeWidth={v.aged ? 2 : 0.8} />
              ) : (
                <rect
                  x={px - r}
                  y={py - r * 0.85}
                  width={r * 2}
                  height={r * 1.7}
                  rx={v.item.category === 'toys' ? 4 : 2}
                  fill={fill}
                  stroke={v.aged ? pal.bad : pal.fg}
                  strokeWidth={v.aged ? 2 : 0.8}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
