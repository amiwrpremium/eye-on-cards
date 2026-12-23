import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { cardName } from '../../domain/cards.ts';
import { isCorrect, type AnswerRecord, type RoundState } from '../../domain/round.ts';
import type { RoundSummary } from '../../domain/summary.ts';
import { countUp } from '../animation.ts';
import { Icon } from '../components/icon.tsx';
import { PlayingCard } from '../components/playing-card.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import { configLabel, formatSeconds, percentLabel, timesLabel } from '../format.ts';
import { useDocumentTitle, useFocusOnMount } from '../hooks.ts';

export interface ResultsScreenProps {
  readonly state: RoundState;
  readonly summary: RoundSummary;
  /** Best score for this decks and speed, including this round. */
  readonly best: number | null;
  readonly isNewBest: boolean;
  readonly onPlayAgain: () => void;
  readonly onHome: () => void;
}

function saidLabel(entry: AnswerRecord): string {
  return entry.given === null ? 'No answer in time' : `You said ${entry.given}`;
}

function Stat({ value, label }: { readonly value: string; readonly label: string }): JSX.Element {
  return (
    <div class="tile stat">
      <span class="stat__value">{value}</span>
      <span class="stat__label">{label}</span>
    </div>
  );
}

function History({ state }: { readonly state: RoundState }): JSX.Element {
  const answersByPosition = new Map(state.answers.map((entry) => [entry.position, entry]));
  return (
    <ol class="history" aria-label="Cards in the order dealt">
      {state.shoe.slice(0, state.dealt).flatMap((card, index) => {
        const position = index + 1;
        const items = [
          <li key={`card-${position}`} class="history__item">
            <PlayingCard card={card} variant="mini" />
          </li>,
        ];
        const entry = answersByPosition.get(position);
        if (entry !== undefined) {
          const isRight = isCorrect(entry);
          items.push(
            <li
              key={`question-${position}`}
              class={`history__item history__question history__question--${isRight ? 'right' : 'wrong'}`}
              aria-label={`Question about the ${cardName(entry.question.card)}: ${isRight ? 'right' : 'wrong'}`}
            >
              <Icon name={isRight ? 'check' : 'cross'} size={20} />
            </li>,
          );
        }
        return items;
      })}
    </ol>
  );
}

export function ResultsScreen({
  state,
  summary,
  best,
  isNewBest,
  onPlayAgain,
  onHome,
}: ResultsScreenProps): JSX.Element {
  useDocumentTitle('Results');
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [shownPercent, setShownPercent] = useState(0);
  useEffect(() => countUp(summary.percent, setShownPercent), [summary.percent]);

  return (
    <div class="screen">
      <TopBar
        leading={<IconButton icon="close" label="Close results" onClick={onHome} />}
        title={
          <h1 class="screen__heading" ref={heading} tabIndex={-1}>
            Results
          </h1>
        }
      />
      <main class="screen__main results">
        <section class="score" aria-label="Score">
          <div class="score__percent">
            <span aria-hidden="true">{shownPercent}%</span>
            <span class="visually-hidden">{summary.percent}%</span>
          </div>
          <div class="score__count">
            {summary.correct} of {summary.questions} correct
          </div>
          <div class="score__chips">
            <span class="chip chip--label">{configLabel(summary.config)}</span>
            <span class={`chip chip--label${isNewBest ? ' chip--highlight' : ''}`}>
              {isNewBest ? 'New best!' : `Best ${percentLabel(best)}`}
            </span>
          </div>
        </section>

        <div class="results__actions">
          <button type="button" class="button button--filled" onClick={onPlayAgain}>
            Play again
          </button>
          <button type="button" class="button button--outlined" onClick={onHome}>
            Home
          </button>
        </div>

        <div class="stats">
          <Stat
            value={summary.averageAnswerMs === null ? '—' : formatSeconds(summary.averageAnswerMs)}
            label="Average answer time"
          />
          <Stat value={String(summary.saidTooFew)} label="Said too few" />
          <Stat value={String(summary.saidTooMany)} label="Said too many" />
          {summary.missed > 0 && <Stat value={String(summary.missed)} label="No answer" />}
        </div>

        <section class="results__section" aria-labelledby="mistakes-title">
          <h2 class="section-title" id="mistakes-title">
            Mistakes
          </h2>
          {summary.mistakes.length === 0 ? (
            <p class="muted">No mistakes. Every answer was right.</p>
          ) : (
            <ul class="mistakes">
              {summary.mistakes.map((entry) => (
                <li key={entry.position} class="tile mistake">
                  <PlayingCard card={entry.question.card} variant="mini" />
                  <div class="mistake__text">
                    <span class="mistake__truth">
                      Played {timesLabel(entry.question.answer)} after {entry.position} cards
                    </span>
                    <span class="muted">{saidLabel(entry)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section class="results__section" aria-labelledby="history-title">
          <h2 class="section-title" id="history-title">
            Every card, in order
          </h2>
          <p class="muted results__hint">
            Green and red tiles mark each question, right or wrong, after the card it followed.
          </p>
          <History state={state} />
        </section>
      </main>
    </div>
  );
}
