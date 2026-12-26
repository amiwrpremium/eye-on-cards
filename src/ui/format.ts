import type { Frequency, QuestionMix, RoundConfig, Speed } from '../domain/rules.ts';
import { cardsDealt, shoeSize, speedFor } from '../domain/rules.ts';

const SPEED_LABELS: Readonly<Record<Speed, string>> = {
  verySlow: 'Very slow',
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
  veryFast: 'Very fast',
};

export function deckLabel(decks: number): string {
  return decks === 1 ? '1 deck' : `${decks} decks`;
}

/** "6 decks, 312 cards": how long a round with this many decks is. */
export function deckHint(decks: number): string {
  return `${deckLabel(decks)}, ${shoeSize(decks)} cards`;
}

/** "75%" */
export function depthLabel(depth: number): string {
  return `${depth}%`;
}

/** "all 52 cards", or "75%, 39 of 52 cards" when only part of the shoe is dealt. */
export function depthHint(config: Pick<RoundConfig, 'decks' | 'depth'>): string {
  const total = shoeSize(config.decks);
  return config.depth === 100
    ? `all ${total} cards`
    : `${depthLabel(config.depth)}, ${cardsDealt(config)} of ${total} cards`;
}

/** "5 s to answer" */
export function answerTimeHint(answerMs: number): string {
  return `${formatSeconds(answerMs)} to answer`;
}

/** "Normal", the name of a speed button. */
export function speedName(speed: Speed): string {
  return SPEED_LABELS[speed];
}

/** "Normal", or "Custom" for a card time set with the slider. */
export function speedLabel(cardMs: number): string {
  const speed = speedFor(cardMs);
  return speed === null ? 'Custom' : speedName(speed);
}

/** "1.5 s" */
export function speedSeconds(cardMs: number): string {
  return formatSeconds(cardMs);
}

/** "1.5 s per card" */
export function speedHint(cardMs: number): string {
  return `${speedSeconds(cardMs)} per card`;
}

const FREQUENCY_LABELS: Readonly<Record<Frequency, string>> = {
  often: 'Often',
  normal: 'Normal',
  rarely: 'Rarely',
};

export function frequencyLabel(frequency: Frequency): string {
  return FREQUENCY_LABELS[frequency];
}

/** "every 3–5 cards", "every 4 cards", "after every card" */
export function gapHint({ minGap, maxGap }: Pick<RoundConfig, 'minGap' | 'maxGap'>): string {
  if (minGap !== maxGap) {
    return `every ${minGap}–${maxGap} cards`;
  }
  return minGap === 1 ? 'after every card' : `every ${minGap} cards`;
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

/**
 * "First question after 8 cards, then every 3–5 cards · 5 s to answer",
 * saying so when questions are mixed.
 */
export function questionsSummary(config: RoundConfig): string {
  const timing = `after ${config.firstQuestion} cards, then ${gapHint(config)}`;
  const questions =
    config.questionMix === 'mixed'
      ? `Mixed questions, the first ${timing}`
      : `First question ${timing}`;
  return `${questions} · ${answerTimeHint(config.answerMs)}`;
}

/**
 * "2 decks · Fast", "2 decks · 1.3 s per card" for a card time set with the
 * slider, and "2 decks, 75% dealt · Fast" when only part of the shoe is dealt.
 */
export function configLabel({ decks, depth, cardMs }: RoundConfig): string {
  const speed = speedFor(cardMs) === null ? speedHint(cardMs) : speedLabel(cardMs);
  const shoe = depth === 100 ? deckLabel(decks) : `${deckLabel(decks)}, ${depthLabel(depth)} dealt`;
  return `${shoe} · ${speed}`;
}

/** "2 decks · Fast · 0.8 s per card", or "2 decks · 1.3 s per card" for a custom card time. */
export function roundRulesLabel(config: RoundConfig): string {
  const label = configLabel(config);
  return speedFor(config.cardMs) === null ? label : `${label} · ${speedHint(config.cardMs)}`;
}

/** "2.1 s", "5 s" */
export function formatSeconds(ms: number): string {
  const seconds = Math.round(ms / 100) / 10;
  return `${seconds} s`;
}

/** "5 seconds", "2.5 seconds", "1 second": for sentences, where "5 s" would read oddly. */
export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 100) / 10;
  return seconds === 1 ? '1 second' : `${seconds} seconds`;
}

/** "Dec 26, 2026" */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(date);
}

/** "no best scores", "1 best score", "12 best scores" */
export function bestScoreCount(count: number): string {
  if (count === 0) {
    return 'no best scores';
  }
  return count === 1 ? '1 best score' : `${count} best scores`;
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
