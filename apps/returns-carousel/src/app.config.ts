/**
 * App configuration. No React/JSX imports here: tools/seed-fabric.mjs loads this file in Node.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Clara Vance', email: 'clara@example.com', isAdmin: true, role: 'Returns manager' },
  { sub: 'demo-grader-1', name: 'Marco Silva', email: 'marco@example.com', isAdmin: false, role: 'Grader' },
  { sub: 'demo-grader-2', name: 'Hana Sato', email: 'hana@example.com', isAdmin: false, role: 'Grader' },
];

export const config: AppConfig<Schema> = {
  appId: 'returns-carousel',
  title: 'Returns Carousel',
  tagline: 'Grade returns at the bench and sweep every parcel to highest net recovery',
  accent: 'orange',
  logoPaths: [
    'M12 3a9 9 0 1 0 9 9',
    'M12 7a5 5 0 1 0 5 5',
    'M12 12L19 5',
    'M15.5 5H19V8.5',
    'M12 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Carousel', end: true },
    { to: '/bench', label: 'Bench' },
    { to: '/pallets', label: 'Pallet builder' },
    { to: '/approvals', label: 'Approvals' },
    { to: '/bids', label: 'Bid sheet' },
    { to: '/ledger', label: 'Recovery ledger' },
    { to: '/about', label: 'About' },
  ],
};
