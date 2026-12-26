import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

import { RoundController, type FeedbackOptions } from '../../application/round-controller.ts';
import { cardKey, cardName } from '../../domain/cards.ts';
import { answerOptions, type Question } from '../../domain/questions.ts';
import {
  correctCount,
  currentCard,
  isCorrect,
  isOver,
  type AnswerRecord,
  type RoundState,
} from '../../domain/round.ts';
import { SHUFFLE_MS, type RoundConfig } from '../../domain/rules.ts';
import { cancelAnimation, dealIn, popIn, riffle, shake } from '../animation.ts';
import { Dialog } from '../components/dialog.tsx';
import { Icon } from '../components/icon.tsx';
import { CardBack, PlayingCard } from '../components/playing-card.tsx';
import { ProgressBar } from '../components/progress-bar.tsx';
import { TimerBar } from '../components/timer-bar.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import { configLabel, deckLabel, formatDuration } from '../format.ts';
import { useDocumentTitle, useKeyDown, useNow } from '../hooks.ts';
import { cardList, givenText, promptText, timesAt, truthText } from '../question-text.ts';
import { useServices } from '../services.tsx';

export interface PlayScreenProps {
  readonly config: RoundConfig;
  /** Read on every sound or vibration, so changes apply mid-round. */
  readonly feedback: FeedbackOptions;
  readonly onFinish: (state: RoundState) => void;
  readonly onExit: () => void;
  readonly onRestart: () => void;
}

/** Seconds left in a phase, rounded up, so the countdown shows 5 … 1. */
function secondsLeft(startedAt: number, durationMs: number | null, now: number): number {
  if (durationMs === null) {
    return 0;
  }
  // `now` can lag behind a phase that has just begun; never show more than the full time.
  const elapsed = Math.max(0, now - startedAt);
  return Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
}

interface FeedbackText {
  readonly title: string;
  readonly detail: string;
}

function feedbackText(record: AnswerRecord): FeedbackText {
  const truth = truthText(record.question);
  if (isCorrect(record)) {
    return { title: `Correct. ${truth}`, detail: 'Nice.' };
  }
  return {
    title: `Not quite. ${truth}`,
    detail:
      record.given === null ? 'Time ran out.' : `${givenText(record.question, record.given)}.`,
  };
}

/** What a screen reader hears when a question opens, with the round's time to answer. */
function questionAnnouncement(question: Question, answerMs: number): string {
  const time = `${formatDuration(answerMs)}.`;
  if (question.kind === 'count') {
    return `How many times has the ${cardName(question.card)} been played? ${time}`;
  }
  return `${promptText(question.kind)} ${cardList(question.cards)}. ${time}`;
}

/** What a screen reader hears: each card, each question and each result. */
function announcement(state: RoundState): string {
  switch (state.phase) {
    case 'showing': {
      const card = currentCard(state);
      return card === null ? '' : cardName(card);
    }
    case 'asking': {
      return questionAnnouncement(state.question, state.config.answerMs);
    }
    case 'feedback': {
      const { title, detail } = feedbackText(state.record);
      return `${title} ${detail}`;
    }
    case 'shuffling': {
      return `Shuffling ${deckLabel(state.config.decks)}.`;
    }
    case 'ready':
    case 'gap':
    case 'finished':
    case 'stopped': {
      return '';
    }
  }
}

/** Number keys answer, but not as part of a shortcut or while held down. */
function isPlainDigit(event: KeyboardEvent): boolean {
  return (
    /^\d$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat
  );
}

function scoreLine(state: RoundState): string {
  const asked = state.answers.length;
  if (asked > 0) {
    return `${correctCount(state)} of ${asked} correct`;
  }
  return state.phase === 'asking'
    ? 'First question'
    : `Questions start after ${state.config.firstQuestion} cards`;
}

/** The number key that picks each answer: the count itself, or 1–4 for the cards, left to right. */
function keyFor(question: Question, value: number): number {
  return question.kind === 'count' ? value : value + 1;
}

