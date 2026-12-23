/**
 * Draws every app icon size the web app manifest and iOS need from the
 * artwork in assets/app-icon.png, and the logo in the app's top bar. Run after
 * changing the artwork: `bun run icons`. The PNGs are committed, so builds
 * don't need this step.
 * The tab icon, public/icons/favicon.ico, is drawn by hand and used as it is.
 * With oxipng installed (`make bootstrap`), the PNGs are also squeezed losslessly.
 * @module
 */
import path from 'node:path';

import { Resvg } from '@resvg/resvg-js';

import { ARTWORK, PUBLIC, SRC } from './paths.ts';

/** The artwork's own background, also the manifest's `background_color`. */
const BACKGROUND = '#f5f6fa';
/** Icons are drawn on the artwork's 512 × 512 grid, then scaled. */
const GRID = 512;

interface IconSpec {
  readonly file: string;
  readonly size: number;
  /** Corner radius on the grid: rounded for icons shown as they are, 0 for icons the platform masks. */
  readonly radius: number;
  /** How much of the icon the artwork fills. */
  readonly scale: number;
}

export const ICONS: readonly IconSpec[] = [
  { file: 'icon-192.png', size: 192, radius: 115, scale: 1 },
  { file: 'icon-512.png', size: 512, radius: 115, scale: 1 },
  // Android masks these as circles or squircles: keep both cards inside the safe zone, a circle 80% wide.
  { file: 'maskable-512.png', size: 512, radius: 0, scale: 0.72 },
  // iOS rounds the corners itself and shows transparency as black.
  { file: 'apple-touch-icon.png', size: 180, radius: 0, scale: 1 },
];

/** The logo beside the app's name, shown at 32 and 40 pixels: sharp on screens up to 3×. */
export const LOGO: IconSpec = { file: 'app-logo.png', size: 128, radius: 115, scale: 1 };
/** The app imports the logo, so the build gives it a content hash and the service worker caches it. */
const LOGO_DIRECTORY = path.join(SRC, 'ui', 'assets');

function iconSvg(artwork: string, icon: IconSpec): string {
  const side = GRID * icon.scale;
  const offset = (GRID - side) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}">
  <clipPath id="shape"><rect width="${GRID}" height="${GRID}" rx="${icon.radius}"/></clipPath>
  <g clip-path="url(#shape)">
    <rect width="${GRID}" height="${GRID}" fill="${BACKGROUND}"/>
    <image href="${artwork}" x="${offset}" y="${offset}" width="${side}" height="${side}"/>
  </g>
</svg>
`;
}

export async function generateIcons(
  directory: string = path.join(PUBLIC, 'icons'),
  source: string = ARTWORK,
  logoDirectory: string = LOGO_DIRECTORY,
): Promise<void> {
  const bytes = await Bun.file(source).bytes();
  const artwork = `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
  const outputs = [
    ...ICONS.map((icon) => ({ icon, file: path.join(directory, icon.file) })),
    { icon: LOGO, file: path.join(logoDirectory, LOGO.file) },
  ];
  for (const { icon, file } of outputs) {
    const png = new Resvg(iconSvg(artwork, icon), { fitTo: { mode: 'width', value: icon.size } })
      .render()
      .asPng();
    await Bun.write(file, png);
  }
  const oxipng = Bun.which('oxipng');
  if (oxipng === null) {
    console.warn('oxipng is not installed, so the icons are not squeezed.');
    return;
  }
  const files = outputs.map((output) => output.file);
  const squeeze = Bun.spawn([oxipng, '--opt', '4', '--strip', 'safe', '--quiet', ...files]);
  if ((await squeeze.exited) !== 0) {
    throw new Error('oxipng could not squeeze the icons');
  }
}

if (import.meta.main) {
  await generateIcons();
  console.log('Icons written to public/icons, the logo to src/ui/assets');
}
