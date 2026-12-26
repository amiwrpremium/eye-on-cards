import type { JSX } from 'preact';
import { useState } from 'preact/hooks';

import type { Backup } from '../../domain/backup.ts';
import type { Card } from '../../domain/cards.ts';
import {
  ANSWER_MS_OPTIONS,
  ANSWER_MS_RANGE,
  CARD_DISPLAY_MS,
  CARD_MS_RANGE,
  DECK_OPTIONS,
  DECK_RANGE,
  DEPTH_OPTIONS,
  DEPTH_RANGE,
  FIRST_QUESTION_OPTIONS,
  FIRST_QUESTION_RANGE,
  FREQUENCY_OPTIONS,
  QUESTION_GAPS,
  QUESTION_GAP_RANGE,
  QUESTION_MIX_OPTIONS,
  SPEED_OPTIONS,
  frequencyFor,
  speedFor,
  type RoundConfig,
} from '../../domain/rules.ts';
import {
  DEFAULT_SETTINGS,
  THEME_OPTIONS,
  type Settings,
  type Theme,
} from '../../domain/settings.ts';
import { BackupControls } from '../components/backup-controls.tsx';
import { Dialog } from '../components/dialog.tsx';
import { Icon } from '../components/icon.tsx';
import { ManualInstallSteps } from '../components/install-steps.tsx';
import { PlayingCard } from '../components/playing-card.tsx';
import { RangeSlider } from '../components/range-slider.tsx';
import { SegmentedControl } from '../components/segmented-control.tsx';
import { Slider } from '../components/slider.tsx';
import { ToggleRow } from '../components/toggle-row.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import {
  answerTimeHint,
  deckHint,
  deckLabel,
  depthHint,
  depthLabel,
  formatSeconds,
  frequencyLabel,
  gapHint,
  questionMixHint,
  questionMixLabel,
  speedHint,
  speedLabel,
  speedName,
  speedSeconds,
} from '../format.ts';
import { DISCLAIMER } from '../disclaimer.ts';
import { useDocumentTitle, useFocusOnMount } from '../hooks.ts';

/** What the App section can offer on this device. */
export type InstallState =
  | { readonly kind: 'prompt'; readonly onInstall: () => void }
  | { readonly kind: 'manual' }
  | { readonly kind: 'installed' }
  | { readonly kind: 'unavailable' };

export interface SettingsScreenProps {
  readonly settings: Settings;
  readonly version: string;
  readonly install: InstallState;
  readonly onChange: (settings: Settings) => void;
  readonly onResetScores: () => void;
  /** Saves settings and best scores to a backup file. */
  readonly onExport: () => void;
  /** Restores a confirmed backup. */
  readonly onImport: (backup: Backup) => void;
  readonly onBack: () => void;
}

const THEME_LABELS: Readonly<Record<Theme, string>> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

const THEME_SEGMENTS = THEME_OPTIONS.map((theme) => ({ value: theme, label: THEME_LABELS[theme] }));

const DECK_SEGMENTS = DECK_OPTIONS.map((decks) => ({ value: decks, label: String(decks) }));
const DEPTH_SEGMENTS = DEPTH_OPTIONS.map((depth) => ({ value: depth, label: depthLabel(depth) }));
const ANSWER_SEGMENTS = ANSWER_MS_OPTIONS.map((answerMs) => ({
  value: answerMs,
  label: formatSeconds(answerMs),
  accessibleName: answerTimeHint(answerMs),
}));
// Five word labels don't fit a phone, so segments show the seconds and screen readers hear both.
const SPEED_SEGMENTS = SPEED_OPTIONS.map((speed) => ({
  value: speed,
  label: speedSeconds(CARD_DISPLAY_MS[speed]),
  accessibleName: `${speedName(speed)}, ${speedHint(CARD_DISPLAY_MS[speed])}`,
}));
/** "Normal" for a speed button's time, or the exact time when the slider set it. */
function speedHintFor(cardMs: number): string {
  return speedFor(cardMs) === null ? speedHint(cardMs) : speedLabel(cardMs);
}

const FIRST_QUESTION_SEGMENTS = FIRST_QUESTION_OPTIONS.map((cards) => ({
  value: cards,
  label: String(cards),
}));
const FREQUENCY_SEGMENTS = FREQUENCY_OPTIONS.map((frequency) => ({
  value: frequency,
  label: frequencyLabel(frequency),
}));
const QUESTION_MIX_SEGMENTS = QUESTION_MIX_OPTIONS.map((mix) => ({
  value: mix,
  label: questionMixLabel(mix),
}));

