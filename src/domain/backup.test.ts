import { describe, expect, test } from 'bun:test';

import { BACKUP_VERSION, backupFileName, createBackup, parseBackup } from './backup.ts';
import { DEFAULT_SETTINGS, type Settings } from './settings.ts';

const SETTINGS: Settings = {
  ...DEFAULT_SETTINGS,
  theme: 'dark',
  round: { ...DEFAULT_SETTINGS.round, decks: 3, depth: 75, answerMs: 3500 },
};
const SCORES = { '3-1500-8-3-5-counts-3500-75': 64, '1-1500-8-3-5-counts-5000-100': 90 } as const;
const MADE_AT = new Date('2026-12-26T10:30:00.000Z');

function file(fields: Record<string, unknown>): string {
  return JSON.stringify({ format: 'eye-on-cards-backup', version: BACKUP_VERSION, ...fields });
}

describe('createBackup', () => {
  test('saves the settings, best scores, app version and date as readable JSON', () => {
    const text = createBackup(SETTINGS, SCORES, '0.2.0', MADE_AT);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).toContain('\n  "settings": {');
    expect(JSON.parse(text)).toEqual({
      format: 'eye-on-cards-backup',
      version: 1,
      appVersion: '0.2.0',
      exportedAt: '2026-12-26T10:30:00.000Z',
      settings: SETTINGS,
      bestScores: SCORES,
    });
  });

  test('reads back exactly what it saved', () => {
    expect(parseBackup(createBackup(SETTINGS, SCORES, '0.2.0', MADE_AT))).toEqual({
      kind: 'backup',
      backup: { settings: SETTINGS, bestScores: SCORES, exportedAt: MADE_AT },
    });
  });
});

describe('backupFileName', () => {
  test('names the file after the day it was made, with two-digit months and days', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe(
      'eye-on-cards-backup-2026-01-05.json',
    );
    expect(backupFileName(new Date(2026, 11, 26))).toBe('eye-on-cards-backup-2026-12-26.json');
  });
});

describe('parseBackup', () => {
  test.each(['', 'not json', '{"format":'])('refuses %p as not JSON', (text) => {
    expect(parseBackup(text)).toEqual({ kind: 'problem', problem: 'not-json' });
  });

  test.each([
    ['null', 'null'],
    ['a number', '42'],
    ['a list', '[]'],
    ['another app’s file', JSON.stringify({ format: 'other', version: 1 })],
    ['a file with no version', JSON.stringify({ format: 'eye-on-cards-backup' })],
    [
      'a file with a broken version',
      JSON.stringify({ format: 'eye-on-cards-backup', version: '1' }),
    ],
  ])('refuses %s as not a backup', (_, text) => {
    expect(parseBackup(text)).toEqual({ kind: 'problem', problem: 'not-a-backup' });
  });

  test('refuses a backup from a newer version of the app', () => {
    expect(parseBackup(file({ version: BACKUP_VERSION + 1 }))).toEqual({
      kind: 'problem',
      problem: 'newer-version',
    });
  });

  test('keeps the good parts of a backup and drops or resets the rest', () => {
    const result = parseBackup(
      file({
        settings: { theme: 'neon', sound: false, round: { decks: 2, depth: 7 } },
        bestScores: {
          '2-1500-8-3-5-counts-5000-100': 80,
          'not-a-key': 99,
          '1-1500-8-3-5-counts': 101,
        },
        exportedAt: 'yesterday',
      }),
    );
    expect(result).toEqual({
      kind: 'backup',
      backup: {
        settings: {
          ...DEFAULT_SETTINGS,
          sound: false,
          round: { ...DEFAULT_SETTINGS.round, decks: 2 },
        },
        bestScores: { '2-1500-8-3-5-counts-5000-100': 80 },
        exportedAt: null,
      },
    });
  });

  test('restores an empty backup to the defaults', () => {
    expect(parseBackup(file({}))).toEqual({
      kind: 'backup',
      backup: { settings: DEFAULT_SETTINGS, bestScores: {}, exportedAt: null },
    });
  });
});
