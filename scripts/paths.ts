import path from 'node:path';

/** Repository paths used by the build scripts. */
export const ROOT = path.join(import.meta.dir, '..');
export const SRC = path.join(ROOT, 'src');
export const PUBLIC = path.join(ROOT, 'public');
export const DIST = path.join(ROOT, 'dist');
/** The app icon artwork every icon size is drawn from. */
export const ARTWORK = path.join(ROOT, 'assets', 'app-icon.png');
export const FONT_PACKAGE = path.join(ROOT, 'node_modules', '@fontsource-variable', 'roboto');
/** Where the stylesheet expects the font in development. */
export const DEV_FONTS = path.join(SRC, 'styles', 'fonts');

/** Only the Latin subset at variable weight: everything the UI's text needs. */
export const FONT_FILES = ['roboto-latin-wght-normal.woff2'] as const;
