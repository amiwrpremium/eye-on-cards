/**
 * Hash routes, so the app works from any folder on GitHub Pages and offline
 * without server rewrites.
 * @module
 */

import { useCallback, useEffect, useState } from 'preact/hooks';

export const ROUTES = ['home', 'how-to', 'settings', 'play', 'results'] as const;
export type Route = (typeof ROUTES)[number];

export function routeHash(route: Route): string {
  return route === 'home' ? '#/' : `#/${route}`;
}

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return ROUTES.find((route) => route === name) ?? 'home';
}

interface HistoryState {
  /** How many in-app pages are below this one, so Back knows when it would leave the app. */
  readonly depth: number;
}

function currentDepth(): number {
  // The DOM types declare `history.state` as any; read it as unknown and check its shape.
  // type-coverage:ignore-next-line
  const state: unknown = history.state;
  if (typeof state === 'object' && state !== null && 'depth' in state) {
    return typeof state.depth === 'number' ? state.depth : 0;
  }
  return 0;
}

export interface NavigateOptions {
  /** Replace the current history entry instead of adding one. */
  readonly replace?: boolean;
}

export interface Router {
  readonly route: Route;
  readonly navigate: (route: Route, options?: NavigateOptions) => void;
  /** Goes back within the app, or to `fallback` if Back would leave it. */
  readonly back: (fallback: Route) => void;
}

export function useRouter(): Router {
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash));

  useEffect(() => {
    const sync = (): void => {
      setRoute(parseRoute(location.hash));
    };
    addEventListener('popstate', sync);
    addEventListener('hashchange', sync);
    return () => {
      removeEventListener('popstate', sync);
      removeEventListener('hashchange', sync);
    };
  }, []);

  const navigate = useCallback((next: Route, options: NavigateOptions = {}) => {
    const depth = currentDepth();
    if (options.replace === true) {
      history.replaceState({ depth } satisfies HistoryState, '', routeHash(next));
    } else {
      history.pushState({ depth: depth + 1 } satisfies HistoryState, '', routeHash(next));
    }
    setRoute(next);
  }, []);

  const back = useCallback(
    (fallback: Route) => {
      if (currentDepth() > 0) {
        history.back();
      } else {
        navigate(fallback, { replace: true });
      }
    },
    [navigate],
  );

  return { route, navigate, back };
}
