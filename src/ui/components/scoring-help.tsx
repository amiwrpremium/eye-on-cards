import type { JSX } from 'preact';

import { choiceCount } from '../../domain/questions.ts';
import {
  DEFAULT_ROUND_CONFIG,
  DECK_RANGE,
  RECENT_CARDS_SKIPPED,
  WHICH_CARD_CHOICES,
} from '../../domain/rules.ts';
import { deckLabel, formatDuration } from '../format.ts';

function countChance(decks: number): string {
  return `1 in ${choiceCount('count', decks)} with ${deckLabel(decks)}`;
}

/** "1 in 2 with 1 deck, 1 in 3 with 2 decks and so on, up to 1 in 9 with 8 decks" */
function countChances(): string {
  const { min, max } = DECK_RANGE;
  return `${countChance(min)}, ${countChance(min + 1)} and so on, up to ${countChance(max)}`;
}

interface ScoringHelpProps {
  /** The round's time to answer, to name it. Left out, the help talks about any round. */
  readonly answerMs?: number;
}

/** How every number on the results screen is worked out. */
export function ScoringHelp({ answerMs }: ScoringHelpProps): JSX.Element {
  const answerTime =
    answerMs === undefined
      ? `the answer time (${formatDuration(DEFAULT_ROUND_CONFIG.answerMs)} unless you change it)`
      : formatDuration(answerMs);
  const timeUp = answerMs === undefined ? 'the answer time' : `the ${formatDuration(answerMs)}`;
  return (
    <dl class="scoring-help">
      <dt>Score</dt>
      <dd>
        The share of questions you got right. Only the exact count, or the one right card, is right.
        No answer within {answerTime} counts as wrong.
      </dd>

      <dt>Skill</dt>
      <dd>
        Your score with luck taken out. Tapping at random gets some answers right: on a count,{' '}
        {countChances()}; on a which-card question, 1 in {WHICH_CARD_CHOICES}. Skill is 0% at that
        level, 100% when every answer is right, and below 0% when you do worse than random.
      </dd>

      <dt>Chance</dt>
      <dd>
        What tapping at random would have scored on the round&apos;s questions, shown under the
        score. Skill is (score − chance) ÷ (100% − chance).
      </dd>

      <dt>Best score</dt>
      <dd>
        Your highest score for the exact round settings, so a round is only compared with rounds
        played the same way. Stopped rounds don&apos;t count. It stays on this device.
      </dd>

      <dt>Said too few, said too many</dt>
      <dd>Counts you answered below, or above, how many times the card was really played.</dd>

      <dt>Wrong card</dt>
      <dd>Which-card questions where you picked the wrong card. Only in mixed rounds.</dd>

      <dt>No answer</dt>
      <dd>Questions where {timeUp} ran out.</dd>

      <dt>Average answer time</dt>
      <dd>How long you took to answer, on average, over the questions you answered.</dd>

      <dt>What counts as played</dt>
      <dd>
        Every time that exact card, rank and suit, was dealt since the shuffle, in any deck.
        Questions are never about the last {RECENT_CARDS_SKIPPED} cards dealt.
      </dd>
    </dl>
  );
}
