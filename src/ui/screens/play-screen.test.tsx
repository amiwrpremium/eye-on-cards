import { act, fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { createTestServices, type TestServices } from '../../../test/support/services.ts';
import { cardName } from '../../domain/cards.ts';
import { mulberry32 } from '../../domain/random.ts';
import { startRound, type RoundState } from '../../domain/round.ts';
import {
  CARD_DISPLAY_MS,
  CARD_GAP_MS,
  FEEDBACK_MS,
  SHUFFLE_MS,
  type RoundConfig,
} from '../../domain/rules.ts';
import { timesLabel } from '../format.ts';
import { ServicesContext } from '../services.tsx';
import { PlayScreen, type PlayScreenProps } from './play-screen.tsx';

const SEED = 7;
const ONE_DECK: RoundConfig = {
  decks: 1,
  depth: 100,
  cardMs: 1500,
  answerMs: 5000,
  firstQuestion: 8,
  minGap: 3,
  maxGap: 5,
  questionMix: 'counts',
};
const DISPLAY = CARD_DISPLAY_MS.normal;
/** From opening the screen: the shuffle, then eight cards and the gaps between them. */
const FIRST_QUESTION_AT = SHUFFLE_MS + 8 * DISPLAY + 7 * CARD_GAP_MS;

interface Setup {
  readonly services: TestServices;
  readonly props: PlayScreenProps;
  readonly expected: RoundState;
  readonly unmount: () => void;
  readonly advance: (ms: number) => Promise<void>;
}

function setup(config: RoundConfig = ONE_DECK): Setup {
  const services = createTestServices(SEED);
  const props: PlayScreenProps = {
    config,
    feedback: { sound: true, vibrate: true },
    onFinish: mock(),
    onExit: mock(),
    onRestart: mock(),
  };
  const { unmount } = render(
    <ServicesContext.Provider value={services}>
      <PlayScreen {...props} />
    </ServicesContext.Provider>,
  );
  return {
    services,
    props,
    // The same seed gives the same shoe and questions the screen is playing.
    expected: startRound(config, mulberry32(SEED)),
    unmount,
    advance: async (ms) => {
      await act(() => {
        services.scheduler.advance(ms);
      });
    },
  };
}

const MIXED: RoundConfig = { ...ONE_DECK, questionMix: 'mixed' };
const PROMPTS = {
  most: 'Which of these cards has been played the most?',
  unplayed: "Which of these cards hasn't been played yet?",
} as const;

function dealtSoFar(): number {
  return Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'));
}

/** The four card buttons of a which-card question, left to right. */
function choiceButtons(): HTMLButtonElement[] {
  return screen.getAllByRole<HTMLButtonElement>('button', {
    name: /of (spades|hearts|diamonds|clubs)/,
  });
}

/** How many times each offered card had been dealt, from the expected shoe. */
function choiceCounts(expected: RoundState): number[] {
  const dealt = expected.shoe.slice(0, dealtSoFar());
  return choiceButtons().map((button) => {
    const name = button.querySelector('[role="img"]')?.getAttribute('aria-label');
    return dealt.filter((card) => cardName(card) === name).length;
  });
}

/** Deals on, answering any other question with key 1, until a which-card question of `kind` opens. */
async function untilWhich(
  advance: (ms: number) => Promise<void>,
  kind: keyof typeof PROMPTS,
): Promise<void> {
  for (let step = 0; step < 3000; step += 1) {
    if (screen.queryByRole('heading', { name: PROMPTS[kind] }) !== null) {
      return;
    }
    if (screen.queryByRole('heading', { name: /\?$/ }) === null) {
      await advance(100);
    } else {
      fireEvent.keyDown(document, { key: '1' });
      fireEvent.keyDown(document, { key: 'Enter' });
    }
  }
  throw new Error(`No "${kind}" question`);
}

/** The right/wrong banner, if one is showing. */
function banner(): Element | null {
  return document.querySelector('.banner');
}

/** How many times the asked card was dealt in the first `dealt` cards of the expected shoe. */
function rightAnswer(expected: RoundState, dealt: number): number {
  const label = screen.getByRole('img', { name: /of/ }).getAttribute('aria-label');
  return expected.shoe.slice(0, dealt).filter((card) => cardName(card) === label).length;
}

describe('PlayScreen', () => {
  test('shuffles with a riffle before the first card', async () => {
    const { advance, services } = setup();
    expect(screen.getByRole('banner').textContent).toContain('Shuffling');
    expect(screen.getByText('Shuffling 1 deck…')).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe('Shuffling 1 deck.');
    expect(services.sound.played).toEqual(['shuffle']);
    await advance(SHUFFLE_MS - 1);
    expect(screen.queryByRole('img')).toBeNull();
  });

  test('deals the first card once the shuffle is done', async () => {
    const { advance, services, expected } = setup();
    await advance(SHUFFLE_MS);
    const first = expected.shoe[0]!;
    expect(screen.getByRole('banner').textContent).toContain('Card 1 of 52');
    expect(screen.getByRole('img', { name: cardName(first) })).toBeDefined();
    expect(screen.getByText(cardName(first), { selector: '[role="status"]' })).toBeDefined();
    expect(screen.getByText('1 deck · Normal')).toBeDefined();
    expect(screen.getByText('Questions start after 8 cards')).toBeDefined();
    expect(services.sound.played).toEqual(['shuffle', 'deal']);
    expect(document.title).toBe('Playing · Eye on Cards');
  });

  test('clears the card during the gap, then deals the next', async () => {
    const { advance, expected } = setup();
    await advance(SHUFFLE_MS + DISPLAY);
    expect(screen.queryByRole('img')).toBeNull();
    await advance(CARD_GAP_MS);
    expect(screen.getByRole('img', { name: cardName(expected.shoe[1]!) })).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('2');
  });

  test('asks a question after the eighth card with a countdown', async () => {
    const { advance } = setup();
    await advance(FIRST_QUESTION_AT);
    expect(
      screen.getByRole('heading', { name: 'How many times has this card been played?' }),
    ).toBeDefined();
    expect(
      screen.getAllByRole('button', { name: /^Played/ }).map((button) => button.textContent),
    ).toEqual(['Played 0 times', 'Played 1 time']);
    expect(screen.getByText('5 s')).toBeDefined();
    expect(screen.getByText('First question')).toBeDefined();
    expect(screen.getByRole('status').textContent).toMatch(
      /^How many times has the .+ been played\? 5 seconds\.$/,
    );
    await advance(2000);
    expect(screen.getByText('3 s')).toBeDefined();
    await advance(1000);
    expect(screen.getByText('2 s').className).toContain('countdown__text--low');
  });

  test('confirms a right answer and focuses Continue', async () => {
    const { advance, expected, services } = setup();
    await advance(FIRST_QUESTION_AT);
    const correct = rightAnswer(expected, 8);
    fireEvent.click(
      screen.getByRole('button', { name: correct === 1 ? 'Played 1 time' : 'Played 0 times' }),
    );
    expect(screen.getByRole('status').textContent).toContain('Correct.');
    expect(screen.getByText('Correct', { selector: '.answer__tag' })).toBeDefined();
    expect(services.sound.played.at(-1)).toBe('correct');
    expect(services.sound.unlocked).toBe(1);
    const next = screen.getByRole('button', { name: /Continue now/ });
    expect(document.activeElement).toBe(next);
    const answers = screen.getAllByRole<HTMLButtonElement>('button', { name: /^Played/ });
    for (const button of answers) {
      expect(button.disabled).toBe(true);
    }
    expect(screen.getByText('1 of 1 correct')).toBeDefined();
  });

  test('shows the right count and your answer after a wrong one', async () => {
    const { advance, expected, services } = setup();
    await advance(FIRST_QUESTION_AT);
    const wrong = rightAnswer(expected, 8) === 0 ? 1 : 0;
    fireEvent.click(screen.getAllByRole('button', { name: /^Played/ })[wrong]!);
    expect(screen.getByRole('status').textContent).toContain('Not quite.');
    expect(screen.getByRole('status').textContent).toContain(`You said ${wrong}.`);
    expect(screen.getByText('Your answer')).toBeDefined();
    expect(services.haptics.patterns).toHaveLength(1);
    expect(screen.getByText('0 of 1 correct')).toBeDefined();
  });

  test('counts running out of time as wrong', async () => {
    const { advance } = setup();
    await advance(FIRST_QUESTION_AT + ONE_DECK.answerMs);
    expect(screen.getByRole('status').textContent).toContain('Time ran out.');
  });

  test("gives the round's own answer time and says so", async () => {
    const { advance } = setup({ ...ONE_DECK, answerMs: 3000 });
    await advance(FIRST_QUESTION_AT);
    expect(screen.getByRole('status').textContent).toEndWith('3 seconds.');
    expect(screen.getByText(/No answer in 3 seconds counts as wrong/)).toBeDefined();
    await advance(3000);
    expect(screen.getByRole('status').textContent).toContain('Time ran out.');
  });

  test('moves on straight away with Continue now', async () => {
    const { advance } = setup();
    await advance(FIRST_QUESTION_AT);
    fireEvent.click(screen.getAllByRole('button', { name: /^Played/ })[0]!);
    fireEvent.click(screen.getByRole('button', { name: /Continue now/ }));
    expect(banner()).toBeNull();
    await advance(CARD_GAP_MS);
    expect(screen.getByRole('banner').textContent).toContain('Card 9 of 52');
  });

  test('moves on by itself once the feedback time is up', async () => {
    const { advance } = setup();
    await advance(FIRST_QUESTION_AT + ONE_DECK.answerMs);
    expect(banner()).not.toBeNull();
    await advance(FEEDBACK_MS.wrong - 1);
    expect(banner()).not.toBeNull();
    await advance(1 + CARD_GAP_MS);
    expect(banner()).toBeNull();
    expect(screen.getByRole('banner').textContent).toContain('Card 9 of 52');
  });

  test('answers and continues from the keyboard', async () => {
    const { advance } = setup();
    await advance(FIRST_QUESTION_AT);
    fireEvent.keyDown(document, { key: 'x' });
    expect(banner()).toBeNull();
    fireEvent.keyDown(document, { key: '1' });
    expect(banner()).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(banner()).toBeNull();
  });

  test('ignores keys that do not answer', async () => {
    const { advance } = setup();
    await advance(FIRST_QUESTION_AT);
    fireEvent.keyDown(document, { key: '7' });
    // One deck: a card can be played at most once, so 2 isn't an answer.
    fireEvent.keyDown(document, { key: '2' });
    fireEvent.keyDown(document, { key: '1', ctrlKey: true });
    fireEvent.keyDown(document, { key: '1', metaKey: true });
    fireEvent.keyDown(document, { key: '1', altKey: true });
    fireEvent.keyDown(document, { key: '1', repeat: true });
    expect(banner()).toBeNull();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByRole('heading', { name: /How many times/ })).toBeDefined();
  });

  test('ends the round with Escape', () => {
    const { props } = setup();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onExit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('ends the round from the close button', () => {
    const { props, services } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'End round' }));
    expect(props.onExit).toHaveBeenCalledTimes(1);
    expect(services.scheduler.pending).toBe(0);
  });

  test('stops the round when the player leaves the app', async () => {
    const { advance, props, services } = setup();
    await advance(0);
    await act(() => {
      dispatchEvent(new Event('blur'));
    });
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Round stopped' });
    expect(dialog.open).toBe(true);
    expect(services.scheduler.pending).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'New round' }));
    expect(props.onRestart).toHaveBeenCalledTimes(1);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(props.onExit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(props.onExit).toHaveBeenCalledTimes(2);
  });

  test.each([
    [1, 2],
    [2, 3],
    [4, 5],
    [5, 3],
    [6, 4],
    [8, 5],
  ] as const)(
    'offers counts from 0 up to the number of decks: %p, in rows of %p',
    async (decks, columns) => {
      const { advance } = setup({
        decks,
        depth: 100,
        cardMs: 1500,
        answerMs: 5000,
        firstQuestion: 8,
        minGap: 3,
        maxGap: 5,
        questionMix: 'counts',
      });
      await advance(FIRST_QUESTION_AT);
      const buttons = screen.getAllByRole('button', { name: /^Played/ });
      expect(buttons).toHaveLength(decks + 1);
      expect(buttons.at(-1)?.textContent).toBe(`Played ${decks} ${decks === 1 ? 'time' : 'times'}`);
      expect(screen.getByText(String(decks), { selector: 'kbd' })).toBeDefined();
      const answers = buttons[0]?.parentElement;
      expect(answers?.style.getPropertyValue('--answer-columns')).toBe(String(columns));
    },
  );

  test('plays a whole round and reports the result', async () => {
    const { advance, expected, props } = setup({
      decks: 1,
      depth: 100,
      cardMs: 800,
      answerMs: 5000,
      firstQuestion: 8,
      minGap: 3,
      maxGap: 5,
      questionMix: 'counts',
    });
    for (
      let step = 0;
      step < 2000 && (props.onFinish as ReturnType<typeof mock>).mock.calls.length === 0;
      step += 1
    ) {
      const heading = screen.queryByRole('heading', { name: /How many times/ });
      if (heading === null) {
        await advance(100);
      } else {
        const dealt = Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'));
        fireEvent.keyDown(document, { key: String(rightAnswer(expected, dealt)) });
        fireEvent.keyDown(document, { key: ' ' });
      }
    }
    expect(props.onFinish).toHaveBeenCalledTimes(1);
    const finished = (props.onFinish as ReturnType<typeof mock>).mock.calls[0]?.[0] as RoundState;
    expect(finished.phase).toBe('finished');
    expect(finished.answers.every((entry) => entry.given === entry.question.answer)).toBe(true);
  });

  test('asks which of four cards has been played the most', async () => {
    const { advance } = setup(MIXED);
    await untilWhich(advance, 'most');
    expect(choiceButtons()).toHaveLength(4);
    expect(document.querySelector('.play__question-card')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Played/ })).toBeNull();
    expect(screen.getByRole('status').textContent).toMatch(
      /^Which of these cards has been played the most\? .+ of .+, or .+ of \w+\. 5 seconds\.$/,
    );
    expect(screen.getByText(/to pick a card/).textContent).toBe(
      ' Press 1–4 to pick a card, Esc to end.',
    );
  });

  test('confirms the right card and shows how often each was played', async () => {
    const { advance, expected, services } = setup(MIXED);
    await untilWhich(advance, 'most');
    const counts = choiceCounts(expected);
    const right = counts.indexOf(Math.max(...counts));
    const name = choiceButtons()[right]?.querySelector('[role="img"]')?.getAttribute('aria-label');
    fireEvent.click(choiceButtons()[right]!);
    expect(screen.getByRole('status').textContent).toBe(
      `Correct. The ${name} was played the most, ${timesLabel(counts[right]!)}. Nice.`,
    );
    expect(services.sound.played.at(-1)).toBe('correct');
    expect(
      choiceButtons().map((button) => button.querySelector('.answer__count')?.textContent),
    ).toEqual(counts.map((count) => `Played ${timesLabel(count)}`));
    expect(choiceButtons()[right]?.textContent).toContain('Correct');
    expect(choiceButtons().every((button) => button.disabled)).toBe(true);
  });

  test('names the card picked after a wrong pick', async () => {
    const { advance, expected } = setup(MIXED);
    await untilWhich(advance, 'unplayed');
    const counts = choiceCounts(expected);
    const right = counts.indexOf(0);
    const wrong = (right + 1) % 4;
    const names = choiceButtons().map((button) =>
      button.querySelector('[role="img"]')?.getAttribute('aria-label'),
    );
    fireEvent.keyDown(document, { key: String(wrong + 1) });
    expect(screen.getByRole('status').textContent).toBe(
      `Not quite. The ${names[right]} hadn't been played. You picked the ${names[wrong]}, played ${timesLabel(counts[wrong]!)}.`,
    );
    expect(choiceButtons()[wrong]?.textContent).toContain('Your answer');
  });

  test('picks a card only with keys 1 to 4', async () => {
    const { advance } = setup(MIXED);
    await untilWhich(advance, 'most');
    fireEvent.keyDown(document, { key: '0' });
    fireEvent.keyDown(document, { key: '5' });
    expect(banner()).toBeNull();
    fireEvent.keyDown(document, { key: '4' });
    expect(banner()).not.toBeNull();
    expect(choiceButtons()[3]?.className).toMatch(/answer--(correct|wrong)/);
  });

  test('plays a whole mixed round and reports the result', async () => {
    const { advance, expected, props } = setup({ ...MIXED, cardMs: 800 });
    const onFinish = props.onFinish as ReturnType<typeof mock>;
    for (let step = 0; step < 3000 && onFinish.mock.calls.length === 0; step += 1) {
      if (screen.queryByRole('heading', { name: /How many times/ }) !== null) {
        fireEvent.keyDown(document, { key: String(rightAnswer(expected, dealtSoFar())) });
        fireEvent.keyDown(document, { key: ' ' });
      } else if (screen.queryByRole('heading', { name: /^Which/ }) === null) {
        await advance(100);
      } else {
        const counts = choiceCounts(expected);
        const isMost = screen.queryByRole('heading', { name: PROMPTS.most }) !== null;
        const right = counts.indexOf(isMost ? Math.max(...counts) : 0);
        fireEvent.keyDown(document, { key: String(right + 1) });
        fireEvent.keyDown(document, { key: ' ' });
      }
    }
    const finished = onFinish.mock.calls[0]?.[0] as RoundState;
    expect(finished.phase).toBe('finished');
    expect(finished.answers.every((entry) => entry.given === entry.question.answer)).toBe(true);
    const kinds = new Set(finished.answers.map((entry) => entry.question.kind));
    expect(kinds.size).toBe(3);
  });

  test('stops all timers when closed', async () => {
    const { services, unmount } = setup();
    await act(() => {
      unmount();
    });
    expect(services.scheduler.pending).toBe(0);
  });
});
