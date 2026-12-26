import { describe, expect, test } from 'bun:test';

import {
  CARD_DISPLAY_MS,
  FREQUENCY_OPTIONS,
  QUESTION_GAPS,
  SPEED_OPTIONS,
  type RoundConfig,
} from '../domain/rules.ts';
import {
  answerTimeHint,
  bestScoreCount,
  configLabel,
  deckHint,
  deckLabel,
  depthHint,
  depthLabel,
  formatDate,
  formatDuration,
  formatSeconds,
  frequencyLabel,
  gapHint,
  percentLabel,
  questionMixHint,
  questionMixLabel,
  questionsSummary,
  roundRulesLabel,
  skillLabel,
  speedHint,
  speedLabel,
  speedName,
  speedSeconds,
  timesLabel,
} from './format.ts';

describe('format', () => {
  test('shoe depth', () => {
    expect(depthLabel(75)).toBe('75%');
    expect(depthHint({ decks: 1, depth: 100 })).toBe('all 52 cards');
    expect(depthHint({ decks: 8, depth: 75 })).toBe('75%, 312 of 416 cards');
  });

  test('answer time', () => {
    expect([answerTimeHint(5000), answerTimeHint(2500)]).toEqual([
      '5 s to answer',
      '2.5 s to answer',
    ]);
  });

  test('decks', () => {
    expect([deckLabel(1), deckLabel(2), deckLabel(3)]).toEqual(['1 deck', '2 decks', '3 decks']);
    expect([deckHint(1), deckHint(8)]).toEqual(['1 deck, 52 cards', '8 decks, 416 cards']);
  });

  test('speed', () => {
    const times = SPEED_OPTIONS.map((speed) => CARD_DISPLAY_MS[speed]);
    expect(SPEED_OPTIONS.map((speed) => speedName(speed))).toEqual([
      'Very fast',
      'Fast',
      'Normal',
      'Slow',
      'Very slow',
    ]);
    expect(times.map((cardMs) => speedLabel(cardMs))).toEqual(
      SPEED_OPTIONS.map((speed) => speedName(speed)),
    );
    expect(times.map((cardMs) => speedSeconds(cardMs))).toEqual([
      '0.5 s',
      '0.8 s',
      '1.5 s',
      '2.5 s',
      '4 s',
    ]);
    expect(speedHint(1500)).toBe('1.5 s per card');
  });

  test('a card time set with the slider', () => {
    expect(speedLabel(1300)).toBe('Custom');
    expect(speedHint(1300)).toBe('1.3 s per card');
  });

  test('question frequency', () => {
    expect([frequencyLabel('often'), frequencyLabel('normal'), frequencyLabel('rarely')]).toEqual([
      'Often',
      'Normal',
      'Rarely',
    ]);
    expect(
      FREQUENCY_OPTIONS.map((frequency) =>
        gapHint({ minGap: QUESTION_GAPS[frequency].min, maxGap: QUESTION_GAPS[frequency].max }),
      ),
    ).toEqual(['every 2–3 cards', 'every 3–5 cards', 'every 5–8 cards']);
    expect(
      questionsSummary({
        decks: 1,
        depth: 100,
        cardMs: 1500,
        answerMs: 5000,
        firstQuestion: 12,
        minGap: 5,
        maxGap: 8,
        questionMix: 'counts',
      }),
    ).toBe('First question after 12 cards, then every 5–8 cards · 5 s to answer');
  });

  test.each([
    [4, 4, 'every 4 cards'],
    [1, 1, 'after every card'],
    [1, 10, 'every 1–10 cards'],
  ])('a gap of %p to %p cards is "%s"', (minGap, maxGap, hint) => {
    expect(gapHint({ minGap, maxGap })).toBe(hint);
  });

  test('question types', () => {
    expect([questionMixLabel('counts'), questionMixLabel('mixed')]).toEqual(['Counts', 'Mixed']);
    expect([questionMixHint('counts'), questionMixHint('mixed')]).toEqual([
      'how many times',
      'how many times, or which of 4 cards',
    ]);
    expect(
      questionsSummary({
        decks: 1,
        depth: 100,
        cardMs: 1500,
        answerMs: 3500,
        firstQuestion: 8,
        minGap: 2,
        maxGap: 3,
        questionMix: 'mixed',
      }),
    ).toBe('Mixed questions, the first after 8 cards, then every 2–3 cards · 3.5 s to answer');
  });

  test('round config', () => {
    const fast: RoundConfig = {
      decks: 2,
      depth: 100,
      cardMs: 800,
      answerMs: 5000,
      firstQuestion: 8,
      minGap: 3,
      maxGap: 5,
      questionMix: 'counts',
    };
    expect(configLabel(fast)).toBe('2 decks · Fast');
    expect(roundRulesLabel(fast)).toBe('2 decks · Fast · 0.8 s per card');
    const custom = { ...fast, cardMs: 1300 };
    expect(configLabel(custom)).toBe('2 decks · 1.3 s per card');
    expect(roundRulesLabel(custom)).toBe('2 decks · 1.3 s per card');
    expect(configLabel({ ...fast, depth: 75 })).toBe('2 decks, 75% dealt · Fast');
    expect(roundRulesLabel({ ...fast, depth: 75 })).toBe(
      '2 decks, 75% dealt · Fast · 0.8 s per card',
    );
  });

  test.each([
    [2100, '2.1 s'],
    [5000, '5 s'],
    [2149, '2.1 s'],
    [0, '0 s'],
  ])('%p ms is %s', (ms, label) => {
    expect(formatSeconds(ms)).toBe(label);
  });

  test('dates', () => {
    expect(formatDate(new Date(2026, 11, 26, 23, 59))).toBe('Dec 26, 2026');
  });

  test('best score counts', () => {
    expect([0, 1, 12].map((count) => bestScoreCount(count))).toEqual([
      'no best scores',
      '1 best score',
      '12 best scores',
    ]);
  });

  test('durations in words', () => {
    expect([5000, 1000, 2500, 3449, 15_000].map((ms) => formatDuration(ms))).toEqual([
      '5 seconds',
      '1 second',
      '2.5 seconds',
      '3.4 seconds',
      '15 seconds',
    ]);
  });

  test('times', () => {
    expect([timesLabel(0), timesLabel(1), timesLabel(2)]).toEqual(['0 times', '1 time', '2 times']);
  });

  test('skill', () => {
    expect([skillLabel(47), skillLabel(0), skillLabel(-12)]).toEqual(['47%', '0%', '−12%']);
  });

  test('percent', () => {
    expect(percentLabel(84)).toBe('84%');
    expect(percentLabel(null)).toBe('—');
  });
});
