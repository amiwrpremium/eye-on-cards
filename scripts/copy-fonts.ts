/**
 * Copies the Roboto font out of node_modules, next to the stylesheet that
 * loads it. Runs after install, so the font stays a separate cached file
 * instead of being inlined into the CSS.
 */
import path from 'node:path';

import { DEV_FONTS, FONT_FILES, FONT_PACKAGE } from './paths.ts';

export async function copyFonts(target: string = DEV_FONTS): Promise<void> {
  for (const file of FONT_FILES) {
    await Bun.write(path.join(target, file), Bun.file(path.join(FONT_PACKAGE, 'files', file)));
  }
  await Bun.write(path.join(target, 'LICENSE'), Bun.file(path.join(FONT_PACKAGE, 'LICENSE')));
}

if (import.meta.main) {
  await copyFonts();
}