function answerFromKey(question: Question, key: number): number {
  return question.kind === 'count' ? key : key - 1;
}

interface AnswerOption {
  /** The answer the button gives: a count, or the place of a card. */
  readonly value: number;
  readonly key: string;
  /** The button's content, which also gives its accessible name. */
  readonly content: ComponentChildren;
}

/** Counts go from 0 up to the number of decks: a card can't be played more often than that. */
function answerButtonsFor(
  question: Question,
  decks: number,
  isAnswered: boolean,
): readonly AnswerOption[] {
  if (question.kind === 'count') {
    return answerOptions(decks).map((value) => ({
      value,
      key: String(value),
      content: (
        <>
          <span class="visually-hidden">Played </span>
          <span class="answer__value">{value}</span>
          <span class="visually-hidden"> {value === 1 ? 'time' : 'times'}</span>
        </>
      ),
    }));
  }
  return question.cards.map((card, place) => ({
    value: place,
    key: cardKey(card),
    content: (
      <>
        <PlayingCard card={card} variant="mini" />
        {isAnswered && (
          <span class="answer__count">
            <span class="visually-hidden">Played </span>
            {timesAt(question, place)}
          </span>
        )}
      </>
    ),
  }));
}

function answerClass(value: number, record: AnswerRecord | null): string {
  if (record === null) {
    return 'answer';
  }
  if (value === record.question.answer) {
    return 'answer answer--correct';
  }
  return value === record.given ? 'answer answer--wrong' : 'answer answer--dim';
}

/** Answer buttons that fit across a phone. More go on two rows. */
const ANSWERS_PER_ROW = 5;

/** One row for up to five answers; two rows as even as they come for more. */
function answerColumns(count: number): number {
  return count <= ANSWERS_PER_ROW ? count : Math.ceil(count / 2);
}

interface AnswerButtonsProps {
  readonly question: Question;
  readonly decks: number;
  readonly record: AnswerRecord | null;
  readonly onAnswer: (given: number) => void;
}

function AnswerButtons({ question, decks, record, onAnswer }: AnswerButtonsProps): JSX.Element {
  const wrongButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (record !== null && !isCorrect(record)) {
      shake(wrongButton.current);
    }
  }, [record]);

  const options = answerButtonsFor(question, decks, record !== null);
  return (
    <div
      class={`answers${question.kind === 'count' ? '' : ' answers--cards'}`}
      style={{ '--answer-columns': answerColumns(options.length) }}
    >
      {options.map(({ value, key, content }) => {
        const isChosenWrong = value === record?.given && !isCorrect(record);
        return (
          <button
            key={key}
            type="button"
            class={answerClass(value, record)}
            disabled={record !== null}
            ref={isChosenWrong ? wrongButton : null}
            onClick={() => {
              onAnswer(value);
            }}
          >
            {/* The name comes from the content, so it always includes the visible text. */}
            {content}
            {value === record?.question.answer && <span class="answer__tag">Correct</span>}
            {isChosenWrong && <span class="answer__tag">Your answer</span>}
          </button>
        );
      })}
    </div>
  );
}

interface KeyHintProps {
  readonly question: Question;
  readonly decks: number;
}

function KeyHint({ question, decks }: KeyHintProps): JSX.Element {
  const last = question.kind === 'count' ? decks : question.cards.length;
  return (
    <span class="play__keys">
      {' '}
      Press <kbd>{keyFor(question, 0)}</kbd>–<kbd>{last}</kbd>{' '}
      {question.kind === 'count' ? 'to answer' : 'to pick a card'}, <kbd>Esc</kbd> to end.
    </span>
  );
}

