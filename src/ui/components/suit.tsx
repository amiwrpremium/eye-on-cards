import type { JSX } from 'preact';

import type { Suit } from '../../domain/cards.ts';

/** Suit shapes drawn on a 24×24 grid. SVG, not emoji, so they look the same everywhere. */
export const SUIT_PATHS: Readonly<Record<Suit, string>> = {
  spades:
    'M12 2C9.2 6 4 9.2 4 13.4 4 15.9 5.9 18 8.4 18c1.4 0 2.6-.6 3.2-1.5-.2 2-1 3.6-2.7 4.5h6.2c-1.7-.9-2.5-2.5-2.7-4.5.6.9 1.8 1.5 3.2 1.5 2.5 0 4.4-2.1 4.4-4.6C20 9.2 14.8 6 12 2z',
  hearts:
    'M12 21c-.4 0-8.8-5.3-9.9-10.6C1.3 6.7 3.6 4 6.7 4c2.2 0 3.9 1.3 5.3 3.2C13.4 5.3 15.1 4 17.3 4c3.1 0 5.4 2.7 4.6 6.4C20.8 15.7 12.4 21 12 21z',
  diamonds: 'M12 2l7.6 10L12 22 4.4 12z',
  clubs:
    'M12 2.5a4.3 4.3 0 0 0-4 5.9 4.3 4.3 0 1 0 2.7 7.4c-.3 2.2-1.1 3.9-2.7 5.2h8c-1.6-1.3-2.4-3-2.7-5.2a4.3 4.3 0 1 0 2.7-7.4 4.3 4.3 0 0 0-4-5.9z',
};

export function SuitIcon({
  suit,
  class: className,
}: {
  readonly suit: Suit;
  readonly class?: string | undefined;
}): JSX.Element {
  return (
    <svg
      class={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-suit={suit}
    >
      <path d={SUIT_PATHS[suit]} fill="currentColor" />
    </svg>
  );
}
