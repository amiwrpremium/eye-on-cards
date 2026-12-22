import { renderHook } from '@testing-library/preact';
import { describe, expect, test } from 'bun:test';

import { ServicesContext, useServices } from './services.tsx';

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
