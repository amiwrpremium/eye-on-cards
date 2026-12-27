import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { openHome } from './support/game.ts';

test.describe('Backup', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: 'Settings' }).click();
  });

  test('exports the settings to a dated JSON file', async ({ page }) => {
    await page.getByRole('radio', { name: 'Dark' }).check();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^eye-on-cards-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backup = JSON.parse(await readFile(await download.path(), 'utf8')) as {
      format: string;
      settings: { theme: string };
      bestScores: object;
    };
    expect(backup).toMatchObject({
      format: 'eye-on-cards-backup',
      settings: { theme: 'dark' },
      bestScores: {},
    });
    await expect(page.getByText('Backup file saved')).toBeVisible();
  });

  test('restores settings and best scores from a file after asking', async ({ page }) => {
    const backup = {
      format: 'eye-on-cards-backup',
      version: 1,
      exportedAt: '2026-12-26T12:00:00.000Z',
      settings: { theme: 'dark', round: { decks: 2 } },
      bestScores: { '2-1500-8-3-5-counts-5000-100': 77 },
    };
    await page.locator('input[type="file"]').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    const dialog = page.getByRole('dialog', { name: 'Restore this backup?' });
    await expect(dialog).toContainText('with 1 best score.');
    await dialog.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('Backup restored')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Round rules' })).toContainText('2 decks');
    await expect(page.locator('.home-panel__best')).toContainText('77%');
  });

  test('refuses a file that is not a backup', async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles({
      name: 'notes.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hello":"world"}'),
    });
    await expect(page.getByText("That file isn't an Eye on Cards backup.")).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
