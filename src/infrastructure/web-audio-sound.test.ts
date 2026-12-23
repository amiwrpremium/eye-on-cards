import { describe, expect, test } from 'bun:test';

import {
  RIFFLE_CLICKS,
  WebAudioSoundPlayer,
  createAudioContextFactory,
  riffleBursts,
  type AudioContextConstructor,
  type AudioContextLike,
} from './web-audio-sound.ts';

class FakeAudioParameter {
  value = 0;
  readonly events: [string, number, number][] = [];

  setValueAtTime(value: number, time: number): this {
    this.events.push(['set', value, time]);
    return this;
  }

  exponentialRampToValueAtTime(value: number, time: number): this {
    this.events.push(['ramp', value, time]);
    return this;
  }
}

class FakeNode {
  readonly connections: FakeNode[] = [];

  connect<T extends FakeNode>(node: T): T {
    this.connections.push(node);
    return node;
  }
}

class FakeOscillator extends FakeNode {
  type = 'sine';
  readonly frequency = new FakeAudioParameter();
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(time: number): void {
    this.startedAt = time;
  }

  stop(time: number): void {
    this.stoppedAt = time;
  }
}

class FakeGain extends FakeNode {
  readonly gain = new FakeAudioParameter();
}

class FakeFilter extends FakeNode {
  type = 'lowpass';
  readonly frequency = new FakeAudioParameter();
  readonly Q = new FakeAudioParameter();
}

class FakeBufferSource extends FakeNode {
  buffer: unknown = null;
  startedAt: number | null = null;
  playedFor: number | null = null;

  start(time: number, _offset?: number, duration?: number): void {
    this.startedAt = time;
    this.playedFor = duration ?? null;
  }
}

class FakeAudioContext {
  currentTime = 2;
  sampleRate = 1000;
  state: AudioContextState = 'suspended';
  readonly destination = new FakeNode();
  readonly nodes: FakeNode[] = [];
  buffersCreated = 0;
  resumeCalls = 0;
  failResume = false;
  failNodes = false;

  #add<T extends FakeNode>(node: T): T {
    if (this.failNodes) {
      throw new Error('audio device lost');
    }
    this.nodes.push(node);
    return node;
  }

  resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.failResume) {
      return Promise.reject(new Error('blocked'));
    }
    this.state = 'running';
    return Promise.resolve();
  }

  createOscillator(): FakeOscillator {
    return this.#add(new FakeOscillator());
  }

  createGain(): FakeGain {
    return this.#add(new FakeGain());
  }

  createBiquadFilter(): FakeFilter {
    return this.#add(new FakeFilter());
  }

  createBufferSource(): FakeBufferSource {
    return this.#add(new FakeBufferSource());
  }

  createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
    this.buffersCreated += 1;
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
}

function setup(): { player: WebAudioSoundPlayer; context: FakeAudioContext } {
  const context = new FakeAudioContext();
  const player = new WebAudioSoundPlayer(() => context as unknown as AudioContextLike);
  return { player, context };
}

function oscillators(context: FakeAudioContext): FakeOscillator[] {
  return context.nodes.filter((node) => node instanceof FakeOscillator);
}

