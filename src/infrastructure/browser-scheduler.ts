import type { Scheduler } from '../application/ports.ts';

/** Real timers. `now` uses the monotonic clock, so changing the system time can't skew it. */
export const browserScheduler: Scheduler = {
  after(ms, callback) {
    const id = setTimeout(callback, ms);
    return () => {
      clearTimeout(id);
    };
  },
  now: () => performance.now(),
};
