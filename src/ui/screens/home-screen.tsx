import type { JSX } from 'preact';

import { bestFor, type BestScores } from '../../domain/best-scores.ts';
import { DECK_OPTIONS, SPEED_OPTIONS, type RoundConfig } from '../../domain/rules.ts';
import type { ResolvedTheme } from '../../infrastructure/theme.ts';
import { AppLogo, Icon } from '../components/icon.tsx';
import { CardBack, PlayingCard } from '../components/playing-card.tsx';
import { SegmentedControl } from '../components/segmented-control.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import { configLabel, percentLabel, speedHint, speedLabel } from '../format.ts';
import { APP_NAME, useDocumentTitle, useFocusOnMount } from '../hooks.ts';

export interface HomeScreenProps {
  readonly round: RoundConfig;
  readonly bestScores: BestScores;
  readonly theme: ResolvedTheme;
  readonly onRoundChange: (round: RoundConfig) => void;
  readonly onToggleTheme: () => void;
  readonly onStart: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenHowTo: () => void;
  /** Shown when the browser offers to install the app. */
  readonly installOffer?: {
    readonly onInstall: () => void;
    readonly onDismiss: () => void;
  };
}

const DECK_SEGMENTS = DECK_OPTIONS.map((decks) => ({ value: decks, label: String(decks) }));
const SPEED_SEGMENTS = SPEED_OPTIONS.map((speed) => ({ value: speed, label: speedLabel(speed) }));

export function HomeScreen({
  round,
  bestScores,
  theme,
  onRoundChange,
  onToggleTheme,
  onStart,
  onOpenSettings,
  onOpenHowTo,
  installOffer,
}: HomeScreenProps): JSX.Element {
  useDocumentTitle(null);
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <div class="screen">
      <TopBar
        title={
          <span class="brand">
            <AppLogo />
            <span class="brand__name">{APP_NAME}</span>
          </span>
        }
        trailing={
          <>
            <IconButton
              icon={nextTheme === 'dark' ? 'moon' : 'sun'}
              label={`Switch to ${nextTheme} theme`}
              onClick={onToggleTheme}
            />
            <IconButton icon="settings" label="Settings" onClick={onOpenSettings} />
          </>
        }
      />
      <main class="screen__main home">
        <div class="home__hero" aria-hidden="true">
          <CardBack class="home__hero-back" />
          <PlayingCard card={{ rank: 'A', suit: 'hearts' }} class="home__hero-face" />
        </div>

        <div class="home__intro">
          <h1 class="home__title" ref={heading} tabIndex={-1}>
            Remember every card played.
          </h1>
          <p class="home__lead">
            Cards are dealt one by one. Every few cards, say how many times one was played.
          </p>
        </div>

        <div class="home__options">
          <SegmentedControl
            legend="Decks"
            name="decks"
            options={DECK_SEGMENTS}
            value={round.decks}
            onChange={(decks) => {
              onRoundChange({ ...round, decks });
            }}
          />
          <SegmentedControl
            legend="Speed"
            hint={speedHint(round.speed)}
            name="speed"
            options={SPEED_SEGMENTS}
            value={round.speed}
            onChange={(speed) => {
              onRoundChange({ ...round, speed });
            }}
          />
        </div>

        <div class="home__footer">
          {installOffer !== undefined && (
            <section class="install-card" aria-labelledby="install-title">
              <AppLogo size={40} />
              <div class="install-card__text">
                <h2 class="install-card__title" id="install-title">
                  Install {APP_NAME}
                </h2>
                <p class="install-card__body">Opens full screen and works offline.</p>
              </div>
              <div class="install-card__actions">
                <button type="button" class="button button--text" onClick={installOffer.onDismiss}>
                  Not now
                </button>
                <button
                  type="button"
                  class="button button--filled"
                  onClick={installOffer.onInstall}
                >
                  Install
                </button>
              </div>
            </section>
          )}

          <div class="tile best-tile">
            <div class="best-tile__text">
              <span class="best-tile__label">Best score</span>
              <span class="best-tile__combo">{configLabel(round)}</span>
            </div>
            <span class="best-tile__value">{percentLabel(bestFor(bestScores, round))}</span>
          </div>

          <div class="home__actions">
            <button type="button" class="button button--filled button--large" onClick={onStart}>
              <Icon name="play" size={20} />
              Start round
            </button>
            <button type="button" class="button button--text" onClick={onOpenHowTo}>
              How to play
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
