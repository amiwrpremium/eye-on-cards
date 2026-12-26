import {
  ANSWER_MS_RANGE,
  CARD_MS_RANGE,
  DEFAULT_ROUND_CONFIG,
  DEPTH_RANGE,
  FIRST_QUESTION_RANGE,
  QUESTION_GAP_RANGE,
  isDeckCount,
  isInRange,
  isQuestionMix,
  type RoundConfig,
} from './rules.ts';

export const THEME_OPTIONS = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEME_OPTIONS)[number];

export interface Settings {
  readonly theme: Theme;
  /** Diamonds blue and clubs green, so all four suits look different. */
  readonly fourColorSuits: boolean;
  readonly sound: boolean;
  /** Vibrate on a wrong answer, where the device supports it. */
  readonly vibrate: boolean;
  /** The round rules picked last time. */
  readonly round: RoundConfig;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  fourColorSuits: false,
  sound: true,
  vibrate: true,
  round: DEFAULT_ROUND_CONFIG,
};

/** The theme actually shown: "system" resolved against the device setting. */
export type ResolvedTheme = 'light' | 'dark';

export function resolveTheme(theme: Theme, isSystemDark: boolean): ResolvedTheme {
  if (theme === 'system') {
    return isSystemDark ? 'dark' : 'light';
  }
  return theme;
}

export function isTheme(value: unknown): value is Theme {
  return THEME_OPTIONS.includes(value as Theme);
}

type FlagName = 'fourColorSuits' | 'sound' | 'vibrate';

function isFlagOn(record: Readonly<Record<string, unknown>>, name: FlagName): boolean {
  const value = record[name];
  return typeof value === 'boolean' ? value : DEFAULT_SETTINGS[name];
}

type Gaps = Pick<RoundConfig, 'minGap' | 'maxGap'>;

/** The fewest and most cards between questions, if both are valid and in order. */
function gapsFrom({ minGap, maxGap }: Readonly<Record<string, unknown>>): Gaps {
  const isValid =
    isInRange(minGap, QUESTION_GAP_RANGE) &&
    isInRange(maxGap, QUESTION_GAP_RANGE) &&
    minGap <= maxGap;
  return isValid
    ? { minGap, maxGap }
    : { minGap: DEFAULT_ROUND_CONFIG.minGap, maxGap: DEFAULT_ROUND_CONFIG.maxGap };
}

function parseRoundConfig(value: unknown): RoundConfig {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_ROUND_CONFIG;
  }
  const record = value as Record<string, unknown>;
  const { decks, depth, cardMs, answerMs, firstQuestion, questionMix } = record;
  return {
    decks: isDeckCount(decks) ? decks : DEFAULT_ROUND_CONFIG.decks,
    depth: isInRange(depth, DEPTH_RANGE) ? depth : DEFAULT_ROUND_CONFIG.depth,
    cardMs: isInRange(cardMs, CARD_MS_RANGE) ? cardMs : DEFAULT_ROUND_CONFIG.cardMs,
    answerMs: isInRange(answerMs, ANSWER_MS_RANGE) ? answerMs : DEFAULT_ROUND_CONFIG.answerMs,
    firstQuestion: isInRange(firstQuestion, FIRST_QUESTION_RANGE)
      ? firstQuestion
      : DEFAULT_ROUND_CONFIG.firstQuestion,
    ...gapsFrom(record),
    questionMix: isQuestionMix(questionMix) ? questionMix : DEFAULT_ROUND_CONFIG.questionMix,
  };
}

/** Reads saved settings. Each missing or invalid field falls back to its default. */
export function parseSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_SETTINGS;
  }
  const record = value as Record<string, unknown>;
  return {
    theme: isTheme(record['theme']) ? record['theme'] : DEFAULT_SETTINGS.theme,
    fourColorSuits: isFlagOn(record, 'fourColorSuits'),
    sound: isFlagOn(record, 'sound'),
    vibrate: isFlagOn(record, 'vibrate'),
    round: parseRoundConfig(record['round']),
  };
}
