/**
 * Draws the screenshots in docs/screenshots from the real production build.
 * The shuffle is fixed, so running it again only changes images whose
 * screens changed. Run with `make screenshots`.
 */
import path from 'node:path';

import { devices, expect, test, type Page } from '@playwright/test';

import {
  TIMING,
  answerFromMemory,
  chooseRound,
  dealUntil,
  openHome,
  playRound,
  startRound,
} from './support/game.ts';

const DIRECTORY = path.join(import.meta.dirname, '..', 'docs', 'screenshots');
const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
} as const;

async function capture(page: Page, name: string, { isFullPage = false } = {}): Promise<void> {
  const viewport = page.viewportSize();
  // The stage's lights are fixed to the screen, so a full-page shot would light only its top.
  // Grow the screen to the page for the shot, then put it back.
  const tall =
    isFullPage && viewport !== null
      ? {
          width: viewport.width,
          height: await page.evaluate(() => document.documentElement.scrollHeight),
        }
      : null;
  if (tall !== null) {
    await page.setViewportSize(tall);
  }
  await page.screenshot({
    path: path.join(DIRECTORY, `${name}.png`),
    fullPage: isFullPage,
    // Reduced motion already stops decorative animation; "disabled" would empty the timer bars.
    animations: 'allow',
    caret: 'hide',
  });
  if (tall !== null && viewport !== null) {
    await page.setViewportSize(viewport);
  }
}

/** Replaces the secure generator with a seeded one, for this page only. */
async function useFixedShuffle(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let state = 2026;
    const next = (): number => {
      state = (state + 0x6d_2b_79_f5) >>> 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return (value ^ (value >>> 14)) >>> 0;
    };
    Object.defineProperty(crypto, 'getRandomValues', {
      value: <T extends ArrayBufferView | null>(array: T): T => {
        if (array instanceof Uint32Array) {
          for (let index = 0; index < array.length; index += 1) {
            array[index] = next();
          }
        }
        return array;
      },
    });
  });
}

/** Deals to the first question, remembering the cards; returns the right answer. */
async function dealToFirstQuestion(page: Page): Promise<number> {
  const seen: string[] = [];
  const prompt = page.getByRole('heading', { name: 'How many times has this card been played?' });
  while (!(await prompt.isVisible())) {
    const card = page.locator('.card-slot [role="img"]');
    if ((await card.count()) > 0) {
      seen.push((await card.getAttribute('aria-label')) ?? '');
    }
    await page.clock.runFor(TIMING.display + TIMING.gap);
  }
  const asked = await page.locator('.play__question-card [role="img"]').getAttribute('aria-label');
  return seen.filter((name) => name === asked).length;
}

function playedLabel(count: number): string {
  return count === 1 ? 'Played 1 time' : `Played ${count} times`;
}

