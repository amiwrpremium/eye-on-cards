/**
 * Draws the app icons from one SVG and writes every size the web app
 * manifest, iOS and browser tabs need. Run after changing the artwork:
 * `bun run icons`. The PNGs are committed, so builds don't need this step.
 */
import path from 'node:path';

import { Resvg } from '@resvg/resvg-js';

import { PUBLIC } from './paths.ts';

const INDIGO = '#4355b9';

/** The card-with-an-eye mark on a 48×48 grid. `radius` 0 gives a full-bleed square. */
function iconSvg(radius: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
  <rect width="48" height="48" rx="${radius}" fill="${INDIGO}"/>
  <rect x="14" y="9" width="20" height="30" rx="3.5" fill="#fff"/>
  <path d="M17.5 24s2.4-4.2 6.5-4.2 6.5 4.2 6.5 4.2-2.4 4.2-6.5 4.2-6.5-4.2-6.5-4.2z" fill="none" stroke="${INDIGO}" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="24" cy="24" r="2.1" fill="${INDIGO}"/>
</svg>
`;
}

interface IconSpec {
  readonly file: string;
  readonly size: number;
  /** Rounded corners for icons shown as they are; square for icons the platform masks. */
  readonly radius: number;
}

export const ICONS: readonly IconSpec[] = [
  { file: 'icon-192.png', size: 192, radius: 12 },
  { file: 'icon-512.png', size: 512, radius: 12 },
  // The mark already sits inside the maskable safe zone (a circle 80% wide).
  { file: 'maskable-512.png', size: 512, radius: 0 },
  // iOS rounds the corners itself and shows transparency as black.
  { file: 'apple-touch-icon.png', size: 180, radius: 0 },
  { file: 'favicon-32.png', size: 32, radius: 12 },
];

export async function generateIcons(directory: string = path.join(PUBLIC, 'icons')): Promise<void> {
  await Bun.write(path.join(directory, 'favicon.svg'), iconSvg(12));
  for (const icon of ICONS) {
    const png = new Resvg(iconSvg(icon.radius), { fitTo: { mode: 'width', value: icon.size } })
      .render()
      .asPng();
    await Bun.write(path.join(directory, icon.file), png);
  }
}

if (import.meta.main) {
  await generateIcons();
  console.log('Icons written to public/icons');
}
