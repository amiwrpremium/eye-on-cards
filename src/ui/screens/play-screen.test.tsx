import { act, fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { createTestServices, type TestServices } from '../../../test/support/services.ts';
import { cardName } from '../../domain/cards.ts';
import { mulberry32 } from '../../domain/random.ts';
import { startRound, type RoundState } from '../../domain/round.ts';
import {
  ANSWER_TIME_MS,
  CARD_DISPLAY_MS,
  CARD_GAP_MS,
  FEEDBACK_MS,
  SHUFFLE_MS,
  type RoundConfig,
} from '../../domain/rules.ts';
import { ServicesContext } from '../services.tsx';
import { PlayScreen, type PlayScreenProps } from './play-screen.tsx';

const SEED = 7;
const ONE_DECK: RoundConfig = {
  decks: 1,
  speed: 'normal',
  firstQuestion: 8,
  frequency: 'normal',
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
    ).toEqual([
      'Played 0 times',
      'Played 1 time',
      'Played 2 times',
      'Played 3 times',
      'Played 4 times',
    ]);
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
    await advance(FIRST_QUESTION_AT + ANSWER_TIME_MS);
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
    await advance(FIRST_QUESTION_AT + ANSWER_TIME_MS);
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

  test('offers the same five answers whatever the decks', async () => {
    const { advance } = setup({
      decks: 2,
      speed: 'normal',
      firstQuestion: 8,
      frequency: 'normal',
      questionMix: 'counts',
    });
    await advance(FIRST_QUESTION_AT);
    expect(screen.getAllByRole('button', { name: /^Played/ })).toHaveLength(5);
    expect(screen.getByText('4', { selector: 'kbd' })).toBeDefined();
  });

  test('plays a whole round and reports the result', async () => {
    const { advance, expected, props } = setup({
      decks: 1,
      speed: 'fast',
      firstQuestion: 8,
      frequency: 'normal',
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

  test('stops all timers when closed', async () => {
    const { services, unmount } = setup();
    await act(() => {
      unmount();
    });
    expect(services.scheduler.pending).toBe(0);
  });
});
