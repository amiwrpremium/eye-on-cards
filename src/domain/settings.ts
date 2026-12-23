import {
  DEFAULT_ROUND_CONFIG,
  isDeckCount,
  isFirstQuestion,
  isFrequency,
  isQuestionMix,
  isSpeed,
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

function parseRoundConfig(value: unknown): RoundConfig {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_ROUND_CONFIG;
  }
  const { decks, speed, firstQuestion, frequency, questionMix } = value as Record<string, unknown>;
  return {
    decks: isDeckCount(decks) ? decks : DEFAULT_ROUND_CONFIG.decks,
    speed: isSpeed(speed) ? speed : DEFAULT_ROUND_CONFIG.speed,
    firstQuestion: isFirstQuestion(firstQuestion)
      ? firstQuestion
      : DEFAULT_ROUND_CONFIG.firstQuestion,
    frequency: isFrequency(frequency) ? frequency : DEFAULT_ROUND_CONFIG.frequency,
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
