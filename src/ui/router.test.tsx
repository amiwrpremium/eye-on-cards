import { act, renderHook } from '@testing-library/preact';
import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { parseRoute, routeHash, useRouter } from './router.ts';

afterEach(() => {
  history.replaceState(null, '', '#/');
});

describe('routes', () => {
  test.each([
    ['', 'home'],
    ['#/', 'home'],
    ['#/settings', 'settings'],
    ['#how-to', 'how-to'],
    ['#/results', 'results'],
    ['#/nowhere', 'home'],
  ] as const)('%p is %s', (hash, route) => {
    expect(parseRoute(hash)).toBe(route);
  });

  test('builds hashes', () => {
    expect(routeHash('home')).toBe('#/');
    expect(routeHash('play')).toBe('#/play');
  });
});

describe('useRouter', () => {
  test('starts from the current hash', () => {
    history.replaceState(null, '', '#/settings');
    const { result } = renderHook(() => useRouter());
    expect(result.current.route).toBe('settings');
  });

  test('pushes and replaces history entries', async () => {
    const { result } = renderHook(() => useRouter());
    await act(() => {
      result.current.navigate('play');
    });
    expect(result.current.route).toBe('play');
    expect(location.hash).toBe('#/play');
    expect(history.state).toEqual({ depth: 1 });

    await act(() => {
      result.current.navigate('results', { replace: true });
    });
    expect(location.hash).toBe('#/results');
    expect(history.state).toEqual({ depth: 1 });
  });

  test('follows the browser back and forward buttons', async () => {
    const { result } = renderHook(() => useRouter());
    await act(() => {
      history.replaceState(null, '', '#/how-to');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current.route).toBe('how-to');
  });

  test('goes back inside the app when it can', async () => {
    const back = spyOn(history, 'back').mockImplementation(() => {
      // The test checks the call only.
    });
    const { result } = renderHook(() => useRouter());
    await act(() => {
      result.current.navigate('settings');
    });
    await act(() => {
      result.current.back('home');
    });
    expect(back).toHaveBeenCalledTimes(1);
    back.mockRestore();
  });

  test('falls back to a route when Back would leave the app', async () => {
    history.replaceState(null, '', '#/settings');
    const { result } = renderHook(() => useRouter());
    await act(() => {
      result.current.back('home');
    });
    expect(result.current.route).toBe('home');
    expect(location.hash).toBe('#/');
  });

  test('stops listening after unmount', () => {
    const { result, unmount } = renderHook(() => useRouter());
    unmount();
    history.replaceState(null, '', '#/settings');
    dispatchEvent(new PopStateEvent('popstate'));
    expect(result.current.route).toBe('home');
  });
});
