/**
 * Development server with hot reload. Serves the source directly; the
 * service worker stays off so code changes are never cached.
 */
import index from '../src/index.html';
import { copyFonts } from './copy-fonts.ts';

await copyFonts();

const server = Bun.serve({
  port: Number(process.env['PORT'] ?? 3000),
  hostname: 'localhost',
  routes: { '/': index },
  development: { hmr: true, console: true },
});

console.log(`Eye on Cards is running at ${server.url.href}`);
