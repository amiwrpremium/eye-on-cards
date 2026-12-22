import { render, screen } from '@testing-library/preact';
import { describe, expect, test } from 'bun:test';

import { SUITS } from '../../domain/cards.ts';
import { CardBack, PlayingCard } from './playing-card.tsx';
import { SUIT_PATHS, SuitIcon } from './suit.tsx';

describe('PlayingCard', () => {
  test('names the card for screen readers', () => {
    render(<PlayingCard card={{ rank: 'Q', suit: 'hearts' }} />);
    const card = screen.getByRole('img', { name: 'Queen of hearts' });
    expect(card.className).toBe('card card--face card--hearts');
    expect(card.dataset['card']).toBe('Q-hearts');
  });

  test('shows both corners on a face card', () => {
    const { container } = render(<PlayingCard card={{ rank: '10', suit: 'clubs' }} />);
    expect(container.querySelectorAll('.card__corner')).toHaveLength(2);
    expect(container.querySelector('.card__corner--flipped')).not.toBeNull();
    expect(container.querySelector('.card__badge')).toBeNull();
  });

  test('marks a question card with a badge and no corners', () => {
    const { container } = render(
      <PlayingCard card={{ rank: '7', suit: 'diamonds' }} variant="question" class="big" />,
    );
    expect(container.querySelector('.card__badge')?.textContent).toBe('?');
    expect(container.querySelector('.card__corner')).toBeNull();
    expect(container.firstElementChild?.classList.contains('big')).toBe(true);
  });

  test('keeps a mini card to rank and suit', () => {
    const { container } = render(
      <PlayingCard card={{ rank: 'A', suit: 'spades' }} variant="mini" />,
    );
    expect(container.querySelector('.card__corner')).toBeNull();
    expect(container.querySelector('.card__rank')?.textContent).toBe('A');
  });
});

describe('CardBack', () => {
  test('is decorative', () => {
    const { container } = render(<CardBack class="tilted" />);
    const back = container.firstElementChild;
    expect(back?.getAttribute('aria-hidden')).toBe('true');
    expect(back?.className).toBe('card card--back tilted');
  });

  test('works without extra classes', () => {
    const { container } = render(<CardBack />);
    expect(container.firstElementChild?.className).toBe('card card--back');
  });
});

describe('SuitIcon', () => {
  test.each(SUITS)('draws %s', (suit) => {
    const { container } = render(<SuitIcon suit={suit} />);
    expect(container.querySelector('path')?.getAttribute('d')).toBe(SUIT_PATHS[suit]);
  });
});
