import type { JSX } from 'preact';

import { cardName, type Card } from '../../domain/cards.ts';
import { SuitIcon } from './suit.tsx';

export type CardVariant = 'face' | 'question' | 'mini';

interface PlayingCardProps {
  readonly card: Card;
  readonly variant?: CardVariant;
  readonly class?: string | undefined;
}

function Corner({
  card,
  isFlipped,
}: {
  readonly card: Card;
  readonly isFlipped: boolean;
}): JSX.Element {
  return (
    <span class={`card__corner${isFlipped ? ' card__corner--flipped' : ''}`} aria-hidden="true">
      <span class="card__corner-rank">{card.rank}</span>
      <SuitIcon suit={card.suit} class="card__corner-suit" />
    </span>
  );
}

/**
 * A playing card, sized by the `--card-width` CSS variable.
 * `question` marks the card being asked about, so it can't be mistaken for a new deal.
 * Built from spans, so a card can sit inside a button.
 */
export function PlayingCard({
  card,
  variant = 'face',
  class: className,
}: PlayingCardProps): JSX.Element {
  const classes = ['card', `card--${variant}`, `card--${card.suit}`, className]
    .filter(Boolean)
    .join(' ');
  return (
    <span
      class={classes}
      role="img"
      aria-label={cardName(card)}
      data-card={`${card.rank}-${card.suit}`}
    >
      {variant === 'face' && (
        <>
          <Corner card={card} isFlipped={false} />
          <Corner card={card} isFlipped />
        </>
      )}
      <span class="card__center" aria-hidden="true">
        <span class="card__rank">{card.rank}</span>
        <SuitIcon suit={card.suit} class="card__suit" />
      </span>
      {variant === 'question' && (
        <span class="card__badge" aria-hidden="true">
          ?
        </span>
      )}
    </span>
  );
}

/** The back of a card, used on Home. */
export function CardBack({ class: className }: { readonly class?: string }): JSX.Element {
  return (
    <div class={['card', 'card--back', className].filter(Boolean).join(' ')} aria-hidden="true">
      <span class="card__back-frame">
        <svg
          viewBox="0 0 24 24"
          class="card__back-eye"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linejoin="round"
          focusable="false"
        >
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
          <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
        </svg>
      </span>
    </div>
  );
}
