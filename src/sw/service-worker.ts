/**
 * The service worker. It precaches every file of this build, answers from
 * the cache, and waits for the player's go-ahead before taking over from an
 * older version, so a round is never interrupted by an update.
 */
import {
  APP_SHELL,
  cacheName,
  isSkipWaitingMessage,
  precacheRequest,
  respond,
  shouldHandle,
  staleCaches,
} from '../offline/cache-strategy.ts';

declare const self: ServiceWorkerGlobalScope;
/** Filled in by the build: every file to cache, relative to the worker. */
declare const __PRECACHE__: readonly string[];
/** Filled in by the build: a hash of this build's files. */
declare const __CACHE_VERSION__: string;

const CACHE = cacheName(__CACHE_VERSION__);
const scoped = (path: string): string => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(__PRECACHE__.map((path) => precacheRequest(scoped(path))));
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const stale = staleCaches(await caches.keys(), CACHE);
      await Promise.all(stale.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  if (!shouldHandle(event.request, self.location.origin)) {
    return;
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return respond(event.request, {
        cache,
        fetch: (request) => fetch(request),
        appShellUrl: scoped(APP_SHELL),
      });
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (isSkipWaitingMessage(event.data)) {
    void self.skipWaiting();
  }
});
