import { act, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';

import { createTestServices, type TestServices } from '../../test/support/services.ts';
import { STORAGE_KEYS } from '../application/preferences.ts';
import { cardName } from '../domain/cards.ts';
import { mulberry32 } from '../domain/random.ts';
import { startRound } from '../domain/round.ts';
import { DEFAULT_SETTINGS } from '../domain/settings.ts';
import { App } from './app.tsx';
import { ServicesContext } from './services.tsx';

const SEED = 3;

function renderApp(services: TestServices = createTestServices(SEED), hash = '#/'): TestServices {
  history.replaceState(null, '', hash);
  render(
    <ServicesContext.Provider value={services}>
      <App />
    </ServicesContext.Provider>,
  );
  return services;
}

async function advance(services: TestServices, ms: number): Promise<void> {
  await act(() => {
    services.scheduler.advance(ms);
  });
}

/** Plays the round on screen, answering every question correctly. */
async function playPerfectRound(services: TestServices): Promise<void> {
  const settings = services.preferences.loadSettings();
  const expected = startRound(settings.round, mulberry32(SEED));
  for (
    let step = 0;
    step < 5000 && screen.queryByRole('heading', { name: 'Results' }) === null;
    step += 1
  ) {
    if (screen.queryByRole('heading', { name: /How many times/ }) === null) {
      await advance(services, 100);
    } else {
      const dealt = Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'));
      const asked = screen.getByRole('img', { name: /of/ }).getAttribute('aria-label');
      const count = expected.shoe.slice(0, dealt).filter((card) => cardName(card) === asked).length;
      fireEvent.keyDown(document, { key: String(count) });
      fireEvent.keyDown(document, { key: 'Enter' });
    }
  }
}

afterEach(() => {
  mock.restore();
  history.replaceState(null, '', '#/');
});

describe('App', () => {
  test('opens on Home in the light theme by default', () => {
    renderApp();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Remember every card played.' }),
    ).toBeDefined();
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.documentElement.dataset['fourColor']).toBeUndefined();
  });

  test('restores saved settings', () => {
    const services = createTestServices(SEED);
    services.preferences.saveSettings({
      ...DEFAULT_SETTINGS,
      theme: 'dark',
      fourColorSuits: true,
      round: {
        decks: 2,
        depth: 100,
        cardMs: 2500,
        answerMs: 5000,
        firstQuestion: 8,
        minGap: 3,
        maxGap: 5,
        questionMix: 'counts',
      },
    });
    renderApp(services);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.dataset['fourColor']).toBe('');
    expect(screen.getByText(/2 decks · Slow/)).toBeDefined();
  });

  test('follows the system theme until one is chosen', async () => {
    const services = createTestServices(SEED);
    services.setSystemDark(true);
    renderApp(services);
    expect(document.documentElement.dataset['theme']).toBe('dark');
    await act(() => {
      services.setSystemDark(false);
    });
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  test('switches theme from Home and remembers it', () => {
    const services = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(services.preferences.loadSettings().theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(services.preferences.loadSettings().theme).toBe('light');
  });

  test('changes the round rules in Settings and remembers them', () => {
    const services = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Change round rules' }));
    expect(location.hash).toBe('#/settings');
    fireEvent.click(
      within(screen.getByRole('group', { name: /^Decks/ })).getByRole('radio', { name: '3' }),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Slow, 2.5 s per card' }));
    fireEvent.click(screen.getByRole('radio', { name: '16' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Often' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Mixed' }));
    expect(services.preferences.loadSettings().round).toEqual({
      decks: 3,
      depth: 100,
      cardMs: 2500,
      answerMs: 5000,
      firstQuestion: 16,
      minGap: 2,
      maxGap: 3,
      questionMix: 'mixed',
    });
  });

  test('opens How to play and Settings and comes back', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    expect(location.hash).toBe('#/how-to');
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeDefined();
    fireEvent.click(screen.getByRole('switch', { name: /Four-color/ }));
    expect(document.documentElement.dataset['fourColor']).toBe('');
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });

  test('leaves Settings with its back button', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const back = spyOn(history, 'back').mockImplementation(() => {
      // The test checks the call only.
    });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledTimes(1);
  });

  test('goes back with the browser history', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await act(() => {
      history.replaceState({ depth: 0 }, '', '#/');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDefined();
  });

  test('plays a round, shows results and saves the best score', async () => {
    const services = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(services.sound.unlocked).toBe(1);
    expect(location.hash).toBe('#/play');

    await playPerfectRound(services);
    expect(location.hash).toBe('#/results');
    expect(screen.getByText('New best!')).toBeDefined();
    expect(services.preferences.loadBestScores()).toEqual({ '1-1500-8-3-5-counts-5000-100': 100 });

    const back = spyOn(history, 'back').mockImplementation(() => {
      history.replaceState({ depth: 0 }, '', '#/');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    });
    expect(back).toHaveBeenCalledTimes(1);
    expect(screen.getByText('100%')).toBeDefined();
  });

  test('plays again from the results', async () => {
    const services = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    await playPerfectRound(services);
    const unlocked = services.sound.unlocked;
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(location.hash).toBe('#/play');
    expect(screen.getByRole('banner').textContent).toContain('Shuffling');
    expect(services.sound.unlocked).toBe(unlocked + 1);
  });

  test('keeps an earlier best that this round only equals', async () => {
    const services = createTestServices(SEED);
    services.store.set(STORAGE_KEYS.bestScores, JSON.stringify({ '1-1500-8-3-5-counts': 100 }));
    renderApp(services);
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    await playPerfectRound(services);
    expect(screen.getByText('Best 100%')).toBeDefined();
  });

  test('ends a round early with the close button', () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    const back = spyOn(history, 'back').mockImplementation(() => {
      // The test checks the call only.
    });
    fireEvent.click(screen.getByRole('button', { name: 'End round' }));
    expect(back).toHaveBeenCalledTimes(1);
  });

  test('does not start a round again when the player goes Forward after ending one', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    spyOn(history, 'back').mockImplementation(() => {
      history.replaceState({ depth: 0 }, '', '#/');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'End round' }));
    });
    await act(() => {
      history.replaceState({ depth: 1 }, '', '#/play');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(location.hash).toBe('#/');
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDefined();
  });

  test('does not count a stopped round toward best scores', async () => {
    const services = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    await advance(services, 30_000);
    await act(() => {
      dispatchEvent(new Event('blur'));
    });
    spyOn(history, 'back').mockImplementation(() => {
      history.replaceState({ depth: 0 }, '', '#/');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    });
    expect(services.preferences.loadBestScores()).toEqual({});
    expect(screen.getByText('—')).toBeDefined();
  });

  test('starts a fresh round after leaving the app', async () => {
    const services = renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    await advance(services, 0);
    await act(() => {
      dispatchEvent(new Event('blur'));
    });
    fireEvent.click(screen.getByRole('button', { name: 'New round' }));
    expect(screen.getByRole('banner').textContent).toContain('Shuffling');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test.each(['#/play', '#/results'])('sends a reload on %s back to Home', (hash) => {
    renderApp(createTestServices(SEED), hash);
    expect(location.hash).toBe('#/');
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDefined();
  });

  test('offers to install from Home and Settings', async () => {
    const services = renderApp();
    const install = mock(() => Promise.resolve(true));
    await act(() => {
      services.offerInstall(install);
    });
    expect(screen.getByRole('region', { name: 'Install Eye on Cards' })).toBeDefined();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Install' }));
      await Bun.sleep(0);
    });
    expect(install).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('region', { name: 'Install Eye on Cards' })).toBeNull();

    await act(() => {
      services.offerInstall(install);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Install' }));
      await Bun.sleep(0);
    });
    expect(install).toHaveBeenCalledTimes(2);
  });

  test('hides the install card for this visit when dismissed', async () => {
    const services = renderApp();
    await act(() => {
      services.offerInstall(mock(() => Promise.resolve(false)));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('region', { name: 'Install Eye on Cards' })).toBeNull();
  });

  test('explains manual install steps on Home and in Settings where needed', () => {
    renderApp(createTestServices(SEED, 'manual'));
    const card = screen.getByRole('region', { name: 'Install Eye on Cards' });
    expect(card.textContent).toContain('Add to Home Screen');
    expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText(/Add to Home Screen/)).toBeDefined();
  });

  test('hides the manual install steps on Home for this visit when dismissed', () => {
    renderApp(createTestServices(SEED, 'manual'));
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('region', { name: 'Install Eye on Cards' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByText(/Add to Home Screen/)).toBeDefined();
  });

  test('prefers the browser install prompt to manual steps', async () => {
    const services = renderApp(createTestServices(SEED, 'manual'));
    await act(() => {
      services.offerInstall(mock(() => Promise.resolve(true)));
    });
    expect(screen.getByRole('button', { name: 'Install' })).toBeDefined();
  });

  test('shows no install card once installed', () => {
    renderApp(createTestServices(SEED, 'installed'));
    expect(screen.queryByRole('region', { name: 'Install Eye on Cards' })).toBeNull();
  });

  test('offers a waiting update on Home only', async () => {
    const services = renderApp();
    const apply = mock();
    await act(() => {
      services.announceUpdate(apply);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(apply).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });

  test('hides the update message for this visit when dismissed', async () => {
    const services = renderApp();
    await act(() => {
      services.announceUpdate(mock());
    });
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('button', { name: 'Reload' })).toBeNull();
  });

  test('resets best scores from Settings', () => {
    const services = createTestServices(SEED);
    services.preferences.saveBestScores({ '1-1500-8-3-5-counts-5000-100': 80 });
    renderApp(services);
    expect(screen.getByText('80%')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset best scores' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(services.preferences.loadBestScores()).toEqual({});
  });

  test('restores the default settings and keeps the best scores', () => {
    const services = createTestServices(SEED);
    services.preferences.saveBestScores({ '1-1500-8-3-5-counts-5000-100': 80 });
    renderApp(services);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('radio', { name: '3 s to answer' }));
    expect(document.documentElement.dataset['theme']).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Restore default settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(services.preferences.loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(services.preferences.loadBestScores()).toEqual({ '1-1500-8-3-5-counts-5000-100': 80 });
  });

  test('exports the settings and best scores to a dated backup file', () => {
    const services = createTestServices(SEED);
    services.preferences.saveBestScores({ '1-1500-8-3-5-counts-5000-100': 80 });
    renderApp(services);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    expect(services.savedFiles).toHaveLength(1);
    const [saved] = services.savedFiles;
    expect(saved?.name).toMatch(/^eye-on-cards-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(JSON.parse(saved?.text ?? '')).toMatchObject({
      appVersion: '1.2.3',
      settings: { ...DEFAULT_SETTINGS, theme: 'dark' },
      bestScores: { '1-1500-8-3-5-counts-5000-100': 80 },
    });
  });

  test('restores a backup: its settings, and the higher of each best score', async () => {
    const services = createTestServices(SEED);
    services.preferences.saveBestScores({
      '1-1500-8-3-5-counts-5000-100': 80,
      '2-800-8-3-5-counts-5000-100': 60,
    });
    renderApp(services);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const backup = JSON.stringify({
      format: 'eye-on-cards-backup',
      version: 1,
      settings: {
        ...DEFAULT_SETTINGS,
        theme: 'dark',
        round: { ...DEFAULT_SETTINGS.round, decks: 3 },
      },
      bestScores: { '1-1500-8-3-5-counts-5000-100': 95, '2-800-8-3-5-counts-5000-100': 40 },
    });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    fireEvent.change(input ?? document.body, {
      target: { files: [new File([backup], 'backup.json')] },
    });
    await screen.findByRole('dialog', { name: 'Restore this backup?' });
    await act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    });
    expect(services.preferences.loadSettings()).toMatchObject({
      theme: 'dark',
      round: { decks: 3 },
    });
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(services.preferences.loadBestScores()).toEqual({
      '1-1500-8-3-5-counts-5000-100': 95,
      '2-800-8-3-5-counts-5000-100': 60,
    });
    expect(screen.getByRole('group', { name: /^Decks · 3 decks/ })).toBeDefined();
  });
});
