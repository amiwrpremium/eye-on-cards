import { describe, expect, test } from 'bun:test';

import { SPEED_OPTIONS } from '../domain/rules.ts';
import {
  configLabel,
  deckLabel,
  formatDuration,
  frequencyHint,
  frequencyLabel,
  questionMixHint,
  questionMixLabel,
  questionsSummary,
  formatSeconds,
  percentLabel,
  skillLabel,
  speedHint,
  speedLabel,
  speedSeconds,
  timesLabel,
} from './format.ts';

describe('format', () => {
  test('decks', () => {
    expect([deckLabel(1), deckLabel(2), deckLabel(3)]).toEqual(['1 deck', '2 decks', '3 decks']);
  });

  test('speed', () => {
    expect(SPEED_OPTIONS.map((speed) => speedLabel(speed))).toEqual([
      'Very slow',
      'Slow',
      'Normal',
      'Fast',
      'Very fast',
    ]);
    expect(SPEED_OPTIONS.map((speed) => speedSeconds(speed))).toEqual([
      '4 s',
      '2.5 s',
      '1.5 s',
      '0.8 s',
      '0.5 s',
    ]);
    expect(speedHint('normal')).toBe('1.5 s per card');
  });

  test('question frequency', () => {
    expect([frequencyLabel('often'), frequencyLabel('normal'), frequencyLabel('rarely')]).toEqual([
      'Often',
      'Normal',
      'Rarely',
    ]);
    expect([frequencyHint('often'), frequencyHint('normal'), frequencyHint('rarely')]).toEqual([
      'every 2–3 cards',
      'every 3–5 cards',
      'every 5–8 cards',
    ]);
    expect(
      questionsSummary({
        decks: 1,
        speed: 'normal',
        firstQuestion: 12,
        frequency: 'rarely',
        questionMix: 'counts',
      }),
    ).toBe('First question after 12 cards, then every 5–8 cards');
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
        speed: 'normal',
        firstQuestion: 8,
        frequency: 'often',
        questionMix: 'mixed',
      }),
    ).toBe('Mixed questions, the first after 8 cards, then every 2–3 cards');
  });

  test('round config', () => {
    expect(
      configLabel({
        decks: 2,
        speed: 'fast',
        firstQuestion: 8,
        frequency: 'normal',
        questionMix: 'counts',
      }),
    ).toBe('2 decks · Fast');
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

  test('skill', () => {
    expect([skillLabel(47), skillLabel(0), skillLabel(-12)]).toEqual(['47%', '0%', '−12%']);
  });

  test('percent', () => {
    expect(percentLabel(84)).toBe('84%');
    expect(percentLabel(null)).toBe('—');
  });
});
