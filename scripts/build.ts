/**
 * Production build into dist/:
 *  1. bundles the app from src/index.html,
 *  2. inlines the theme script and adds the manifest, icons and a strict
 *     Content Security Policy to the page head,
 *  3. copies the font and the static files from public/,
 *  4. writes a service worker that precaches every file of this build.
 */
import { createHash } from 'node:crypto';
import { cp, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

import packageJson from '../package.json' with { type: 'json' };
import { copyFonts } from './copy-fonts.ts';
import { DEV_FONTS, DIST, PUBLIC, SRC } from './paths.ts';

/** Where the 404 page sends people: the GitHub Pages site, or the site root in the Docker image. */
const SITE_URL = process.env['SITE_URL'] ?? packageJson.homepage;

const HEAD_MARKER =
  '<!-- build:head (the production build adds the manifest, icons, theme script and CSP here) -->';

/** Files the service worker must not cache: itself, source maps and host-only files. */
const NOT_PRECACHED = [
  /^sw\.js$/,
  /\.map$/,
  /^404\.html$/,
  /^\.nojekyll$/,
  /^robots\.txt$/,
  /LICENSE$/,
  // Install icons: the system fetches them once, when the app is installed.
  /^icons\/.+\.png$/,
];

function fail(message: string, logs: readonly unknown[] = []): never {
  for (const log of logs) {
    console.error(log);
  }
  throw new Error(message);
}

async function bundleApp(): Promise<void> {
  const result = await Bun.build({
    entrypoints: [path.join(SRC, 'index.html')],
    outdir: DIST,
    target: 'browser',
    minify: true,
    sourcemap: 'linked',
    // The font is copied next to the CSS instead of being inlined into it.
    external: ['./fonts/*'],
    naming: {
      entry: '[name].[ext]',
      chunk: 'assets/[name]-[hash].[ext]',
      asset: 'assets/[name]-[hash].[ext]',
    },
    define: {
      __APP_VERSION__: JSON.stringify(packageJson.version),
      __SERVICE_WORKER__: 'true',
      'process.env.NODE_ENV': '"production"',
    },
  });
  if (!result.success) {
    fail('Bundling the app failed', result.logs);
  }
}

async function bundleScript(entry: string, define: Record<string, string> = {}): Promise<string> {
  const result = await Bun.build({
    entrypoints: [entry],
    target: 'browser',
    format: 'iife',
    minify: true,
    define,
  });
  const [output] = result.outputs;
  if (output === undefined || !result.success) {
    fail(`Bundling ${entry} failed`, result.logs);
  }
  return output.text();
}

function sha256(content: string, encoding: 'base64' | 'hex'): string {
  return createHash('sha256').update(content).digest(encoding);
}

/** Scripts may only come from this site or be the inline theme script; nothing loads from elsewhere. */
function contentSecurityPolicy(inlineScriptHash: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'sha256-${inlineScriptHash}'`,
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

async function writeHead(themeScript: string): Promise<void> {
  const page = path.join(DIST, 'index.html');
  const html = await Bun.file(page).text();
  if (!html.includes(HEAD_MARKER)) {
    fail('index.html has no build:head marker');
  }
  const head = [
    `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(sha256(themeScript, 'base64'))}">`,
    '<link rel="manifest" href="./manifest.webmanifest">',
    '<link rel="icon" href="./icons/favicon.ico" sizes="16x16 32x32 48x48 64x64">',
    '<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png">',
    '<link rel="preload" href="./assets/fonts/roboto-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>',
    `<script>${themeScript}</script>`,
  ].join('\n    ');
  // The bundler leaves indented blank lines where it took the script tag out.
  await Bun.write(page, html.replace(HEAD_MARKER, () => head).replaceAll(/^[ \t]+$/gmu, ''));
}

async function listFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(directory, path.join(entry.parentPath, entry.name)))
    .map((file) => file.split(path.sep).join('/'))
    .toSorted((a, b) => a.localeCompare(b));
}

async function writeServiceWorker(): Promise<{ files: string[]; version: string }> {
  const allFiles = await listFiles(DIST);
  const files = allFiles.filter((file) => NOT_PRECACHED.every((pattern) => !pattern.test(file)));
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file);
    hash.update(await readBytes(file));
  }
  const version = hash.digest('hex').slice(0, 12);
  const worker = await bundleScript(path.join(SRC, 'sw', 'service-worker.ts'), {
    __PRECACHE__: JSON.stringify(files),
    __CACHE_VERSION__: JSON.stringify(version),
  });
  await Bun.write(path.join(DIST, 'sw.js'), worker);
  return { files, version };
}

async function writeHostFiles(): Promise<void> {
  // GitHub Pages: serve files as they are, without Jekyll.
  await Bun.write(path.join(DIST, '.nojekyll'), '');
  await Bun.write(
    path.join(DIST, '404.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found · Eye on Cards</title>` +
      `<meta name="viewport" content="width=device-width, initial-scale=1"></head>` +
      `<body><p>This page doesn't exist. <a href="${SITE_URL}">Open Eye on Cards</a>.</p></body></html>\n`,
  );
}

async function readBytes(file: string): Promise<Uint8Array<ArrayBuffer>> {
  const buffer = await Bun.file(path.join(DIST, file)).arrayBuffer();
  return new Uint8Array(buffer);
}

function kilobytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

async function printSizes(): Promise<void> {
  const files = await listFiles(DIST);
  const shipped = files.filter((name) => !name.endsWith('.map'));
  for (const file of shipped) {
    const bytes = await readBytes(file);
    const size = kilobytes(bytes.length).padStart(9);
    const gzipped = kilobytes(Bun.gzipSync(bytes).length).padStart(9);
    console.log(`  ${file.padEnd(48)} ${size} ${gzipped} gzipped`);
  }
}

await copyFonts();
await rm(DIST, { recursive: true, force: true });
await bundleApp();
await cp(DEV_FONTS, path.join(DIST, 'assets', 'fonts'), { recursive: true });
await cp(PUBLIC, DIST, { recursive: true });
await writeHead(await bundleScript(path.join(SRC, 'theme-boot.ts')));
await writeHostFiles();
const { files, version } = await writeServiceWorker();

console.log(
  `Built Eye on Cards ${packageJson.version} (cache ${version}, ${files.length} files precached):`,
);
await printSizes();
