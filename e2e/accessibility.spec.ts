import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { TIMING, openHome, startRound } from './support/game.ts';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
}

/**
 * axe schedules its work with timers. With the game clock paused, move it
 * forward a millisecond at a time until the scan ends: far less time than
 * any question or feedback lasts.
 */
async function expectNoViolationsWhileTicking(page: Page): Promise<void> {
  const progress = { isDone: false };
  const scanning = (async () => {
    try {
      return await new AxeBuilder({ page }).withTags(WCAG).analyze();
    } finally {
      progress.isDone = true;
    }
  })();
  while (!progress.isDone) {
    try {
      await page.clock.runFor(1);
    } catch (error) {
      // axe finishes in a helper tab of its own; a tick can land as that tab closes.
      if (page.isClosed()) {
        throw error;
      }
    }
  }
  const results = await scanning;
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`Accessibility in the ${scheme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      // Reduced motion: no fade-ins, so contrast is measured on the final colors.
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    });

    test('Home', async ({ page }) => {
      await openHome(page);
      await expectNoViolations(page);
    });

    test('How to play', async ({ page }) => {
      await openHome(page);
      await page.getByRole('button', { name: 'How to play' }).click();
      await expectNoViolations(page);
    });

    test('Settings', async ({ page }) => {
      await openHome(page);
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByRole('switch', { name: /Four-color suits/ }).check();
      await expectNoViolations(page);
    });

    test('Dealing', async ({ page }) => {
      await openHome(page);
      await startRound(page);
      await expectNoViolations(page);
    });

    test('Question and feedback', async ({ page }) => {
      await openHome(page, { clock: true });
      await startRound(page);
      await page.clock.runFor(TIMING.firstQuestion);
      await expectNoViolationsWhileTicking(page);
      await page
        .getByRole('button', { name: /^Played/ })
        .first()
        .click();
      await expectNoViolationsWhileTicking(page);
    });

    test('Round stopped', async ({ page }) => {
      await openHome(page);
      await startRound(page);
      await page.evaluate(() => dispatchEvent(new Event('blur')));
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoViolations(page);
    });
  });
}
