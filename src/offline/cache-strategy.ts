/**
 * Caching rules for the service worker, kept free of worker globals so they
 * can be unit tested. Every build file is precached under a versioned name;
 * requests are answered cache-first, so the app opens instantly and offline.
 * @module
 */

export const CACHE_PREFIX = 'eye-on-cards-';

/** The app's own page. Navigations get it from the cache, so any route works offline. */
export const APP_SHELL = 'index.html';

export const SKIP_WAITING = 'SKIP_WAITING';

export function cacheName(version: string): string {
  return `${CACHE_PREFIX}${version}`;
}

/** Caches from older versions of this app. Other apps' caches on the same origin are left alone. */
export function staleCaches(names: readonly string[], current: string): string[] {
  return names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== current);
}

export function isSkipWaitingMessage(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    (data as { readonly type?: unknown }).type === SKIP_WAITING
  );
}

/** Only same-origin GET requests are ours to answer; everything else goes straight to the network. */
export function shouldHandle(request: Pick<Request, 'method' | 'url'>, origin: string): boolean {
  return request.method === 'GET' && new URL(request.url).origin === origin;
}

export type CacheLike = Pick<Cache, 'match' | 'put'>;

export interface RespondOptions {
  readonly cache: CacheLike;
  readonly fetch: (request: Request) => Promise<Response>;
  /** Absolute URL of the app shell, inside the worker's scope. */
  readonly appShellUrl: string;
}

/** Cache first. Network answers for files we don't have yet are stored for next time. */
export async function respond(request: Request, options: RespondOptions): Promise<Response> {
  const { cache } = options;
  if (request.mode === 'navigate') {
    const shell = await cache.match(options.appShellUrl);
    if (shell !== undefined) {
      return shell;
    }
  }
  const cached = await cache.match(request);
  if (cached !== undefined) {
    return cached;
  }
  const response = await options.fetch(request);
  if (response.ok && response.type === 'basic') {
    await cache.put(request, response.clone());
  }
  return response;
}
