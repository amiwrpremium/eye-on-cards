import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { openHome, startRound } from './support/game.ts';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`Accessibility in the ${scheme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      // Reduced motion: no fade-ins, so contrast is measured on the final colors.
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await openHome(page);
    });

    test('Home', async ({ page }) => {
      await expectNoViolations(page);
    });

    test('How to play', async ({ page }) => {
      await page.getByRole('button', { name: 'How to play' }).click();
      await expectNoViolations(page);
    });

    test('Settings', async ({ page }) => {
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.getByRole('switch', { name: /Four-color suits/ }).check();
      await expectNoViolations(page);
    });

    test('Dealing', async ({ page }) => {
      await startRound(page);
      await expectNoViolations(page);
    });

    test('Question and feedback', async ({ page }) => {
      await startRound(page);
      await page.clock.runFor(8 * 1500 + 7 * 250);
      await expectNoViolations(page);
      await page
        .getByRole('button', { name: /^Played/ })
        .first()
        .click();
      await expectNoViolations(page);
    });

    test('Round stopped', async ({ page }) => {
      await startRound(page);
      await page.evaluate(() => dispatchEvent(new Event('blur')));
      await expect(page.getByRole('dialog')).toBeVisible();
      await expectNoViolations(page);
    });
  });
}
