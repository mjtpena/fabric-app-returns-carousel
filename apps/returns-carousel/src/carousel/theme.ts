import type { ThemeColors } from '@x10/shared/ui';

import type { ChuteBin } from '../domain/rules';
import type { ReturnCategory } from '../model';

export interface CarouselPalette {
  dark: boolean;
  bgTop: string;
  bgBottom: string;
  oakRim: string;
  oakInner: string;
  beltBase: string;
  beltSlat: string;
  brass: string;
  brassBright: string;
  brassDark: string;
  spotGlow: string;
  fg: string;
  muted: string;
  surface: string;
  line: string;
  accent: string;
  ok: string;
  warn: string;
  bad: string;
  info: string;
  binColors: Record<ChuteBin, string>;
  categoryColors: Record<ReturnCategory, string>;
}

export function buildCarouselPalette(c: ThemeColors): CarouselPalette {
  const dark = c.dark;
  return {
    dark,
    bgTop: dark ? '#1f1812' : '#f5eee4',
    bgBottom: dark ? '#110d0a' : '#e6d8c5',
    oakRim: dark ? '#5b3f28' : '#b88d60',
    oakInner: dark ? '#3c291a' : '#9c7349',
    beltBase: dark ? '#262422' : '#3a3632',
    beltSlat: dark ? '#35312e' : '#4d4843',
    brass: dark ? '#c89b4b' : '#b58635',
    brassBright: dark ? '#f0ca7d' : '#dfb360',
    brassDark: dark ? '#7e5c22' : '#7a571c',
    spotGlow: dark ? 'rgba(255, 206, 134, 0.16)' : 'rgba(255, 240, 204, 0.42)',
    fg: c.text,
    muted: c.muted,
    surface: c.surface,
    line: c.line,
    accent: c.accent[9] || '#d96b27',
    ok: c.ok || '#3d8b6c',
    warn: c.warn || '#d98a1f',
    bad: c.bad || '#c25444',
    info: c.info || '#467ba6',
    binColors: {
      restock: '#3c7da6',
      refurbish: '#c87d28',
      salvage: '#7d6399',
      scrap: '#786e66',
    },
    categoryColors: {
      toys: '#d97236',
      electronics: '#3e769e',
      apparel: '#8c5882',
      home: '#5f8069',
      seasonal: '#c4932b',
      'food-gift': '#b05647',
    },
  };
}