function FeedbackBanner({ record }: { readonly record: AnswerRecord }): JSX.Element {
  const banner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    popIn(banner.current);
  }, [record]);
  const isRight = isCorrect(record);
  const { title, detail } = feedbackText(record);
  // The play screen's status region announces this; the banner is for the eyes.
  return (
    <div ref={banner} class={`banner ${isRight ? 'banner--correct' : 'banner--wrong'}`}>
      <Icon name={isRight ? 'check' : 'cross'} class="banner__icon" />
      <div class="banner__text">
        <span class="banner__title">{title}</span>
        <span class="banner__detail">{detail}</span>
      </div>
    </div>
  );
}

/** Cards in the shuffle animation; enough to look like a pile. */
const SHUFFLE_CARDS = 10;

/** The pile splitting and riffling back together while the decks are shuffled. */
function Shuffle({ decks }: { readonly decks: number }): JSX.Element {
  const pile = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const cards = [...(pile.current?.children ?? [])];
    const animations = cards.map((card, index) => riffle(card, index, SHUFFLE_MS - 400));
    return () => {
      for (const animation of animations) {
        cancelAnimation(animation);
      }
    };
  }, []);
  return (
    <div class="shuffle">
      <div class="shuffle__pile" ref={pile} aria-hidden="true">
        {Array.from({ length: SHUFFLE_CARDS }, (_, index) => (
          <CardBack key={index} class="shuffle__card" />
        ))}
      </div>
      <p class="shuffle__caption">Shuffling {deckLabel(decks)}…</p>
    </div>
  );
}

function DealtCard({ state }: { readonly state: RoundState }): JSX.Element {
  const slot = useRef<HTMLDivElement>(null);
  const card = currentCard(state);
  useLayoutEffect(() => {
    if (card !== null) {
      dealIn(slot.current?.firstElementChild ?? null);
    }
  }, [card, state.dealt]);
  return (
    <div class="card-slot" ref={slot}>
      {card !== null && <PlayingCard card={card} key={state.dealt} />}
    </div>
  );
}

