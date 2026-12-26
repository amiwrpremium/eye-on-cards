import { fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';

import { createBackup } from '../../domain/backup.ts';
import { DEFAULT_SETTINGS } from '../../domain/settings.ts';
import { BackupControls } from './backup-controls.tsx';

const SETTINGS = { ...DEFAULT_SETTINGS, theme: 'dark' } as const;
const SCORES = { '1-1500-8-3-5-counts-5000-100': 90 } as const;
const GOOD = createBackup(SETTINGS, SCORES, '0.2.0', new Date(2026, 11, 26, 12));

afterEach(() => {
  mock.restore();
});

function setup(): {
  onExport: ReturnType<typeof mock>;
  onImport: ReturnType<typeof mock>;
  input: HTMLInputElement;
} {
  const onExport = mock();
  const onImport = mock();
  render(<BackupControls onExport={onExport} onImport={onImport} />);
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (input === null) {
    throw new Error('no file input');
  }
  return { onExport, onImport, input };
}

function choose(input: HTMLInputElement, text: string): void {
  fireEvent.change(input, { target: { files: [new File([text], 'backup.json')] } });
}

describe('BackupControls', () => {
  test('exports and says so', () => {
    const { onExport } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(onExport).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('Backup file saved');
  });

  test('opens the file picker for Import, which only offers JSON files', () => {
    const { input } = setup();
    const picked = spyOn(input, 'click').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(picked).toHaveBeenCalledTimes(1);
    expect(input.accept).toBe('.json,application/json');
    expect(input.hidden).toBe(true);
  });

  test('shows what a backup holds and restores it once confirmed', async () => {
    const { onImport, input } = setup();
    choose(input, GOOD);
    const dialog = await screen.findByRole('dialog', { name: 'Restore this backup?' });
    expect(dialog.textContent).toContain('Saved Dec 26, 2026, with 1 best score.');
    expect(dialog.textContent).toContain('keeping the higher one for each set of rules');
    expect(input.value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(onImport).toHaveBeenCalledWith({
      settings: SETTINGS,
      bestScores: SCORES,
      exportedAt: new Date(2026, 11, 26, 12),
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Backup restored');
  });

  test('changes nothing when the restore is cancelled, by button or with Escape', async () => {
    const { onImport, input } = setup();
    choose(input, GOOD);
    await screen.findByRole('dialog', { name: 'Restore this backup?' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    choose(input, GOOD);
    const dialog = await screen.findByRole('dialog', { name: 'Restore this backup?' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onImport).not.toHaveBeenCalled();
  });

  test('describes a backup with no date by its best scores alone', async () => {
    const { input } = setup();
    choose(input, JSON.stringify({ format: 'eye-on-cards-backup', version: 1 }));
    const dialog = await screen.findByRole('dialog', { name: 'Restore this backup?' });
    expect(dialog.textContent).toContain('It has no best scores.');
  });

  test.each([
    [
      'a file that is not JSON',
      'hello',
      "That file couldn't be read. Choose a file saved with Export.",
    ],
    [
      'another app’s file',
      '{"format":"other","version":1}',
      "That file isn't an Eye on Cards backup.",
    ],
    [
      'a backup from a newer app',
      '{"format":"eye-on-cards-backup","version":99}',
      'That backup is from a newer version of Eye on Cards. Update the app, then try again.',
    ],
  ])('refuses %s and says why', async (_, text, message) => {
    const { onImport, input } = setup();
    choose(input, text);
    const status = await screen.findByRole('status');
    expect(status.textContent).toBe(message);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onImport).not.toHaveBeenCalled();
  });

  test('does nothing when the picker closes without a file', async () => {
    const { input } = setup();
    fireEvent.change(input, { target: { files: [] } });
    await Promise.resolve();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
