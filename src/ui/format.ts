import type { DeckCount, Frequency, QuestionMix, RoundConfig, Speed } from '../domain/rules.ts';
import { CARD_DISPLAY_MS, QUESTION_GAPS } from '../domain/rules.ts';

const SPEED_LABELS: Readonly<Record<Speed, string>> = {
  verySlow: 'Very slow',
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
  veryFast: 'Very fast',
};

export function deckLabel(decks: DeckCount): string {
  return decks === 1 ? '1 deck' : `${decks} decks`;
}

export function speedLabel(speed: Speed): string {
  return SPEED_LABELS[speed];
}

/** "1.5 s" */
export function speedSeconds(speed: Speed): string {
  return formatSeconds(CARD_DISPLAY_MS[speed]);
}

/** "1.5 s per card" */
export function speedHint(speed: Speed): string {
  return `${speedSeconds(speed)} per card`;
}

const FREQUENCY_LABELS: Readonly<Record<Frequency, string>> = {
  often: 'Often',
  normal: 'Normal',
  rarely: 'Rarely',
};

export function frequencyLabel(frequency: Frequency): string {
  return FREQUENCY_LABELS[frequency];
}

/** "every 3–5 cards" */
export function frequencyHint(frequency: Frequency): string {
  const { min, max } = QUESTION_GAPS[frequency];
  return `every ${min}–${max} cards`;
}

const QUESTION_MIX_LABELS: Readonly<Record<QuestionMix, string>> = {
  counts: 'Counts',
  mixed: 'Mixed',
};

const QUESTION_MIX_HINTS: Readonly<Record<QuestionMix, string>> = {
  counts: 'how many times',
  mixed: 'how many times, or which of 4 cards',
};

export function questionMixLabel(mix: QuestionMix): string {
  return QUESTION_MIX_LABELS[mix];
}

/** "how many times, or which of 4 cards" */
export function questionMixHint(mix: QuestionMix): string {
  return QUESTION_MIX_HINTS[mix];
}

/** "First question after 8 cards, then every 3–5 cards", saying so when questions are mixed. */
export function questionsSummary(config: RoundConfig): string {
  const timing = `after ${config.firstQuestion} cards, then ${frequencyHint(config.frequency)}`;
  return config.questionMix === 'mixed'
    ? `Mixed questions, the first ${timing}`
    : `First question ${timing}`;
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

/** "47%", or "−12%" with a true minus sign when below what blind taps would score. */
export function skillLabel(skill: number): string {
  return skill < 0 ? `−${-skill}%` : `${skill}%`;
}

/** "84%", or a dash when there is no score yet. */
export function percentLabel(percent: number | null): string {
  return percent === null ? '—' : `${percent}%`;
}
