/**
 * Backup files: settings and best scores saved to a file the player keeps,
 * to restore later or move to another device. Nothing is ever sent anywhere.
 * @module
 */

import { parseBestScores, type BestScores } from './best-scores.ts';
import { parseSettings, type Settings } from './settings.ts';

/** Marks a file as an Eye on Cards backup. */
const BACKUP_FORMAT = 'eye-on-cards-backup';

/** The backup layout this version writes. A newer one may hold things this version can't read. */
export const BACKUP_VERSION = 1;

export interface Backup {
  readonly settings: Settings;
  readonly bestScores: BestScores;
  /** When the backup was made, if the file says. */
  readonly exportedAt: Date | null;
}

/** Why a file can't be restored. */
export type BackupProblem = 'not-json' | 'not-a-backup' | 'newer-version';

export type BackupResult =
  | { readonly kind: 'backup'; readonly backup: Backup }
  | { readonly kind: 'problem'; readonly problem: BackupProblem };

/** The text of a backup file, readable by people too. */
export function createBackup(
  settings: Settings,
  bestScores: BestScores,
  appVersion: string,
  exportedAt: Date,
): string {
  const file = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    appVersion,
    exportedAt: exportedAt.toISOString(),
    settings,
    bestScores,
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** "eye-on-cards-backup-2026-12-26.json", dated by the device's own calendar. */
export function backupFileName(date: Date): string {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
  return `eye-on-cards-backup-${day}.json`;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function dateFrom(value: unknown): Date | null {
  if (typeof value !== 'string') {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Reads a backup file. Each setting and score is checked the way the app
 * checks its own saved data: a bad one falls back to its default or is dropped.
 */
export function parseBackup(text: string): BackupResult {
  const data = parseJson(text);
  if (data === undefined) {
    return { kind: 'problem', problem: 'not-json' };
  }
  if (typeof data !== 'object' || data === null) {
    return { kind: 'problem', problem: 'not-a-backup' };
  }
  const file = data as Record<string, unknown>;
  if (file['format'] !== BACKUP_FORMAT || !Number.isSafeInteger(file['version'])) {
    return { kind: 'problem', problem: 'not-a-backup' };
  }
  if ((file['version'] as number) > BACKUP_VERSION) {
    return { kind: 'problem', problem: 'newer-version' };
  }
  return {
    kind: 'backup',
    backup: {
      settings: parseSettings(file['settings']),
      bestScores: parseBestScores(file['bestScores']),
      exportedAt: dateFrom(file['exportedAt']),
    },
  };
}
