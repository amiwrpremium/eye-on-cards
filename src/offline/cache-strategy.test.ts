import { describe, expect, mock, test } from 'bun:test';

import {
  APP_SHELL,
  SKIP_WAITING,
  PRECACHE_REQUEST,
  SKIP_WAITING_MESSAGE,
  precacheRequest,
  cacheName,
  isSkipWaitingMessage,
  respond,
  shouldHandle,
  staleCaches,
  type CacheLike,
} from './cache-strategy.ts';

const ORIGIN = 'https://example.test';
const SHELL_URL = `${ORIGIN}/app/${APP_SHELL}`;

class MemoryCache implements CacheLike {
  readonly entries = new Map<string, Response>();

  match(request: RequestInfo | URL): Promise<Response | undefined> {
    const url = request instanceof Request ? request.url : String(request);
    return Promise.resolve(this.entries.get(url)?.clone());
  }

  put(request: RequestInfo | URL, response: Response): Promise<void> {
    const url = request instanceof Request ? request.url : String(request);
    this.entries.set(url, response);
    return Promise.resolve();
  }
}

function responseOfType(type: ResponseType, body: string, status = 200): Response {
  const response = new Response(body, { status });
  Object.defineProperty(response, 'type', { value: type });
  return response;
}

function basicResponse(body: string, status = 200): Response {
  return responseOfType('basic', body, status);
}

function navigation(url: string): Request {
  const request = new Request(url);
  Object.defineProperty(request, 'mode', { value: 'navigate' });
  return request;
}

describe('cache names', () => {
  test('carry the app prefix and version', () => {
    expect(cacheName('abc123')).toBe('eye-on-cards-abc123');
  });

  test('finds only this app’s older caches', () => {
    expect(
      staleCaches(
        ['eye-on-cards-old', 'eye-on-cards-new', 'someone-else', 'eye-on-cards-older'],
        'eye-on-cards-new',
      ),
    ).toEqual(['eye-on-cards-old', 'eye-on-cards-older']);
  });
});

describe('isSkipWaitingMessage', () => {
  test.each([
    [{ type: SKIP_WAITING }, true],
    [{ type: 'OTHER' }, false],
    [SKIP_WAITING, false],
    [null, false],
    [undefined, false],
  ])('%p is %p', (data, expected) => {
    expect(isSkipWaitingMessage(data)).toBe(expected);
  });
});

describe('precacheRequest', () => {
  test('skips the HTTP cache', () => {
    expect(PRECACHE_REQUEST).toEqual({ cache: 'reload' });
    expect(precacheRequest(`${ORIGIN}/app/index.html`).url).toBe(`${ORIGIN}/app/index.html`);
  });

  test('the page sends the message the worker listens for', () => {
    expect(isSkipWaitingMessage(SKIP_WAITING_MESSAGE)).toBe(true);
  });
});

describe('shouldHandle', () => {
  test('handles same-origin GET requests only', () => {
    expect(shouldHandle({ method: 'GET', url: `${ORIGIN}/app/` }, ORIGIN)).toBe(true);
    expect(shouldHandle({ method: 'POST', url: `${ORIGIN}/app/` }, ORIGIN)).toBe(false);
    expect(shouldHandle({ method: 'GET', url: 'https://cdn.example.org/x.js' }, ORIGIN)).toBe(
      false,
    );
  });
});

describe('respond', () => {
  test('serves the app shell for any navigation, even offline', async () => {
    const cache = new MemoryCache();
    await cache.put(SHELL_URL, basicResponse('<html>shell</html>'));
    const fetch = mock(() => Promise.reject(new Error('offline')));
    const response = await respond(navigation(`${ORIGIN}/app/#/settings`), {
      cache,
      fetch,
      appShellUrl: SHELL_URL,
    });
    expect(await response.text()).toBe('<html>shell</html>');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('serves cached files without the network', async () => {
    const cache = new MemoryCache();
    await cache.put(`${ORIGIN}/app/assets/index.js`, basicResponse('code'));
    const fetch = mock(() => Promise.reject(new Error('offline')));
    const response = await respond(new Request(`${ORIGIN}/app/assets/index.js`), {
      cache,
      fetch,
      appShellUrl: SHELL_URL,
    });
    expect(await response.text()).toBe('code');
  });

  test('fetches and keeps files that are not cached yet', async () => {
    const cache = new MemoryCache();
    const fetch = mock(() => Promise.resolve(basicResponse('fresh')));
    const request = new Request(`${ORIGIN}/app/robots.txt`);
    const response = await respond(request, { cache, fetch, appShellUrl: SHELL_URL });
    expect(await response.text()).toBe('fresh');
    expect(cache.entries.has(request.url)).toBe(true);
  });

  test('falls back to the network for a navigation before the shell is cached', async () => {
    const cache = new MemoryCache();
    const fetch = mock(() => Promise.resolve(basicResponse('page')));
    const response = await respond(navigation(`${ORIGIN}/app/`), {
      cache,
      fetch,
      appShellUrl: SHELL_URL,
    });
    expect(await response.text()).toBe('page');
  });

  test('does not keep failed or opaque responses', async () => {
    const cache = new MemoryCache();
    const missing = mock(() => Promise.resolve(basicResponse('gone', 404)));
    await respond(new Request(`${ORIGIN}/app/missing.png`), {
      cache,
      fetch: missing,
      appShellUrl: SHELL_URL,
    });
    const opaque = mock(() => Promise.resolve(responseOfType('opaque', '')));
    await respond(new Request(`${ORIGIN}/app/other.png`), {
      cache,
      fetch: opaque,
      appShellUrl: SHELL_URL,
    });
    expect(cache.entries.size).toBe(0);
  });
});
