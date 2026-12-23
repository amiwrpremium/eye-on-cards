import { AxeBuilder } from '@axe-core/playwright';
import { devices, expect, test, type Page } from '@playwright/test';

import {
  TIMING,
  chooseRound,
  dealUntil,
  offeredCards,
  openHome,
  playRound,
  startRound,
} from './support/game.ts';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/** Each rule broken, with every element that breaks it and why, such as the colors and ratio. */
function describeViolations(violations: readonly Violation[]): string[] {
  return violations.map((violation) => {
    const nodes = violation.nodes.map(
      (node) => `  ${node.target.join(' ')}: ${node.failureSummary ?? ''}`,
    );
    return [`${violation.id}: ${violation.help}`, ...nodes].join('\n');
  });
}

const TEXT_FILL_RULE = '*, *::before, *::after { -webkit-text-fill-color: currentcolor; }';

/**
 * axe takes a text's color from -webkit-text-fill-color before color. WebKit
 * on Linux, in iPhone mode, reports that as black for text that inherits its
 * color, though it paints the right one. Declaring the default, currentcolor,
 * on every element makes it report the color on screen; nothing looks any
 * different. It goes in through the CSSOM, which the page's content security
 * policy allows.
 */
async function reportPaintedTextColors(page: Page): Promise<void> {
  await page.evaluate((rule) => {
    if (document.adoptedStyleSheets.some((sheet) => sheet.cssRules[0]?.cssText.includes('fill'))) {
      return;
    }
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(rule);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }, TEXT_FILL_RULE);
}

async function expectNoViolations(page: Page): Promise<void> {
  await reportPaintedTextColors(page);
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(describeViolations(results.violations)).toEqual([]);
}

/**
 * axe schedules its work with timers. With the game clock paused, move it
 * forward a millisecond at a time until the scan ends: far less time than
 * any question or feedback lasts.
 */
async function expectNoViolationsWhileTicking(page: Page): Promise<void> {
  await reportPaintedTextColors(page);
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
  expect(describeViolations(results.violations)).toEqual([]);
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

    test.describe('on iPhone', () => {
      test.use({ userAgent: devices['iPhone 15'].userAgent });

      test('Home with the install steps', async ({ page }) => {
        await openHome(page);
        await expect(page.getByRole('region', { name: 'Install Eye on Cards' })).toBeVisible();
        await expectNoViolations(page);
      });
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
      await page.getByRole('button', { name: 'About Speed' }).click();
      await expectNoViolations(page);
    });

    test('Dealing', async ({ page }) => {
      await openHome(page);
      await startRound(page);
      await expectNoViolations(page);
    });

    test('Question and feedback', async ({ page }) => {
      // Two scans that tick the paused clock a millisecond at a time: slow on a busy machine.
      test.slow();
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

    test('Which-card question and feedback', async ({ page }) => {
      // Two scans that tick the paused clock a millisecond at a time: slow on a busy machine.
      test.slow();
      await openHome(page, { clock: true });
      await chooseRound(page, 2, 'Normal', 'Mixed');
      await startRound(page);
      await dealUntil(page, 'unplayed');
      await expectNoViolationsWhileTicking(page);
      const [first = ''] = await offeredCards(page);
      await page.getByRole('button', { name: first, exact: true }).click();
      await expectNoViolationsWhileTicking(page);
    });

    test('Results', async ({ page }) => {
      // A whole round is a few hundred clock steps; slower engines need the extra time.
      test.slow();
      await openHome(page, { clock: true });
      await chooseRound(page, 1, 'Fast', 'Mixed');
      await startRound(page);
      await playRound(page, { answerRight: (question) => question % 3 !== 0 });
      await expect(page.getByRole('heading', { name: 'Results' })).toBeFocused();
      await expectNoViolationsWhileTicking(page);
      await page.getByRole('button', { name: 'How scores work' }).click();
      await expect(page.getByRole('dialog', { name: 'How scores work' })).toBeVisible();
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
