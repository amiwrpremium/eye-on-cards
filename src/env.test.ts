import { describe, expect, test } from 'bun:test';

import { APP_VERSION, IS_SERVICE_WORKER_ENABLED } from './env.ts';

describe('env', () => {
  test('falls back to development values outside a production build', () => {
    expect(APP_VERSION).toBe('dev');
    expect(IS_SERVICE_WORKER_ENABLED).toBe(false);
  });
});
