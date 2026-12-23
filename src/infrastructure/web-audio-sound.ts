/**
 * Sound effects made with the Web Audio API. Nothing is downloaded: each
 * sound is a few oscillator or noise nodes, so they work offline and stay tiny.
 * @module
 */

import type { SoundName, SoundPlayer } from '../application/ports.ts';
import { mulberry32 } from '../domain/random.ts';

/** The parts of `AudioContext` the synth uses, so tests can pass a fake. */
export type AudioContextLike = Pick<
  AudioContext,
  | 'createBiquadFilter'
  | 'createBuffer'
  | 'createBufferSource'
  | 'createGain'
  | 'createOscillator'
  | 'currentTime'
  | 'destination'
  | 'resume'
  | 'sampleRate'
  | 'state'
>;

export type AudioContextFactory = () => AudioContextLike | null;

export type AudioContextConstructor = new (options?: AudioContextOptions) => AudioContextLike;

function browserAudioContext(): AudioContextConstructor | null {
  return typeof AudioContext === 'function' ? AudioContext : null;
}

/** Makes contexts with the given constructor; `null` means Web Audio is missing. */
export function createAudioContextFactory(
  Constructor: AudioContextConstructor | null = browserAudioContext(),
): AudioContextFactory {
  return () => (Constructor === null ? null : new Constructor({ latencyHint: 'interactive' }));
}

/** Gain can't ramp to exactly 0, so ramps end just above silence. */
const SILENT = 0.0001;
const NOISE_SECONDS = 0.05;

interface Tone {
  readonly type: OscillatorType;
  readonly from: number;
  readonly to: number;
  readonly delay: number;
  readonly duration: number;
  readonly volume: number;
}

function playTone(context: AudioContextLike, tone: Tone): void {
  const start = context.currentTime + tone.delay;
  const end = start + tone.duration;
  const oscillator = context.createOscillator();
  oscillator.type = tone.type;
  oscillator.frequency.setValueAtTime(tone.from, start);
  if (tone.to !== tone.from) {
    oscillator.frequency.exponentialRampToValueAtTime(tone.to, end);
  }
  const gain = context.createGain();
  gain.gain.setValueAtTime(SILENT, start);
  gain.gain.exponentialRampToValueAtTime(tone.volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(SILENT, end);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end + 0.02);
}

/** A short burst of fading noise, like a card sliding across felt. */
function createNoise(context: AudioContextLike): AudioBuffer {
  const length = Math.max(1, Math.floor(context.sampleRate * NOISE_SECONDS));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  const random = mulberry32(1);
  for (let index = 0; index < length; index += 1) {
    const fade = (1 - index / length) ** 2;
    data[index] = (random() * 2 - 1) * fade;
  }
  return buffer;
}

interface Burst {
  /** Seconds from now. */
  readonly delay: number;
  /** Seconds of noise to play; the whole buffer when left out. */
  readonly length?: number;
  readonly frequency: number;
  readonly volume: number;
}

function playBurst(context: AudioContextLike, noise: AudioBuffer, burst: Burst): void {
  const source = context.createBufferSource();
  source.buffer = noise;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = burst.frequency;
  filter.Q.value = 0.9;
  const gain = context.createGain();
  gain.gain.value = burst.volume;
  source.connect(filter).connect(gain).connect(context.destination);
  const when = context.currentTime + burst.delay;
  if (burst.length === undefined) {
    source.start(when);
  } else {
    source.start(when, 0, burst.length);
  }
}

/** One card sliding across felt. */
const DEAL_BURST: Burst = { delay: 0, frequency: 2400, volume: 0.35 };

export const RIFFLE_CLICKS = 28;

/**
 * Cards riffling together: quick clicks that speed up as the halves meet,
 * then a softer, lower sweep as the deck is squared.
 */
export function riffleBursts(): readonly Burst[] {
  const bursts: Burst[] = [];
  let delay = 0;
  for (let click = 0; click < RIFFLE_CLICKS; click += 1) {
    // A little variation in loudness so it doesn't sound like a machine.
    const accent = ((click * 7) % 5) / 4;
    bursts.push({ delay, length: 0.012, frequency: 3200, volume: 0.12 + 0.08 * accent });
    delay += 0.045 - (0.025 * click) / RIFFLE_CLICKS;
  }
  bursts.push({ delay: delay + 0.15, frequency: 1200, volume: 0.25 });
  return bursts;
}

const CORRECT_TONES: readonly Tone[] = [
  { type: 'sine', from: 660, to: 660, delay: 0, duration: 0.09, volume: 0.2 },
  { type: 'sine', from: 990, to: 990, delay: 0.08, duration: 0.14, volume: 0.2 },
];

const WRONG_TONE: Tone = {
  type: 'triangle',
  from: 196,
  to: 130,
  delay: 0,
  duration: 0.28,
  volume: 0.25,
};

export class WebAudioSoundPlayer implements SoundPlayer {
  readonly #createContext: AudioContextFactory;
  #context: AudioContextLike | null = null;
  #noise: AudioBuffer | null = null;

  constructor(createContext: AudioContextFactory = createAudioContextFactory()) {
    this.#createContext = createContext;
  }

  #ensureContext(): AudioContextLike | null {
    if (this.#context === null) {
      try {
        this.#context = this.#createContext();
      } catch {
        this.#context = null;
      }
    }
    return this.#context;
  }

  async #resume(context: AudioContextLike): Promise<void> {
    try {
      await context.resume();
    } catch {
      // The next tap will try again.
    }
  }

  unlock(): void {
    const context = this.#ensureContext();
    if (context?.state === 'suspended') {
      void this.#resume(context);
    }
  }

  play(sound: SoundName): void {
    const context = this.#context;
    if (context?.state !== 'running') {
      return;
    }
    try {
      switch (sound) {
        case 'shuffle': {
          this.#noise ??= createNoise(context);
          for (const burst of riffleBursts()) {
            playBurst(context, this.#noise, burst);
          }
          break;
        }
        case 'deal': {
          this.#noise ??= createNoise(context);
          playBurst(context, this.#noise, DEAL_BURST);
          break;
        }
        case 'correct': {
          for (const tone of CORRECT_TONES) {
            playTone(context, tone);
          }
          break;
        }
        case 'wrong': {
          playTone(context, WRONG_TONE);
          break;
        }
      }
    } catch {
      // Sound is a nice extra. A failing audio device must never break the game.
    }
  }
}
