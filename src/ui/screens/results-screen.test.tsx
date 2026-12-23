import { act, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';

import type { Card } from '../../domain/cards.ts';
import type { AnswerRecord, RoundState } from '../../domain/round.ts';
import { summarize } from '../../domain/summary.ts';
import { ResultsScreen, type ResultsScreenProps } from './results-screen.tsx';

const SEVEN: Card = { rank: '7', suit: 'hearts' };
const QUEEN: Card = { rank: 'Q', suit: 'spades' };

function entry(position: number, correct: number, given: number | null): AnswerRecord {
  return {
    position,
    question: { kind: 'count', card: position === 2 ? QUEEN : SEVEN, answer: correct },
    given,
    answerMs: given === null ? null : 2000,
  };
}

function finishedRound(answers: readonly AnswerRecord[]): RoundState {
  const shoe: Card[] = [SEVEN, QUEEN, SEVEN];
  return {
    phase: 'finished',
    config: {
      decks: 2,
      speed: 'fast',
      firstQuestion: 8,
      frequency: 'normal',
      questionMix: 'counts',
    },
    shoe,
    schedule: answers.map((answer) => answer.position),
    plan: answers.map((answer) => answer.question.answer),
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

describe('ResultsScreen', () => {
  test('shows the score, the round and the best', () => {
    renderResults([entry(1, 1, 1), entry(2, 1, 0), entry(3, 2, null)]);
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Results' }));
    expect(screen.getByRole('region', { name: 'Score' }).textContent).toContain('33%');
    expect(screen.getByText('1 of 3 correct')).toBeDefined();
    expect(screen.getByText('2 decks · Fast')).toBeDefined();
    expect(screen.getByText('Best 90%')).toBeDefined();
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
    expect(screen.getByText('0%', { selector: '[aria-hidden]' })).toBeDefined();
    await act(() => {
      frames.shift()?.(10_000);
    });
    expect(screen.getByText('100%', { selector: '[aria-hidden]' })).toBeDefined();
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
});
