import type {
  Cancel,
  Haptics,
  KeyValueStore,
  Scheduler,
  SoundName,
  SoundPlayer,
} from '../../src/application/ports.ts';

interface Timer {
  readonly at: number;
  readonly id: number;
  readonly callback: () => void;
}

/** A scheduler whose clock only moves when the test calls `advance`. */
export class ManualScheduler implements Scheduler {
  private time = 0;
  private nextId = 0;
  private timers: Timer[] = [];

  now(): number {
    return this.time;
  }

  after(ms: number, callback: () => void): Cancel {
    const timer = { at: this.time + ms, id: this.nextId, callback };
    this.nextId += 1;
    this.timers.push(timer);
    return () => {
      this.timers = this.timers.filter((pending) => pending !== timer);
    };
  }

  get pending(): number {
    return this.timers.length;
  }

  /** Moves the clock without running timers, like a click handled before a due timer fires. */
  jump(ms: number): void {
    this.time += ms;
  }

  /** Moves the clock forward, running timers in order as they come due. */
  advance(ms: number): void {
    const end = this.time + ms;
    for (;;) {
      const due = this.timers
        .filter((timer) => timer.at <= end)
        .toSorted((a, b) => (a.at === b.at ? a.id - b.id : a.at - b.at))[0];
      if (due === undefined) {
        break;
      }
      this.timers = this.timers.filter((timer) => timer !== due);
      this.time = due.at;
      due.callback();
    }
    this.time = end;
  }
}

export class MemoryStore implements KeyValueStore {
  readonly data = new Map<string, string>();

  get(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  set(key: string, value: string): void {
    this.data.set(key, value);
  }

  remove(key: string): void {
    this.data.delete(key);
  }
}

export class RecordingSound implements SoundPlayer {
  readonly played: SoundName[] = [];
  unlocked = 0;

  play(sound: SoundName): void {
    this.played.push(sound);
  }

  unlock(): void {
    this.unlocked += 1;
  }
}

export class RecordingHaptics implements Haptics {
  readonly patterns: (number | readonly number[])[] = [];

  vibrate(pattern: number | readonly number[]): void {
    this.patterns.push(pattern);
  }
}