/** What each setting does, behind its info button. */
const HELP = {
  decks:
    'How many 52-card decks are shuffled together. A card can be played once per deck, so the answers go from 0 up to the number of decks. Pick one, or slide up to 8, a full casino shoe.',
  depth:
    'How much of the shoe is dealt before the round ends. Below 100%, the round stops before the last cards, like a casino that reshuffles early, so the end of the shoe tells you nothing. Pick one, or slide anywhere from 25% to 100%.',
  answerMs:
    'How long you have to answer each question. No answer in time counts as wrong. Pick one, or slide anywhere from 2 to 15 seconds.',
  speed:
    'How long each card stays on screen before the next one replaces it. The shorter, the harder. Pick a speed, or slide to any time from 0.3 seconds to 10.',
  firstQuestion:
    'How many cards are dealt before the first question. Much earlier, almost every answer would be 0. Pick one, or slide to any number from 3 to 30.',
  frequency:
    "How many cards are dealt between one question and the next. Each gap is picked at random in this range, so you can't tell when the next question is coming. Pick one, or drag the two ends anywhere from 1 to 10 cards. With both ends together, every gap is the same.",
  questionMix:
    "Counts asks how many times a card has been played. Mixed also shows four cards and asks which was played the most, or which hasn't been played yet.",
  theme: 'Light or dark. System follows your device, and changes when it does.',
} as const;

const PREVIEW_CARDS: readonly Card[] = [
  { rank: 'A', suit: 'spades' },
  { rank: 'A', suit: 'hearts' },
  { rank: 'A', suit: 'diamonds' },
  { rank: 'A', suit: 'clubs' },
];

function InstallRow({ install }: { readonly install: InstallState }): JSX.Element | null {
  switch (install.kind) {
    case 'prompt': {
      return (
        <div class="settings-row">
          <div class="settings-row__text">
            <span>Install app</span>
            <span class="muted">Full screen, works offline</span>
          </div>
          <button type="button" class="button button--outlined" onClick={install.onInstall}>
            <Icon name="download" size={18} />
            Install
          </button>
        </div>
      );
    }
    case 'manual': {
      return (
        <div class="settings-row">
          <div class="settings-row__text">
            <span>Install app</span>
            <span class="muted">
              <ManualInstallSteps />
            </span>
          </div>
        </div>
      );
    }
    case 'installed': {
      return (
        <div class="settings-row">
          <span>Installed on this device</span>
        </div>
      );
    }
    case 'unavailable': {
      return null;
    }
  }
}

