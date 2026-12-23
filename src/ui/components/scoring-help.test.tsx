import { describe, expect, test } from 'bun:test';
import { render, screen } from '@testing-library/preact';

import { ScoringHelp } from './scoring-help.tsx';

describe('ScoringHelp', () => {
  test('explains every number on the results screen', () => {
    render(<ScoringHelp />);
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    expect(terms).toEqual([
      'Score',
      'Skill',
      'Chance',
      'Best score',
      'Said too few, said too many',
      'Wrong card',
      'No answer',
      'Average answer time',
      'What counts as played',
    ]);
  });

  test('gives the chance of a blind tap for every number of decks', () => {
    render(<ScoringHelp />);
    expect(screen.getByText(/Tapping at random/).textContent).toContain(
      'on a count, 1 in 2 with 1 deck, 1 in 3 with 2 decks, 1 in 4 with 3 decks and 1 in 5 with 4 decks; on a which-card question, 1 in 4.',
    );
  });

  test('uses the real answer time and recent-card rule', () => {
    render(<ScoringHelp />);
    expect(screen.getByText(/No answer within 5 seconds counts as wrong/)).toBeDefined();
    expect(screen.getByText(/never about the last 2 cards dealt/)).toBeDefined();
  });
});
