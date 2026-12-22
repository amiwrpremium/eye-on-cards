import type { DeckCount, RoundConfig, Speed } from '../domain/rules.ts';
import { CARD_DISPLAY_MS } from '../domain/rules.ts';

const SPEED_LABELS: Readonly<Record<Speed, string>> = {
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
};

export function deckLabel(decks: DeckCount): string {
  return decks === 1 ? '1 deck' : `${decks} decks`;
}

export function speedLabel(speed: Speed): string {
  return SPEED_LABELS[speed];
}

/** "1.5 s per card" */
export function speedHint(speed: Speed): string {
  return `${formatSeconds(CARD_DISPLAY_MS[speed])} per card`;
}

/** "2 decks · Fast" */
export function configLabel(config: RoundConfig): string {
  return `${deckLabel(config.decks)} · ${speedLabel(config.speed)}`;
}

/** "2.1 s", "5 s" */
export function formatSeconds(ms: number): string {
  const seconds = Math.round(ms / 100) / 10;
  return `${seconds} s`;
}

/** "5 seconds", "1 second": for sentences, where "5 s" would read oddly. */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000);
  return seconds === 1 ? '1 second' : `${seconds} seconds`;
}

/** "0 times", "1 time", "2 times" */
export function timesLabel(count: number): string {
  return count === 1 ? '1 time' : `${count} times`;
}

/** "84%", or a dash when there is no score yet. */
export function percentLabel(percent: number | null): string {
  return percent === null ? '—' : `${percent}%`;
}
