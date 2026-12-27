import { fireEvent, render, screen, within } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { HomeScreen, type HomeScreenProps } from './home-screen.tsx';

function renderHome(overrides: Partial<HomeScreenProps> = {}): HomeScreenProps {
  const props: HomeScreenProps = {
    round: {
      decks: 1,
      depth: 100,
      cardMs: 1500,
      answerMs: 5000,
      firstQuestion: 8,
      minGap: 3,
      maxGap: 5,
      questionMix: 'counts',
    },
    bestScores: { '1-1500-8-3-5-counts-5000-100': 84 },
    theme: 'light',
    onEditRules: mock(),
    onToggleTheme: mock(),
    onStart: mock(),
    onOpenSettings: mock(),
    onOpenHowTo: mock(),
    ...overrides,
  };
  render(<HomeScreen {...props} />);
  return props;
}

describe('HomeScreen', () => {
  test('introduces the game and focuses the heading', () => {
    renderHome();
    const heading = screen.getByRole('heading', { level: 1, name: 'Remember every card played.' });
    expect(document.activeElement).toBe(heading);
    expect(document.title).toBe('Eye on Cards');
  });

  test('sums up the round rules with their best score on the same panel', () => {
    renderHome();
    const rules = screen.getByRole('region', { name: 'Round rules' });
    expect(rules.textContent).toContain('1 deck · Normal · 1.5 s per card');
    expect(rules.textContent).toContain(
      'First question after 8 cards, then every 3–5 cards · 5 s to answer',
    );
    expect(within(rules).getByText('Best score')).toBeDefined();
    expect(within(rules).getByText('84%')).toBeDefined();
  });

  test('shows a dash when there is no best score yet for these rules', () => {
    renderHome({
      round: {
        decks: 4,
        depth: 100,
        cardMs: 800,
        answerMs: 5000,
        firstQuestion: 16,
        minGap: 2,
        maxGap: 3,
        questionMix: 'mixed',
      },
    });
    const rules = screen.getByRole('region', { name: 'Round rules' });
    expect(within(rules).getByText('—')).toBeDefined();
    expect(rules.textContent).toContain('4 decks · Fast · 0.8 s per card');
    expect(rules.textContent).toContain(
      'Mixed questions, the first after 16 cards, then every 2–3 cards',
    );
  });

  test('opens the rules in Settings', () => {
    const props = renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Change round rules' }));
    expect(props.onEditRules).toHaveBeenCalledTimes(1);
  });

  test('starts a round, opens settings and how to play', () => {
    const props = renderHome();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    expect(props.onStart).toHaveBeenCalledTimes(1);
    expect(props.onOpenSettings).toHaveBeenCalledTimes(1);
    expect(props.onOpenHowTo).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['light', 'Switch to dark theme'],
    ['dark', 'Switch to light theme'],
  ] as const)('in the %s theme offers the other one', (theme, label) => {
    const props = renderHome({ theme });
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(props.onToggleTheme).toHaveBeenCalledTimes(1);
  });

  test('offers to install when the browser allows it', () => {
    const offer = { kind: 'prompt', onInstall: mock(), onDismiss: mock() } as const;
    renderHome({ installOffer: offer });
    expect(screen.getByRole('region', { name: 'Install Eye on Cards' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(offer.onInstall).toHaveBeenCalledTimes(1);
    expect(offer.onDismiss).toHaveBeenCalledTimes(1);
  });

  test('shows the Share menu steps where the browser has no Install button', () => {
    const offer = { kind: 'manual', onDismiss: mock() } as const;
    renderHome({ installOffer: offer });
    const card = screen.getByRole('region', { name: 'Install Eye on Cards' });
    expect(card.textContent).toContain('Share, then Add to Home Screen.');
    expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(offer.onDismiss).toHaveBeenCalledTimes(1);
  });

  test('hides the install card otherwise', () => {
    renderHome();
    expect(screen.queryByRole('region', { name: 'Install Eye on Cards' })).toBeNull();
  });
});