export function PlayScreen({
  config,
  feedback,
  onFinish,
  onExit,
  onRestart,
}: PlayScreenProps): JSX.Element {
  useDocumentTitle('Playing');
  const services = useServices();
  const feedbackRef = useRef(feedback);
  const onFinishRef = useRef(onFinish);
  useLayoutEffect(() => {
    feedbackRef.current = feedback;
    onFinishRef.current = onFinish;
  });

  const [controller] = useState(
    () =>
      new RoundController({
        config,
        random: services.createRandom(),
        scheduler: services.scheduler,
        sound: services.sound,
        haptics: services.haptics,
        feedback: () => feedbackRef.current,
      }),
  );
  const [snapshot, setSnapshot] = useState(controller.snapshot);
  const [hasLeft, setHasLeft] = useState(false);
  const continueButton = useRef<HTMLButtonElement>(null);

  // Layout effects clean up synchronously, so no timer fires after the screen closes.
  useLayoutEffect(() => {
    const unsubscribe = controller.subscribe(setSnapshot);
    controller.start();
    return () => {
      unsubscribe();
      controller.dispose();
    };
  }, [controller]);

  const { state, timing } = snapshot;
  const isRoundOver = isOver(state);

  // A layout effect, so the guard is in place before the first card is painted.
  useLayoutEffect(() => {
    if (isRoundOver) {
      return;
    }
    return services.watchLeaving(() => {
      setHasLeft(true);
      controller.stop();
    });
  }, [services, controller, isRoundOver]);

  useEffect(() => {
    if (state.phase === 'finished') {
      onFinishRef.current(state);
    }
  }, [state]);

  useLayoutEffect(() => {
    if (state.phase === 'feedback') {
      continueButton.current?.focus({ preventScroll: true });
    }
  }, [state.phase]);

  const now = useNow(
    services.scheduler,
    200,
    state.phase === 'asking' || state.phase === 'feedback',
  );

  const answer = (given: number): void => {
    services.sound.unlock();
    controller.answer(given);
  };
  const exit = (): void => {
    controller.stop();
    onExit();
  };

  useKeyDown((event) => {
    if (event.key === 'Escape') {
      exit();
    } else if (state.phase === 'asking' && isPlainDigit(event)) {
      answer(answerFromKey(state.question, Number(event.key)));
    } else if (state.phase === 'feedback' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      controller.continueNow();
    }
  }, !isRoundOver);

  const total = state.shoe.length;
  const isQuestion = state.phase === 'asking' || state.phase === 'feedback';
  const remaining = secondsLeft(timing.startedAt, timing.durationMs, now);

  return (
    <div class={`screen screen--play${isQuestion ? ' screen--question' : ''}`}>
      <TopBar
        align="center"
        leading={<IconButton icon="close" label="End round" onClick={exit} />}
        title={
          state.phase === 'shuffling' ? 'Shuffling' : `Card ${Math.max(1, state.dealt)} of ${total}`
        }
      />
      <div class="play__status">
        <ProgressBar label="Round progress" value={state.dealt} max={total} />
        <div class="play__meta">
          <span>{configLabel(config)}</span>
          <span>{scoreLine(state)}</span>
        </div>
      </div>

      <main class="play">
        <p class="visually-hidden" role="status">
          {announcement(state)}
        </p>

        {state.phase === 'shuffling' && <Shuffle decks={state.config.decks} />}

        {!isQuestion && state.phase !== 'shuffling' && (
          <div class="play__deal">
            <DealtCard state={state} />
            {state.phase === 'showing' && timing.durationMs !== null && (
              <TimerBar key={state.dealt} durationMs={timing.durationMs} tone="display" />
            )}
          </div>
        )}

        {isQuestion && (
          <div class="play__question">
            {state.question.kind === 'count' && (
              <div class="play__question-card">
                <PlayingCard card={state.question.card} variant="question" />
              </div>
            )}
            <div
              class={`play__panel${state.question.kind === 'count' ? '' : ' play__panel--cards'}`}
            >
              {state.phase === 'asking' ? (
                <>
                  <h1 class="play__prompt">{promptText(state.question.kind)}</h1>
                  <div class="countdown">
                    {timing.durationMs !== null && (
                      <TimerBar
                        key={`answer-${state.dealt}`}
                        durationMs={timing.durationMs}
                        tone="answer"
                        class={remaining <= 2 ? 'timer-bar--low' : undefined}
                      />
                    )}
                    <span class={`countdown__text${remaining <= 2 ? ' countdown__text--low' : ''}`}>
                      {remaining} s
                    </span>
                  </div>
                </>
              ) : (
                <FeedbackBanner record={state.record} />
              )}

              <AnswerButtons
                question={state.question}
                decks={state.config.decks}
                record={state.phase === 'feedback' ? state.record : null}
                onAnswer={answer}
              />

              {state.phase === 'asking' ? (
                <p class="play__note">
                  No answer in {formatDuration(state.config.answerMs)} counts as wrong.
                  <KeyHint question={state.question} decks={state.config.decks} />
                </p>
              ) : (
                <button
                  type="button"
                  class="button button--text"
                  ref={continueButton}
                  onClick={() => {
                    controller.continueNow();
                  }}
                >
                  Next card in {Math.max(1, remaining)} s · Continue now
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      <footer class="play__footer">
        <Icon name="info" size={18} />
        <span>Leaving the app stops the round.</span>
      </footer>

      <Dialog
        open={hasLeft && state.phase === 'stopped'}
        labelledBy="stopped-title"
        describedBy="stopped-body"
        onCancel={onExit}
      >
        <Icon name="eye-off" class="dialog__icon" />
        <h2 class="dialog__title" id="stopped-title">
          Round stopped
        </h2>
        <p class="dialog__body" id="stopped-body">
          You left the app, so this round won't count. Start a new one when you're ready.
        </p>
        <div class="dialog__actions">
          <button type="button" class="button button--text" onClick={onExit}>
            Home
          </button>
          <button type="button" class="button button--filled" onClick={onRestart}>
            New round
          </button>
        </div>
      </Dialog>
    </div>
  );
}
