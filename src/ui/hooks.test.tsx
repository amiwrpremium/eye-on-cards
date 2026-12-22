import { act, fireEvent, render, renderHook } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';
import type { JSX } from 'preact';

import { ManualScheduler } from '../../test/support/fakes.ts';
import { useDocumentTitle, useFocusOnMount, useKeyDown, useNow } from './hooks.ts';
import { ServicesContext, useServices } from './services.tsx';

describe('useDocumentTitle', () => {
  test('names the page and the app', () => {
    const { rerender } = renderHook<undefined, { title: string | null }>(
      ({ title }) => {
        useDocumentTitle(title);
      },
      { initialProps: { title: 'Settings' } },
    );
    expect(document.title).toBe('Settings · Eye on Cards');
    rerender({ title: null });
    expect(document.title).toBe('Eye on Cards');
  });
});

function Heading(): JSX.Element {
  const ref = useFocusOnMount<HTMLHeadingElement>();
  return (
    <h1 ref={ref} tabIndex={-1}>
      Title
    </h1>
  );
}

describe('useFocusOnMount', () => {
  test('focuses the element when it mounts', () => {
    const { getByRole } = render(<Heading />);
    expect(document.activeElement).toBe(getByRole('heading'));
  });
});

describe('useKeyDown', () => {
  test('calls the latest handler while active', async () => {
    const first = mock();
    const second = mock();
    const { rerender, unmount } = renderHook(
      ({ handler, isActive }: { handler: (event: KeyboardEvent) => void; isActive: boolean }) => {
        useKeyDown(handler, isActive);
      },
      { initialProps: { handler: first, isActive: true } },
    );
    await act(() => {
      rerender({ handler: second, isActive: true });
    });
    fireEvent.keyDown(document, { key: '1' });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    await act(() => {
      rerender({ handler: second, isActive: false });
    });
    fireEvent.keyDown(document, { key: '1' });
    expect(second).toHaveBeenCalledTimes(1);
    await act(() => {
      unmount();
    });
  });

  test('is active by default and stops on unmount', async () => {
    const handler = mock();
    const { unmount } = renderHook(() => {
      useKeyDown(handler);
    });
    fireEvent.keyDown(document, { key: 'Escape' });
    // Preact runs effect cleanups after paint; act flushes them.
    await act(() => {
      unmount();
    });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('useNow', () => {
  test('ticks while active and stops when inactive', async () => {
    const scheduler = new ManualScheduler();
    const { result, rerender, unmount } = renderHook(
      ({ isActive }: { isActive: boolean }) => useNow(scheduler, 250, isActive),
      { initialProps: { isActive: true } },
    );
    expect(result.current).toBe(0);
    await act(() => {
      scheduler.advance(250);
    });
    expect(result.current).toBe(250);

    await act(() => {
      rerender({ isActive: false });
    });
    expect(scheduler.pending).toBe(0);
    await act(() => {
      scheduler.advance(1000);
    });
    expect(result.current).toBe(250);
    await act(() => {
      unmount();
    });
  });
});

describe('useServices', () => {
  test('throws outside a provider', () => {
    expect(() => renderHook(() => useServices())).toThrow('inside <ServicesContext.Provider>');
  });

  test('reads the provided services', () => {
    const services = { version: '9' } as never;
    const { result } = renderHook(() => useServices(), {
      wrapper: ({ children }) => (
        <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>
      ),
    });
    expect(result.current).toBe(services);
  });
});
