import { describe, expect, test } from 'bun:test';

import { browserScheduler } from './browser-scheduler.ts';

describe('browserScheduler', () => {
  test('runs a callback after the delay', async () => {
    const ran = await new Promise<boolean>((resolve) => {
      browserScheduler.after(5, () => {
        resolve(true);
      });
    });
    expect(ran).toBe(true);
  });

  test('cancels a pending callback', async () => {
    let hasRun = false;
    const cancel = browserScheduler.after(5, () => {
      hasRun = true;
    });
    cancel();
    await Bun.sleep(20);
    expect(hasRun).toBe(false);
  });

  test('reads a clock that moves forward', async () => {
    const start = browserScheduler.now();
    await Bun.sleep(5);
    expect(browserScheduler.now()).toBeGreaterThan(start);
  });
});
