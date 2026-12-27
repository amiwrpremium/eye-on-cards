import type { JSX } from 'preact';

import { bestFor, type BestScores } from '../../domain/best-scores.ts';
import type { RoundConfig } from '../../domain/rules.ts';
import type { ResolvedTheme } from '../../domain/settings.ts';
import { AppLogo, Icon } from '../components/icon.tsx';
import { ManualInstallSteps } from '../components/install-steps.tsx';
import { CardBack, PlayingCard } from '../components/playing-card.tsx';
import { IconButton, TopBar } from '../components/top-bar.tsx';
import { percentLabel, questionsSummary, roundRulesLabel } from '../format.ts';
import { APP_NAME, useDocumentTitle, useFocusOnMount } from '../hooks.ts';

/** What Home can offer to help install the app. */
export type InstallOffer =
  /** The browser can install it: the card has an Install button. */
  | { readonly kind: 'prompt'; readonly onInstall: () => void; readonly onDismiss: () => void }
  /** Safari on iPhone and iPad can't: the card shows the Share menu steps. */
  | { readonly kind: 'manual'; readonly onDismiss: () => void };

export interface HomeScreenProps {
  readonly round: RoundConfig;
  readonly bestScores: BestScores;
  readonly theme: ResolvedTheme;
  /** Opens Settings, where the round rules are. */
  readonly onEditRules: () => void;
  readonly onToggleTheme: () => void;
  readonly onStart: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenHowTo: () => void;
  /** Shown when this device can install the app. */
  readonly installOffer?: InstallOffer;
}

export function HomeScreen({
  round,
  bestScores,
  theme,
  onEditRules,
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

        {/* The rules and the best score for them, together on one panel. */}
        <section class="tile home-panel" aria-labelledby="rules-title">
          <div class="home-panel__head">
            <h2 class="home-panel__title" id="rules-title">
              Round rules
            </h2>
            <button
              type="button"
              class="button button--outlined home-panel__change"
              aria-label="Change round rules"
              onClick={onEditRules}
            >
              Change
            </button>
          </div>
          <p class="home-panel__rules">{roundRulesLabel(round)}</p>
          <p class="home-panel__detail">{questionsSummary(round)}</p>
          <div class="home-panel__best">
            <div class="home-panel__best-text">
              <span class="home-panel__best-label">Best score</span>
              <span class="home-panel__best-combo">With these rules</span>
            </div>
            <span class="home-panel__best-value">{percentLabel(bestFor(bestScores, round))}</span>
          </div>
        </section>

        <div class="home__footer">
          <div class="home__actions">
            <button type="button" class="button button--filled button--large" onClick={onStart}>
              <Icon name="play" size={20} />
              Start round
            </button>
            <button type="button" class="button button--text" onClick={onOpenHowTo}>
              How to play
            </button>
          </div>

          {/* Last, so Start round stays on screen on short phones. */}
          {installOffer !== undefined && (
            <section class="install-card" aria-labelledby="install-title">
              <AppLogo size={40} />
              <div class="install-card__text">
                <h2 class="install-card__title" id="install-title">
                  Install {APP_NAME}
                </h2>
                <p class="install-card__body">Opens full screen and works offline.</p>
                {installOffer.kind === 'manual' && (
                  <p class="install-card__body">
                    <ManualInstallSteps />
                  </p>
                )}
              </div>
              <div class="install-card__actions">
                <button type="button" class="button button--text" onClick={installOffer.onDismiss}>
                  Not now
                </button>
                {installOffer.kind === 'prompt' && (
                  <button
                    type="button"
                    class="button button--filled"
                    onClick={installOffer.onInstall}
                  >
                    Install
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