export function SettingsScreen({
  settings,
  version,
  install,
  onChange,
  onResetScores,
  onExport,
  onImport,
  onBack,
}: SettingsScreenProps): JSX.Element {
  useDocumentTitle('Settings');
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [isConfirmingReset, setConfirmingReset] = useState(false);
  const [hasReset, setHasReset] = useState(false);
  const [isConfirmingDefaults, setConfirmingDefaults] = useState(false);
  const [hasRestoredDefaults, setHasRestoredDefaults] = useState(false);

  const update = (patch: Partial<Settings>): void => {
    onChange({ ...settings, ...patch });
  };
  const updateRound = (patch: Partial<RoundConfig>): void => {
    update({ round: { ...settings.round, ...patch } });
  };
  const { round } = settings;

  return (
    <div class="screen">
      <TopBar
        leading={<IconButton icon="back" label="Back" onClick={onBack} />}
        title={
          <h1 class="screen__heading" ref={heading} tabIndex={-1}>
            Settings
          </h1>
        }
      />
      <main class="screen__main settings">
        <section class="settings__section" aria-labelledby="round-title">
          <h2 class="settings__title" id="round-title">
            Round
          </h2>
          <div class="tile settings__group">
            <div class="settings__padded settings__stack">
              <SegmentedControl
                legend="Decks"
                hint={deckHint(round.decks)}
                help={HELP.decks}
                name="decks"
                options={DECK_SEGMENTS}
                value={DECK_SEGMENTS.find((option) => option.value === round.decks)?.value ?? null}
                onChange={(decks) => {
                  updateRound({ decks });
                }}
              >
                <Slider
                  label="Number of decks"
                  min={DECK_RANGE.min}
                  max={DECK_RANGE.max}
                  step={DECK_RANGE.step}
                  value={round.decks}
                  valueText={deckLabel}
                  ends={[String(DECK_RANGE.min), String(DECK_RANGE.max)]}
                  onChange={(decks) => {
                    updateRound({ decks });
                  }}
                />
              </SegmentedControl>
              <SegmentedControl
                legend="Shoe depth"
                hint={depthHint(round)}
                help={HELP.depth}
                name="depth"
                options={DEPTH_SEGMENTS}
                value={DEPTH_SEGMENTS.find((option) => option.value === round.depth)?.value ?? null}
                onChange={(depth) => {
                  updateRound({ depth });
                }}
              >
                <Slider
                  label="Share of the shoe dealt"
                  min={DEPTH_RANGE.min}
                  max={DEPTH_RANGE.max}
                  step={DEPTH_RANGE.step}
                  value={round.depth}
                  valueText={(depth) => depthHint({ decks: round.decks, depth })}
                  ends={[depthLabel(DEPTH_RANGE.min), depthLabel(DEPTH_RANGE.max)]}
                  onChange={(depth) => {
                    updateRound({ depth });
                  }}
                />
              </SegmentedControl>
              <SegmentedControl
                legend="Speed"
                hint={speedHintFor(round.cardMs)}
                help={HELP.speed}
                name="speed"
                options={SPEED_SEGMENTS}
                value={speedFor(round.cardMs)}
                onChange={(speed) => {
                  updateRound({ cardMs: CARD_DISPLAY_MS[speed] });
                }}
              >
                <Slider
                  label="Seconds per card"
                  min={CARD_MS_RANGE.min}
                  max={CARD_MS_RANGE.max}
                  step={CARD_MS_RANGE.step}
                  value={round.cardMs}
                  valueText={speedHint}
                  ends={[speedSeconds(CARD_MS_RANGE.min), speedSeconds(CARD_MS_RANGE.max)]}
                  onChange={(cardMs) => {
                    updateRound({ cardMs });
                  }}
                />
              </SegmentedControl>
              <SegmentedControl
                legend="Answer time"
                hint={answerTimeHint(round.answerMs)}
                help={HELP.answerMs}
                name="answer-time"
                options={ANSWER_SEGMENTS}
                value={
                  ANSWER_SEGMENTS.find((option) => option.value === round.answerMs)?.value ?? null
                }
                onChange={(answerMs) => {
                  updateRound({ answerMs });
                }}
              >
                <Slider
                  label="Seconds to answer"
                  min={ANSWER_MS_RANGE.min}
                  max={ANSWER_MS_RANGE.max}
                  step={ANSWER_MS_RANGE.step}
                  value={round.answerMs}
                  valueText={answerTimeHint}
                  ends={[formatSeconds(ANSWER_MS_RANGE.min), formatSeconds(ANSWER_MS_RANGE.max)]}
                  onChange={(answerMs) => {
                    updateRound({ answerMs });
                  }}
                />
              </SegmentedControl>
              <SegmentedControl
                legend="First question after"
                hint={`${round.firstQuestion} cards`}
                help={HELP.firstQuestion}
                name="first-question"
                options={FIRST_QUESTION_SEGMENTS}
                value={
                  FIRST_QUESTION_SEGMENTS.find((option) => option.value === round.firstQuestion)
                    ?.value ?? null
                }
                onChange={(firstQuestion) => {
                  updateRound({ firstQuestion });
                }}
              >
                <Slider
                  label="Cards before the first question"
                  min={FIRST_QUESTION_RANGE.min}
                  max={FIRST_QUESTION_RANGE.max}
                  step={FIRST_QUESTION_RANGE.step}
                  value={round.firstQuestion}
                  valueText={(value) => `${value} cards`}
                  ends={[String(FIRST_QUESTION_RANGE.min), String(FIRST_QUESTION_RANGE.max)]}
                  onChange={(firstQuestion) => {
                    updateRound({ firstQuestion });
                  }}
                />
              </SegmentedControl>
              <SegmentedControl
                legend="Questions"
                hint={gapHint(round)}
                help={HELP.frequency}
                name="frequency"
                options={FREQUENCY_SEGMENTS}
                value={frequencyFor(round.minGap, round.maxGap)}
                onChange={(frequency) => {
                  const { min, max } = QUESTION_GAPS[frequency];
                  updateRound({ minGap: min, maxGap: max });
                }}
              >
                <RangeSlider
                  labels={['Fewest cards between questions', 'Most cards between questions']}
                  min={QUESTION_GAP_RANGE.min}
                  max={QUESTION_GAP_RANGE.max}
                  step={QUESTION_GAP_RANGE.step}
                  low={round.minGap}
                  high={round.maxGap}
                  valueText={(value) => (value === 1 ? '1 card' : `${value} cards`)}
                  ends={[String(QUESTION_GAP_RANGE.min), String(QUESTION_GAP_RANGE.max)]}
                  onChange={(minGap, maxGap) => {
                    updateRound({ minGap, maxGap });
                  }}
                />
              </SegmentedControl>
              <SegmentedControl
                legend="Question types"
                hint={questionMixHint(round.questionMix)}
                help={HELP.questionMix}
                name="question-mix"
                options={QUESTION_MIX_SEGMENTS}
                value={round.questionMix}
                onChange={(questionMix) => {
                  updateRound({ questionMix });
                }}
              />
            </div>
          </div>
          <p class="settings__note muted">
            Best scores are kept for each exact combination of these rules, slider values included.
          </p>
        </section>

        <section class="settings__section" aria-labelledby="appearance-title">
          <h2 class="settings__title" id="appearance-title">
            Appearance
          </h2>
          <div class="tile settings__group">
            <div class="settings__padded">
              <SegmentedControl
                legend="Theme"
                help={HELP.theme}
                name="theme"
                options={THEME_SEGMENTS}
                value={settings.theme}
                onChange={(theme) => {
                  update({ theme });
                }}
              />
            </div>
            <ToggleRow
              label="Four-color suits"
              description="Diamonds blue and clubs green"
              isOn={settings.fourColorSuits}
              onChange={(fourColorSuits) => {
                update({ fourColorSuits });
              }}
            >
              <span class="suit-preview" aria-hidden="true">
                {PREVIEW_CARDS.map((card) => (
                  <PlayingCard key={card.suit} card={card} variant="mini" />
                ))}
              </span>
            </ToggleRow>
          </div>
        </section>

        <section class="settings__section" aria-labelledby="feedback-title">
          <h2 class="settings__title" id="feedback-title">
            Feedback
          </h2>
          <div class="tile settings__group">
            <ToggleRow
              label="Sound"
              description="Deal, right and wrong sounds"
              isOn={settings.sound}
              onChange={(sound) => {
                update({ sound });
              }}
            />
            <ToggleRow
              label="Vibrate on wrong answer"
              description="On devices that support it"
              isOn={settings.vibrate}
              onChange={(vibrate) => {
                update({ vibrate });
              }}
            />
          </div>
        </section>

        <section class="settings__section" aria-labelledby="data-title">
          <h2 class="settings__title" id="data-title">
            Your data
          </h2>
          <div class="tile settings__group">
            <div class="settings-row">
              <div class="settings-row__text">
                <span>Stored on this device</span>
                <span class="muted">No account. Nothing is sent anywhere.</span>
              </div>
            </div>
            <BackupControls onExport={onExport} onImport={onImport} />
            <div class="settings-row">
              <button
                type="button"
                class="button button--text button--danger"
                onClick={() => {
                  setConfirmingReset(true);
                }}
              >
                Reset best scores
              </button>
              {hasReset && (
                <span class="muted" role="status">
                  Best scores cleared
                </span>
              )}
            </div>
            <div class="settings-row">
              <button
                type="button"
                class="button button--text"
                onClick={() => {
                  setConfirmingDefaults(true);
                }}
              >
                Restore default settings
              </button>
              {hasRestoredDefaults && (
                <span class="muted" role="status">
                  Settings restored
                </span>
              )}
            </div>
          </div>
        </section>

        <section class="settings__section" aria-labelledby="app-title">
          <h2 class="settings__title" id="app-title">
            App
          </h2>
          <div class="tile settings__group">
            <InstallRow install={install} />
            <div class="settings-row">
              <span class="muted">Version {version} · Works offline</span>
            </div>
          </div>
        </section>

        <section class="settings__section" aria-labelledby="about-title">
          <h2 class="settings__title" id="about-title">
            About
          </h2>
          <p class="tile settings__about">{DISCLAIMER}</p>
        </section>
      </main>

      <Dialog
        open={isConfirmingReset}
        labelledBy="reset-title"
        describedBy="reset-body"
        onCancel={() => {
          setConfirmingReset(false);
        }}
      >
        <h2 class="dialog__title" id="reset-title">
          Reset best scores?
        </h2>
        <p class="dialog__body" id="reset-body">
          This clears every best score on this device. It can't be undone.
        </p>
        <div class="dialog__actions">
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              setConfirmingReset(false);
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            class="button button--text button--danger"
            onClick={() => {
              onResetScores();
              setConfirmingReset(false);
              setHasReset(true);
            }}
          >
            Reset
          </button>
        </div>
      </Dialog>

      <Dialog
        open={isConfirmingDefaults}
        labelledBy="defaults-title"
        describedBy="defaults-body"
        onCancel={() => {
          setConfirmingDefaults(false);
        }}
      >
        <h2 class="dialog__title" id="defaults-title">
          Restore default settings?
        </h2>
        <p class="dialog__body" id="defaults-body">
          Every setting goes back to how the app started: round rules, theme, suit colors, sound and
          vibration. Best scores stay as they are.
        </p>
        <div class="dialog__actions">
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              setConfirmingDefaults(false);
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              onChange(DEFAULT_SETTINGS);
              setConfirmingDefaults(false);
              setHasRestoredDefaults(true);
            }}
          >
            Restore
          </button>
        </div>
      </Dialog>
    </div>
  );
}
