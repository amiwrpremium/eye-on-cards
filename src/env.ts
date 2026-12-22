/**
 * Values the production build fills in. In development they fall back to
 * safe defaults, so the dev server needs no extra setup.
 * @module
 */

declare const __APP_VERSION__: string | undefined;
declare const __SERVICE_WORKER__: boolean | undefined;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

/** Only production builds register the service worker; in development it would cache stale code. */
export const IS_SERVICE_WORKER_ENABLED: boolean =
  typeof __SERVICE_WORKER__ === 'boolean' && __SERVICE_WORKER__;
