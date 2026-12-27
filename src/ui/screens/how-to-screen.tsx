import type { JSX } from 'preact';

import type { Card } from '../../domain/cards.ts';
import { DEFAULT_ROUND_CONFIG } from '../../domain/rules.ts';
import { PlayingCard } from '../components/playing-card.tsx';
import { ScoringHelp } from '../components/scoring-help.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import { formatDuration } from '../format.ts';
import { DISCLAIMER } from '../disclaimer.ts';
import { useDocumentTitle, useFocusOnMount } from '../hooks.ts';

interface HowToScreenProps {
  readonly onBack: () => void;
}

const SAMPLE_CARDS: readonly Card[] = [
  { rank: '4', suit: 'clubs' },
  { rank: 'J', suit: 'hearts' },
  { rank: '9', suit: 'spades' },
];

export function HowToScreen({ onBack }: HowToScreenProps): JSX.Element {
  useDocumentTitle('How to play');
  const heading = useFocusOnMount<HTMLHeadingElement>();

  return (
    <div class="screen">
      <TopBar
        leading={<IconButton icon="back" label="Back" onClick={onBack} />}
        title={
          <h1 class="screen__heading" ref={heading} tabIndex={-1}>
            How to play
          </h1>
        }
      />
      <main class="screen__main how-to">
        <ol class="steps">
          <li class="step">
            <span class="step__number" aria-hidden="true">
              1
            </span>
            <div class="step__body">
              <h2 class="section-title">Watch the cards</h2>
              <p class="muted">
                Cards are dealt one at a time. Each disappears when the next arrives.
              </p>
              <div class="step__cards" aria-hidden="true">
                {SAMPLE_CARDS.map((card, index) => (
                  <PlayingCard
                    key={`${card.rank}${card.suit}`}
                    card={card}
                    variant="mini"
                    class={index < SAMPLE_CARDS.length - 1 ? 'step__card--past' : undefined}
                  />
                ))}
              </div>
            </div>
          </li>
          <li class="step">
            <span class="step__number" aria-hidden="true">
              2
            </span>
            <div class="step__body">
              <h2 class="section-title">Answer the question</h2>
              <p class="muted">
                Every few cards, a card with a glowing blue ring and a question mark appears. Tap
                how many times it has been played so far. You have{' '}
                {formatDuration(DEFAULT_ROUND_CONFIG.answerMs)}, or the time you set in Settings.
                With mixed questions, some show four cards instead: tap the one played the most, or
                the one not played yet.
              </p>
              <div class="step__chips" aria-hidden="true">
                <span class="chip">0</span>
                <span class="chip">1</span>
                <span class="chip">2</span>
              </div>
            </div>
          </li>
          <li class="step">
            <span class="step__number" aria-hidden="true">
              3
            </span>
            <div class="step__body">
              <h2 class="section-title">Stay in the app</h2>
              <p class="muted">
                Switching apps or tabs stops the round, so every score is earned the same way.
              </p>
            </div>
          </li>
        </ol>

        <aside class="tile tip" aria-labelledby="tip-title">
          <h2 class="section-title" id="tip-title">
            Tip: track by suit
          </h2>
          <p class="muted">
            Picture four columns, one per suit, and add each card to its column. With several decks,
            count how many of each card you have seen.
          </p>
        </aside>

        <section class="tile tip" aria-labelledby="scoring-title">
          <h2 class="section-title" id="scoring-title">
            How scores work
          </h2>
          <ScoringHelp />
        </section>

        <p class="how-to__disclaimer">{DISCLAIMER}</p>

        <button
          type="button"
          class="button button--filled button--large how-to__done"
          onClick={onBack}
        >
          Got it
        </button>
      </main>
    </div>
  );
}
