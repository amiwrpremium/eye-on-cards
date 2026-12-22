import { describe, expect, test } from 'bun:test';

import {
  configLabel,
  deckLabel,
  formatDuration,
  formatSeconds,
  percentLabel,
  speedHint,
  speedLabel,
  timesLabel,
} from './format.ts';

describe('format', () => {
  test('decks', () => {
    expect([deckLabel(1), deckLabel(2), deckLabel(3)]).toEqual(['1 deck', '2 decks', '3 decks']);
  });

  test('speed', () => {
    expect([speedLabel('slow'), speedLabel('normal'), speedLabel('fast')]).toEqual([
      'Slow',
      'Normal',
      'Fast',
    ]);
    expect([speedHint('slow'), speedHint('normal'), speedHint('fast')]).toEqual([
      '2.5 s per card',
      '1.5 s per card',
      '0.8 s per card',
    ]);
  });

  test('round config', () => {
    expect(configLabel({ decks: 2, speed: 'fast', firstQuestion: 8, frequency: 'normal' })).toBe(
      '2 decks · Fast',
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

  test('durations in words', () => {
    expect([formatDuration(5000), formatDuration(1000), formatDuration(2500)]).toEqual([
      '5 seconds',
      '1 second',
      '3 seconds',
    ]);
  });

  test('times', () => {
    expect([timesLabel(0), timesLabel(1), timesLabel(2)]).toEqual(['0 times', '1 time', '2 times']);
  });

  test('percent', () => {
    expect(percentLabel(84)).toBe('84%');
    expect(percentLabel(null)).toBe('—');
  });
});
