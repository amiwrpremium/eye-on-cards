import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { HowToScreen } from './how-to-screen.tsx';

describe('HowToScreen', () => {
  test('explains the three steps', () => {
    render(<HowToScreen onBack={mock()} />);
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { level: 1, name: 'How to play' }),
    );
    expect(document.title).toBe('How to play · Eye on Cards');
    const steps = screen.getAllByRole('listitem');
    expect(steps.map((step) => step.querySelector('h2')?.textContent)).toEqual([
      'Watch the cards',
      'Answer the question',
      'Stay in the app',
    ]);
    expect(screen.getByText(/You have 5 seconds/)).toBeDefined();
    expect(screen.getByText(/not gambling advice/)).toBeDefined();
  });

  test('goes back with the back button or Got it', () => {
    const onBack = mock();
    render(<HowToScreen onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(onBack).toHaveBeenCalledTimes(2);
  });
});
