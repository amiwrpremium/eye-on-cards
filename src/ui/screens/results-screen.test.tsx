import { act, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';

import type { Card } from '../../domain/cards.ts';
import type { AnswerRecord, RoundState } from '../../domain/round.ts';
import { summarize } from '../../domain/summary.ts';
import { ResultsScreen, type ResultsScreenProps } from './results-screen.tsx';

const SEVEN: Card = { rank: '7', suit: 'hearts' };
const QUEEN: Card = { rank: 'Q', suit: 'spades' };
const TWO: Card = { rank: '2', suit: 'clubs' };
const FIVE: Card = { rank: '5', suit: 'diamonds' };

function entry(position: number, correct: number, given: number | null): AnswerRecord {
  return {
    position,
    question: { kind: 'count', card: position === 2 ? QUEEN : SEVEN, answer: correct },
    given,
    answerMs: given === null ? null : 2000,
  };
}

/** A which-card question with the right card second: the seven, played twice. */
function whichEntry(
  position: number,
  kind: 'most' | 'unplayed',
  given: number | null,
): AnswerRecord {
  return {
    position,
    question: {
      kind,
      card: SEVEN,
      cards: [QUEEN, SEVEN, TWO, FIVE],
      counts: kind === 'most' ? [1, 2, 0, 1] : [1, 0, 2, 1],
      answer: 1,
    },
    given,
    answerMs: given === null ? null : 2000,
  };
}

function finishedRound(answers: readonly AnswerRecord[]): RoundState {
  const shoe: Card[] = [SEVEN, QUEEN, SEVEN];
  const isMixed = answers.some((answer) => answer.question.kind !== 'count');
  return {
    phase: 'finished',
    // Four decks: a count offers 0 to 4, so a blind tap is right 1 time in 5.
    config: {
      decks: 4,
      depth: 100,
      cardMs: 800,
      answerMs: 5000,
      firstQuestion: 8,
      minGap: 3,
      maxGap: 5,
      questionMix: isMixed ? 'mixed' : 'counts',
    },
    shoe,
    schedule: answers.map((answer) => answer.position),
    plan: answers.map(({ question }) => ({ kind: question.kind, answer: question.answer })),
    dealt: shoe.length,
    answers,
  };
}

function renderResults(
  answers: readonly AnswerRecord[],
  overrides: Partial<ResultsScreenProps> = {},
): ResultsScreenProps {
  const state = finishedRound(answers);
  const props: ResultsScreenProps = {
    state,
    summary: summarize(state),
    best: 90,
    isNewBest: false,
    onPlayAgain: mock(),
    onHome: mock(),
    ...overrides,
  };
  render(<ResultsScreen {...props} />);
  return props;
}

afterEach(() => {
  mock.restore();
});

/** The score counting up: shown to the eye, while screen readers get the final score. */
function shownPercent(): string | null | undefined {
  return document.querySelector('.score__percent > [aria-hidden="true"]')?.textContent;
}

describe('ResultsScreen', () => {
  test('shows the score, the round and the best', () => {
    renderResults([entry(1, 1, 1), entry(2, 1, 0), entry(3, 2, null)]);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Results' }));
    expect(screen.getByRole('region', { name: 'Score' }).textContent).toContain('33%');
    expect(screen.getByText('1 of 3 correct')).toBeDefined();
    expect(screen.getByText('Skill').nextElementSibling?.textContent).toBe('17%');
    expect(screen.getByText(/^Skill takes out luck/).textContent).toBe(
      'Skill takes out luck: tapping at random gets about 20% right, which is 0 skill.',
    );
    expect(screen.getByText('4 decks · Fast')).toBeDefined();
    expect(screen.getByText('Best 90%')).toBeDefined();
  });

  test('shows a skill below zero with a minus sign', () => {
    renderResults([entry(1, 1, 0), entry(2, 1, 0), entry(3, 2, null)]);
    expect(screen.getByText('Skill').nextElementSibling?.textContent).toBe('−25%');
  });

  test('weighs which-card questions at 1 in 4', () => {
    renderResults([whichEntry(1, 'most', 1), whichEntry(2, 'unplayed', 1)]);
    expect(screen.getByText(/^Skill takes out luck/).textContent).toContain('about 25% right');
    expect(screen.getByText('Skill').nextElementSibling?.textContent).toBe('100%');
  });

  test('celebrates a new best', () => {
    renderResults([entry(1, 1, 1)], { isNewBest: true, best: 100 });
    expect(screen.getByText('New best!')).toBeDefined();
  });

  test('counts the score up', async () => {
    const frames: FrameRequestCallback[] = [];
    spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    renderResults([entry(1, 1, 1)]);
    await act(() => {
      frames.shift()?.(0);
    });
    expect(shownPercent()).toBe('0%');
    await act(() => {
      frames.shift()?.(10_000);
    });
    expect(shownPercent()).toBe('100%');
  });

  test('splits mistakes into too few, too many and no answer', () => {
    renderResults([entry(1, 1, 0), entry(2, 0, 1), entry(3, 2, null)]);
    expect(screen.getByText('Said too few').previousElementSibling?.textContent).toBe('1');
    expect(screen.getByText('Said too many').previousElementSibling?.textContent).toBe('1');
    expect(screen.getByText('No answer').previousElementSibling?.textContent).toBe('1');
    expect(screen.getByText('Average answer time').previousElementSibling?.textContent).toBe('2 s');
  });

  test('lists each mistake with the truth and the answer', () => {
    renderResults([entry(2, 1, 0), entry(3, 2, null)]);
    const mistakes = within(screen.getByRole('region', { name: 'Mistakes' })).getAllByRole(
      'listitem',
    );
    expect(mistakes).toHaveLength(2);
    expect(mistakes[0]?.textContent).toContain('Played 1 time after 2 cards');
    expect(mistakes[0]?.textContent).toContain('You said 0');
    expect(mistakes[1]?.textContent).toContain('No answer in time');
  });

  test('lists which-card mistakes with the right card and the one picked', () => {
    renderResults([
      whichEntry(1, 'most', 0),
      whichEntry(2, 'unplayed', 2),
      whichEntry(3, 'most', null),
    ]);
    const mistakes = within(screen.getByRole('region', { name: 'Mistakes' })).getAllByRole(
      'listitem',
    );
    expect(mistakes.map((mistake) => mistake.querySelector('.mistake__text')?.textContent)).toEqual(
      [
        'Played the most, 2 times, after 1 cardsYou picked the Queen of spades, played 1 time',
        'Not played yet after 2 cardsYou picked the 2 of clubs, played 2 times',
        'Played the most, 2 times, after 3 cardsNo answer in time',
      ],
    );
    expect(within(mistakes[0]!).getByRole('img').getAttribute('aria-label')).toBe('7 of hearts');
  });

  test('counts wrong cards apart from counts said too high or too low', () => {
    renderResults([whichEntry(1, 'most', 0), whichEntry(2, 'unplayed', 1), entry(3, 2, 1)]);
    expect(screen.getByText('Wrong card').previousElementSibling?.textContent).toBe('1');
    expect(screen.getByText('Said too few').previousElementSibling?.textContent).toBe('1');
    expect(screen.getByText('Said too many').previousElementSibling?.textContent).toBe('0');
  });

  test('shows no wrong card count when only counts were asked', () => {
    renderResults([entry(1, 1, 0)]);
    expect(screen.queryByText('Wrong card')).toBeNull();
  });

  test('labels which-card questions in the history', () => {
    renderResults([whichEntry(1, 'most', 1), whichEntry(3, 'unplayed', 0)]);
    const history = screen.getByRole('list', { name: 'Cards in the order dealt' });
    const items = within(history).getAllByRole('listitem');
    expect(items[1]?.getAttribute('aria-label')).toBe(
      'Question about the most played of four cards: right',
    );
    expect(items[4]?.getAttribute('aria-label')).toBe(
      'Question about the unplayed one of four cards: wrong',
    );
  });

  test('praises a perfect round', () => {
    renderResults([entry(1, 1, 1)]);
    expect(screen.getByText('No mistakes. Every answer was right.')).toBeDefined();
    expect(screen.queryByText('No answer')).toBeNull();
  });

  test('has no average time when nothing was answered', () => {
    renderResults([entry(1, 1, null)]);
    expect(screen.getByText('Average answer time').previousElementSibling?.textContent).toBe('—');
  });

  test('shows every card in order with the questions between them', () => {
    renderResults([entry(1, 1, 1), entry(3, 2, 0)]);
    const history = screen.getByRole('list', { name: 'Cards in the order dealt' });
    const items = within(history).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items[1]?.getAttribute('aria-label')).toBe('Question about the 7 of hearts: right');
    expect(items[4]?.getAttribute('aria-label')).toBe('Question about the 7 of hearts: wrong');
  });

  test('plays again or goes home', () => {
    const props = renderResults([]);
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close results' }));
    expect(props.onPlayAgain).toHaveBeenCalledTimes(1);
    expect(props.onHome).toHaveBeenCalledTimes(2);
  });

  test('shows a dash when there is no best yet', () => {
    renderResults([], { best: null });
    expect(screen.getByText('Best —')).toBeDefined();
  });

  test('explains how scores work, then closes the explanation', () => {
    renderResults([entry(1, 1, 1)]);
    expect(screen.queryByText(/Your score with luck taken out/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'How scores work' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'How scores work' });
    expect(dialog.open).toBe(true);
    expect(within(dialog).getByText(/Your score with luck taken out/)).toBeDefined();
    // The round's own answer time, not the general wording How to play uses.
    expect(within(dialog).getByText(/No answer within 5 seconds counts as wrong/)).toBeDefined();
    expect(
      within(dialog).getByRole('heading', { name: 'How scores work' }).hasAttribute('autofocus'),
    ).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Got it' }));
    expect(dialog.open).toBe(false);
    expect(screen.queryByText(/Your score with luck taken out/)).toBeNull();
  });

  test('closes the explanation with Escape', () => {
    renderResults([entry(1, 1, 1)]);
    fireEvent.click(screen.getByRole('button', { name: 'How scores work' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'How scores work' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.open).toBe(false);
  });
});
