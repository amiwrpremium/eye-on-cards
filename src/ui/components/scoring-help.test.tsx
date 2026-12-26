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
      'on a count, 1 in 2 with 1 deck, 1 in 3 with 2 decks and so on, up to 1 in 9 with 8 decks; on a which-card question, 1 in 4.',
    );
  });

  test('uses the default answer time and the recent-card rule', () => {
    render(<ScoringHelp />);
    expect(
      screen.getByText(
        /No answer within the answer time \(5 seconds unless you change it\) counts as wrong/,
      ),
    ).toBeDefined();
    expect(screen.getByText('Questions where the answer time ran out.')).toBeDefined();
    expect(screen.getByText(/never about the last 2 cards dealt/)).toBeDefined();
  });

  test("names a round's own answer time", () => {
    render(<ScoringHelp answerMs={3000} />);
    expect(screen.getByText(/No answer within 3 seconds counts as wrong/)).toBeDefined();
    expect(screen.getByText('Questions where the 3 seconds ran out.')).toBeDefined();
  });
});
