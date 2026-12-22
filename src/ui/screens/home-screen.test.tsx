import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { HomeScreen, type HomeScreenProps } from './home-screen.tsx';

function renderHome(overrides: Partial<HomeScreenProps> = {}): HomeScreenProps {
  const props: HomeScreenProps = {
    round: { decks: 1, speed: 'normal', firstQuestion: 8, frequency: 'normal' },
    bestScores: { '1-normal-8-normal': 84 },
    theme: 'light',
    onRoundChange: mock(),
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

  test('shows the best score for the chosen decks and speed', () => {
    renderHome();
    expect(screen.getByText('1 deck · Normal')).toBeDefined();
    expect(screen.getByText('84%')).toBeDefined();
  });

  test('shows a dash when there is no best score yet', () => {
    renderHome({ round: { decks: 3, speed: 'fast', firstQuestion: 8, frequency: 'normal' } });
    expect(screen.getByText('—')).toBeDefined();
  });

  test('changes decks and speed', () => {
    const props = renderHome();
    fireEvent.click(screen.getByRole('radio', { name: '2' }));
    expect(props.onRoundChange).toHaveBeenCalledWith({
      decks: 2,
      speed: 'normal',
      firstQuestion: 8,
      frequency: 'normal',
    });
    fireEvent.click(screen.getByRole('radio', { name: /Fast/ }));
    expect(props.onRoundChange).toHaveBeenCalledWith({
      decks: 1,
      speed: 'fast',
      firstQuestion: 8,
      frequency: 'normal',
    });
    expect(screen.getByRole('group', { name: 'Speed · 1.5 s per card' })).toBeDefined();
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
    const offer = { onInstall: mock(), onDismiss: mock() };
    renderHome({ installOffer: offer });
    expect(screen.getByRole('region', { name: 'Install Eye on Cards' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Install' }));
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(offer.onInstall).toHaveBeenCalledTimes(1);
    expect(offer.onDismiss).toHaveBeenCalledTimes(1);
  });

  test('hides the install card otherwise', () => {
    renderHome();
    expect(screen.queryByRole('region')).toBeNull();
  });
});