test.describe('Phone', () => {
  test.use({ ...PHONE, reducedMotion: 'reduce' });

  test.beforeEach(async ({ page }) => {
    await useFixedShuffle(page);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${colorScheme} theme`, () => {
      test.use({ colorScheme });

      test('home', async ({ page }) => {
        await openHome(page);
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        await capture(page, `phone/${colorScheme}/home`);
      });

      test('question and feedback', async ({ page }) => {
        await openHome(page, { clock: true });
        await startRound(page);
        const truth = await dealToFirstQuestion(page);
        await expect(page.getByText('5 s', { exact: true })).toBeVisible();
        await capture(page, `phone/${colorScheme}/question`);
        // Light shows a right answer, dark a wrong one.
        const answers = { light: truth, dark: 1 - truth };
        await page.getByRole('button', { name: playedLabel(answers[colorScheme]) }).click();
        await expect(page.locator('.banner')).toBeVisible();
        await capture(page, `phone/${colorScheme}/feedback`);
      });
    });
  }

  test('which-card question and feedback', async ({ page }) => {
    await openHome(page, { clock: true });
    await chooseRound(page, 2, 'Normal', 'Mixed');
    await startRound(page);
    const seen = await dealUntil(page, 'most');
    await capture(page, 'phone/light/which-card');
    await page
      .getByRole('button', { name: await answerFromMemory(page, 'most', seen), exact: true })
      .click();
    await expect(page.locator('.banner')).toBeVisible();
    await capture(page, 'phone/light/which-card-feedback');
  });

  test('dealing', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.clock.runFor(3 * (TIMING.display + TIMING.gap));
    await expect(page.locator('.card-slot [role="img"]')).toBeVisible();
    await capture(page, 'phone/light/dealing');
  });

  test('results', async ({ page }) => {
    await openHome(page, { clock: true });
    await chooseRound(page, 1, 'Fast');
    await startRound(page);
    await playRound(page, { answerRight: (question) => question % 5 !== 3, thinkMs: 1700 });
    await expect(page.getByText(/^Skill takes out luck/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Results' })).toBeVisible();
    await capture(page, 'phone/light/results', { isFullPage: true });
    await page.getByRole('button', { name: 'How scores work' }).click();
    await expect(page.getByRole('dialog', { name: 'How scores work' })).toBeVisible();
    await capture(page, 'phone/light/scoring-help');
  });

  test('round stopped', async ({ page }) => {
    await openHome(page, { clock: true });
    await startRound(page);
    await page.clock.runFor(2 * (TIMING.display + TIMING.gap));
    await page.evaluate(() => dispatchEvent(new Event('blur')));
    await expect(page.getByRole('dialog', { name: 'Round stopped' })).toBeVisible();
    await capture(page, 'phone/light/round-stopped');
  });

  test.describe('on iPhone', () => {
    test.use({ userAgent: devices['iPhone 15'].userAgent });

    test('install steps', async ({ page }) => {
      await openHome(page);
      await expect(page.getByRole('region', { name: 'Install Eye on Cards' })).toBeVisible();
      await capture(page, 'phone/light/install-iphone', { isFullPage: true });
    });
  });

  test('how to play', async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: 'How to play' }).click();
    await expect(page.getByRole('heading', { name: 'How to play' })).toBeVisible();
    await capture(page, 'phone/light/how-to-play', { isFullPage: true });
  });

  test('round settings', async ({ page }) => {
    await openHome(page);
    await page.getByRole('button', { name: 'Change round rules' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await capture(page, 'phone/light/settings', { isFullPage: true });
    await page.getByRole('button', { name: 'About Questions' }).click();
    const tip = page.getByText(/between one question and the next/);
    await expect(tip).toBeVisible();
    // The tip opens below its button: centre it, so all of it is on screen however long Settings grows.
    await tip.evaluate((element) => {
      element.scrollIntoView({ block: 'center' });
    });
    await capture(page, 'phone/light/setting-tip');
  });

  test('settings', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await openHome(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('switch', { name: 'Four-color suits' }).check();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await capture(page, 'phone/dark/settings');
  });
});

test.describe('Shuffle', () => {
  test.use({ ...PHONE, reducedMotion: 'no-preference' });

  test('mid-riffle', async ({ page }) => {
    await useFixedShuffle(page);
    await openHome(page, { clock: true });
    await page.getByRole('button', { name: 'Start round' }).click();
    await expect(page.getByText('Shuffling 1 deck…')).toBeVisible();
    // Freeze every card at the same moment of the riffle.
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = 420;
      }
    });
    await capture(page, 'phone/light/shuffle');
  });
});

test.describe('Desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });

  test('question', async ({ page }) => {
    await useFixedShuffle(page);
    await openHome(page, { clock: true });
    await startRound(page);
    await dealToFirstQuestion(page);
    await expect(page.getByText(/Press 0–1 to answer/)).toBeVisible();
    await capture(page, 'desktop/question');
  });
});
