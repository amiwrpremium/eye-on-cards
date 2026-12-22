/**
 * Serves dist/ the way GitHub Pages will: under the repository path, with
 * a 404 page for anything else. Used to check a build and by the browser tests.
 */
import path from 'node:path';

import packageJson from '../package.json' with { type: 'json' };
import { DIST } from './paths.ts';

/** "/eye-on-cards/", taken from the homepage URL. */
export const BASE_PATH = new URL(packageJson.homepage).pathname;

function decode(path: string): string | null {
  try {
    return decodeURIComponent(path);
  } catch {
    return null;
  }
}

function resolveFile(pathname: string): string | null {
  const relative = decode(pathname.slice(BASE_PATH.length));
  if (relative === null || relative.includes('\0')) {
    return null;
  }
  const isFolder = relative === '' || relative.endsWith('/');
  const file = path.resolve(DIST, isFolder ? `${relative}index.html` : relative);
  // Refuse anything that escapes dist/, such as "/../package.json".
  return file.startsWith(DIST + path.sep) ? file : null;
}

export function startPreview(port: number): ReturnType<typeof Bun.serve> {
  return Bun.serve({
    port,
    // Only this machine, and plain error pages without stack traces.
    hostname: 'localhost',
    development: false,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === '/' || pathname === BASE_PATH.slice(0, -1)) {
        return Response.redirect(BASE_PATH, 302);
      }
      const filePath = pathname.startsWith(BASE_PATH) ? resolveFile(pathname) : null;
      const file = filePath === null ? null : Bun.file(filePath);
      if (file === null || !(await file.exists())) {
        return new Response(Bun.file(path.join(DIST, '404.html')), { status: 404 });
      }
      // Like GitHub Pages: short caching, and never cache the service worker script itself.
      const cacheControl = pathname.endsWith('/sw.js') ? 'no-cache' : 'max-age=600';
      return new Response(file, { headers: { 'cache-control': cacheControl } });
    },
  });
}

if (import.meta.main) {
  const server = startPreview(Number(process.env['PORT'] ?? 4173));
  console.log(`Previewing dist/ at ${new URL(BASE_PATH, server.url).href}`);
}
