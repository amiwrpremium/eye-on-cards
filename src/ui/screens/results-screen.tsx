import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { cardName } from '../../domain/cards.ts';
import type { Question } from '../../domain/questions.ts';
import { isCorrect, type AnswerRecord, type RoundState } from '../../domain/round.ts';
import type { RoundSummary } from '../../domain/summary.ts';
import { countUp } from '../animation.ts';
import { Dialog } from '../components/dialog.tsx';
import { Icon } from '../components/icon.tsx';
import { PlayingCard } from '../components/playing-card.tsx';
import { ScoringHelp } from '../components/scoring-help.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import { configLabel, formatSeconds, percentLabel, skillLabel, timesLabel } from '../format.ts';
import { useDocumentTitle, useFocusOnMount } from '../hooks.ts';
import { givenText, timesAt } from '../question-text.ts';

export interface ResultsScreenProps {
  readonly state: RoundState;
  readonly summary: RoundSummary;
  /** Best score for this decks and speed, including this round. */
  readonly best: number | null;
  readonly isNewBest: boolean;
  readonly onPlayAgain: () => void;
  readonly onHome: () => void;
}

function truthLabel({ question, position }: AnswerRecord): string {
  switch (question.kind) {
    case 'count': {
      return `Played ${timesLabel(question.answer)} after ${position} cards`;
    }
    case 'most': {
      return `Played the most, ${timesAt(question, question.answer)}, after ${position} cards`;
    }
    case 'unplayed': {
      return `Not played yet after ${position} cards`;
    }
  }
}

function saidLabel(entry: AnswerRecord): string {
  return entry.given === null ? 'No answer in time' : givenText(entry.question, entry.given);
}

/** What a question was about, for the history's screen reader labels. */
function aboutLabel(question: Question): string {
  switch (question.kind) {
    case 'count': {
      return `the ${cardName(question.card)}`;
    }
    case 'most': {
      return 'the most played of four cards';
    }
    case 'unplayed': {
      return 'the unplayed one of four cards';
    }
  }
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
              aria-label={`Question about ${aboutLabel(entry.question)}: ${isRight ? 'right' : 'wrong'}`}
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
  const [isScoringHelpOpen, setScoringHelpOpen] = useState(false);
  useEffect(() => countUp(summary.percent, setShownPercent), [summary.percent]);

  return (
    <div class="screen">
      <TopBar
        align="center"
        leading={<IconButton icon="close" label="Close results" onClick={onHome} />}
        title={
          <h1 class="screen__heading" ref={heading} tabIndex={-1}>
            Results
          </h1>
        }
        trailing={
          <IconButton
            icon="lightbulb"
            label="How scores work"
            onClick={() => {
              setScoringHelpOpen(true);
            }}
          />
        }
      />
      <main class="screen__main results">
        <section class="score" aria-label="Score">
          <div class="score__figures">
            <div class="score__percent">
              <span aria-hidden="true">
                {shownPercent}
                <span class="score__unit">%</span>
              </span>
              <span class="visually-hidden">{summary.percent}%</span>
            </div>
            {/* The label comes first for screen readers and shows under the number. */}
            <div class="score__skill">
              <span class="score__skill-label">Skill</span>
              <span class="score__skill-value">{skillLabel(summary.skill)}</span>
            </div>
          </div>
          <div class="score__count">
            {summary.correct} of {summary.questions} correct
          </div>
          <p class="score__explain">
            Skill takes out luck: tapping at random gets about {summary.chancePercent}% right, which
            is 0 skill.
          </p>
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
          {summary.config.questionMix === 'mixed' && (
            <Stat value={String(summary.pickedWrongCard)} label="Wrong card" />
          )}
          {summary.missed > 0 && <Stat value={String(summary.missed)} label="No answer" />}
        </div>

        <section class="results__section" aria-labelledby="mistakes-title">
          <h2 class="section-title" id="mistakes-title">
            Mistakes
          </h2>
          {summary.mistakes.length === 0 ? (
            <p class="muted">No mistakes. Every answer was right.</p>
          ) : (
            <ul class="tile mistakes">
              {summary.mistakes.map((entry) => (
                <li key={entry.position} class="mistake">
                  <PlayingCard card={entry.question.card} variant="mini" />
                  <div class="mistake__text">
                    <span class="mistake__truth">{truthLabel(entry)}</span>
                    <span class="mistake__said">{saidLabel(entry)}</span>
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

      <Dialog
        open={isScoringHelpOpen}
        labelledBy="scoring-help-title"
        class="dialog--wide"
        onCancel={() => {
          setScoringHelpOpen(false);
        }}
      >
        <Icon name="lightbulb" size={32} class="dialog__icon" />
        {/* Focus starts on the title, so the explanation opens at its top, not at Got it. */}
        <h2 class="dialog__title" id="scoring-help-title" tabIndex={-1} autofocus>
          How scores work
        </h2>
        {/* Only while open, so the results' own labels aren't repeated in the page. */}
        {isScoringHelpOpen && <ScoringHelp answerMs={summary.config.answerMs} />}
        <div class="dialog__actions">
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              setScoringHelpOpen(false);
            }}
          >
            Got it
          </button>
        </div>
      </Dialog>
    </div>
  );
}