describe('WebAudioSoundPlayer', () => {
  test('stays silent until unlocked by a tap', () => {
    const { player, context } = setup();
    player.play('deal');
    expect(context.nodes).toEqual([]);
  });

  test('resumes a suspended context on unlock', async () => {
    const { player, context } = setup();
    player.unlock();
    await Promise.resolve();
    expect(context.resumeCalls).toBe(1);
    expect(context.state).toBe('running');
    player.unlock();
    expect(context.resumeCalls).toBe(1);
  });

  test('deals with a short filtered noise burst, made once and reused', async () => {
    const { player, context } = setup();
    player.unlock();
    await Promise.resolve();
    player.play('deal');
    player.play('deal');
    expect(context.buffersCreated).toBe(1);
    const sources = context.nodes.filter((node) => node instanceof FakeBufferSource);
    expect(sources).toHaveLength(2);
    expect(sources[0]?.startedAt).toBe(2);
    const filter = context.nodes.find((node) => node instanceof FakeFilter);
    expect(filter?.type).toBe('bandpass');
    expect(filter?.frequency.value).toBe(2400);
  });

  test('riffles for a shuffle: quick clicks speeding up, then a sweep', async () => {
    const { player, context } = setup();
    player.unlock();
    await Promise.resolve();
    player.play('shuffle');
    const sources = context.nodes.filter((node) => node instanceof FakeBufferSource);
    expect(sources).toHaveLength(RIFFLE_CLICKS + 1);
    for (const click of sources.slice(0, RIFFLE_CLICKS)) {
      expect(click.playedFor).toBeCloseTo(0.012);
    }
    expect(sources.at(-1)?.playedFor).toBeNull();
    const starts = sources.map((source) => source.startedAt ?? 0);
    expect(starts).toEqual(starts.toSorted((a, b) => a - b));
    expect(context.buffersCreated).toBe(1);
  });

  test('riffle clicks get closer together', () => {
    const delays = riffleBursts().map((burst) => burst.delay);
    const firstGap = delays[1]! - delays[0]!;
    const lastClickGap = delays[RIFFLE_CLICKS - 1]! - delays[RIFFLE_CLICKS - 2]!;
    expect(lastClickGap).toBeLessThan(firstGap);
  });

  test('plays two rising notes for a right answer', async () => {
    const { player, context } = setup();
    player.unlock();
    await Promise.resolve();
    player.play('correct');
    const notes = oscillators(context);
    expect(notes.map((note) => note.frequency.events[0]?.[1])).toEqual([660, 990]);
    expect(notes[1]?.startedAt).toBeCloseTo(2.08);
    expect(notes.every((note) => note.frequency.events.length === 1)).toBe(true);
  });

  test('plays a falling low note for a wrong answer', async () => {
    const { player, context } = setup();
    player.unlock();
    await Promise.resolve();
    player.play('wrong');
    const [note] = oscillators(context);
    expect(note?.type).toBe('triangle');
    const [set, ramp] = note?.frequency.events ?? [];
    expect(set).toEqual(['set', 196, 2]);
    expect(ramp?.slice(0, 2)).toEqual(['ramp', 130]);
    expect(ramp?.[2]).toBeCloseTo(2.28);
    expect(note?.stoppedAt).toBeCloseTo(2.3);
  });

  test('keeps quiet while the context is not running', async () => {
    const { player, context } = setup();
    context.failResume = true;
    player.unlock();
    await Promise.resolve();
    player.play('wrong');
    expect(context.nodes).toEqual([]);
  });

  test('never throws when the audio device fails', async () => {
    const { player, context } = setup();
    player.unlock();
    await Promise.resolve();
    context.failNodes = true;
    expect(() => {
      player.play('correct');
    }).not.toThrow();
  });

  test('does nothing where Web Audio is missing', () => {
    const player = new WebAudioSoundPlayer(() => null);
    player.unlock();
    expect(() => {
      player.play('deal');
    }).not.toThrow();
  });

  test('does nothing when creating the context throws', () => {
    const player = new WebAudioSoundPlayer(() => {
      throw new Error('too many contexts');
    });
    player.unlock();
    expect(() => {
      player.play('deal');
    }).not.toThrow();
  });
});

describe('createAudioContextFactory', () => {
  test('returns null without Web Audio', () => {
    expect(createAudioContextFactory(null)()).toBeNull();
  });

  test('uses the browser AudioContext when there is one', () => {
    expect(typeof createAudioContextFactory()).toBe('function');
  });

  test('creates a low-latency context', () => {
    const options: unknown[] = [];
    class RecordingContext {
      readonly options: unknown;

      constructor(contextOptions: unknown) {
        this.options = contextOptions;
        options.push(contextOptions);
      }
    }
    const create = createAudioContextFactory(
      RecordingContext as unknown as AudioContextConstructor,
    );
    expect(create()).toBeInstanceOf(RecordingContext);
    expect(options).toEqual([{ latencyHint: 'interactive' }]);
  });
});
