import { expect, test, type Page } from '@playwright/test';

import { TIMING, openHome, startRound } from './support/game.ts';

/**
 * Swaps the page's AudioContext for one that records what starts playing:
 * "noise" for the dealing sound, "tone" for the answer sounds.
 */
async function recordSounds(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const log: string[] = [];
    Object.assign(globalThis, { soundLog: log });
    const parameter = {
      value: 0,
      setValueAtTime: () => parameter,
      exponentialRampToValueAtTime: () => parameter,
    };
    const node = (): Record<string, unknown> => ({
      connect: (target: unknown) => target,
      gain: parameter,
      frequency: parameter,
      Q: parameter,
    });
    class RecordingAudioContext {
      state = 'suspended';
      currentTime = 0;
      sampleRate = 8000;
      destination = node();

      resume(): Promise<void> {
        this.state = 'running';
        return Promise.resolve();
      }

      createGain(): Record<string, unknown> {
        return node();
      }

      createBiquadFilter(): Record<string, unknown> {
        return node();
      }

      createOscillator(): Record<string, unknown> {
        return {
          ...node(),
          start: () => {
            log.push('tone');
          },
          stop: () => undefined,
        };
      }

      createBufferSource(): Record<string, unknown> {
        return {
          ...node(),
          start: () => {
            log.push('noise');
          },
        };
      }

      createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
        const data = new Float32Array(length);
        return { getChannelData: () => data };
      }
    }
    Object.assign(globalThis, { AudioContext: RecordingAudioContext });
  });
}

async function soundLog(page: Page): Promise<string[]> {
  return page.evaluate(() => (globalThis as unknown as { soundLog: string[] }).soundLog);
}

test.describe('Sound', () => {
  test('plays a sound for every dealt card and for the answer', async ({ page }) => {
    await recordSounds(page);
    await openHome(page, { clock: true });
    await startRound(page);
    expect(await soundLog(page)).toEqual(['noise']);

    await page.clock.runFor(TIMING.display + TIMING.gap);
    expect(await soundLog(page)).toEqual(['noise', 'noise']);

    await page.clock.runFor(TIMING.firstQuestion);
    await page
      .getByRole('button', { name: /^Played/ })
      .first()
      .click();
    const sounds = await soundLog(page);
    expect(sounds).toContain('tone');
  });

  test('stays silent when sound is off', async ({ page }) => {
    await recordSounds(page);
    await openHome(page, { clock: true });
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('switch', { name: 'Sound' }).uncheck();
    await page.getByRole('button', { name: 'Back' }).click();
    await startRound(page);
    await page.clock.runFor(TIMING.firstQuestion);
    expect(await soundLog(page)).toEqual([]);
  });
});
