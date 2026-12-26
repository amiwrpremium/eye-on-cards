import type { JSX } from 'preact';
import { useCallback, useEffect, useLayoutEffect, useState } from 'preact/hooks';

import { backupFileName, createBackup } from '../domain/backup.ts';
import { bestFor, mergeBestScores, recordScore, type BestScores } from '../domain/best-scores.ts';
import type { RoundState } from '../domain/round.ts';
import type { RoundConfig } from '../domain/rules.ts';
import { resolveTheme, type Settings } from '../domain/settings.ts';
import { summarize, type RoundSummary } from '../domain/summary.ts';
import type { ApplyUpdate, Install } from '../application/ports.ts';
import { Snackbar } from './components/snackbar.tsx';
import { useRouter } from './router.ts';
import { HomeScreen, type InstallOffer } from './screens/home-screen.tsx';
import { HowToScreen } from './screens/how-to-screen.tsx';
import { PlayScreen } from './screens/play-screen.tsx';
import { ResultsScreen } from './screens/results-screen.tsx';
import { SettingsScreen, type InstallState } from './screens/settings-screen.tsx';
import { useServices, type InstallHelp } from './services.tsx';

interface RoundResult {
  readonly state: RoundState;
  readonly summary: RoundSummary;
  readonly best: number | null;
  readonly isNewBest: boolean;
}

/** The install card Home shows, if any: the browser's own prompt comes before manual steps. */
function homeInstallOffer(
  runInstall: (() => Promise<void>) | null,
  installHelp: InstallHelp,
  onDismiss: () => void,
): InstallOffer | null {
  if (runInstall !== null) {
    return {
      kind: 'prompt',
      onInstall: () => {
        void runInstall();
      },
      onDismiss,
    };
  }
  return installHelp === 'manual' ? { kind: 'manual', onDismiss } : null;
}

/** The app shell: owns settings, scores and the current screen. */
export function App(): JSX.Element {
  const services = useServices();
  const { preferences, appearance } = services;
  const { route, navigate, back } = useRouter();

  const [settings, setSettings] = useState<Settings>(() => preferences.loadSettings());
  const [bestScores, setBestScores] = useState<BestScores>(() => preferences.loadBestScores());
  const [isDarkSystem, setDarkSystem] = useState(() => appearance.isSystemDark());
  const [round, setRound] = useState<{ readonly id: number; readonly config: RoundConfig } | null>(
    null,
  );
  const [result, setResult] = useState<RoundResult | null>(null);
  const [install, setInstall] = useState<Install | null>(null);
  const [isInstallDismissed, setInstallDismissed] = useState(false);
  const [applyUpdate, setApplyUpdate] = useState<ApplyUpdate | null>(null);

  const theme = resolveTheme(settings.theme, isDarkSystem);

  useLayoutEffect(() => {
    appearance.apply(theme, settings.fourColorSuits);
  }, [appearance, theme, settings.fourColorSuits]);

  useEffect(() => appearance.watchSystemTheme(setDarkSystem), [appearance]);
  useEffect(
    () =>
      // Wrap functions stored in state: a bare function would be called as an updater.
      services.watchInstall((next) => {
        setInstall(() => next);
      }),
    [services],
  );
  useEffect(
    () =>
      services.watchUpdates((apply) => {
        setApplyUpdate(() => apply);
      }),
    [services],
  );

  // A reload mid-round or on results has nothing to show: start from Home.
  const isOrphaned =
    (route === 'play' && round === null) || (route === 'results' && result === null);
  useLayoutEffect(() => {
    if (isOrphaned) {
      navigate('home', { replace: true });
    }
  }, [isOrphaned, navigate]);

  const updateSettings = useCallback(
    (next: Settings) => {
      setSettings(next);
      preferences.saveSettings(next);
    },
    [preferences],
  );

  const startRound = (options: { readonly replace: boolean }): void => {
    // A tap is the only moment browsers allow audio to start.
    services.sound.unlock();
    setRound((previous) => ({ id: (previous?.id ?? 0) + 1, config: settings.round }));
    navigate('play', options);
  };

  // Forget a round once it is over, so the browser's Forward button can't start another.
  const endRound = (): void => {
    setRound(null);
  };

  const finishRound = (state: RoundState): void => {
    const summary = summarize(state);
    const update = recordScore(bestScores, state.config, summary.percent);
    setBestScores(update.scores);
    preferences.saveBestScores(update.scores);
    setResult({
      state,
      summary,
      best: bestFor(update.scores, state.config),
      isNewBest: update.isNewBest,
    });
    endRound();
    navigate('results', { replace: true });
  };

  const runInstall =
    install === null
      ? null
      : async (): Promise<void> => {
          await install();
          setInstall(null);
        };

  const installState: InstallState =
    runInstall === null
      ? { kind: services.installHelp === 'none' ? 'unavailable' : services.installHelp }
      : {
          kind: 'prompt',
          onInstall: () => {
            void runInstall();
          },
        };

  const installOffer = isInstallDismissed
    ? null
    : homeInstallOffer(runInstall, services.installHelp, () => {
        setInstallDismissed(true);
      });

  let screen: JSX.Element | null;
  switch (route) {
    case 'home': {
      screen = (
        <HomeScreen
          round={settings.round}
          bestScores={bestScores}
          theme={theme}
          onEditRules={() => {
            navigate('settings');
          }}
          onToggleTheme={() => {
            updateSettings({ ...settings, theme: theme === 'dark' ? 'light' : 'dark' });
          }}
          onStart={() => {
            startRound({ replace: false });
          }}
          onOpenSettings={() => {
            navigate('settings');
          }}
          onOpenHowTo={() => {
            navigate('how-to');
          }}
          {...(installOffer === null ? {} : { installOffer })}
        />
      );
      break;
    }
    case 'how-to': {
      screen = (
        <HowToScreen
          onBack={() => {
            back('home');
          }}
        />
      );
      break;
    }
    case 'settings': {
      screen = (
        <SettingsScreen
          settings={settings}
          version={services.version}
          install={installState}
          onChange={updateSettings}
          onResetScores={() => {
            preferences.clearBestScores();
            setBestScores({});
          }}
          onExport={() => {
            const now = new Date();
            services.saveFile(
              backupFileName(now),
              createBackup(settings, bestScores, services.version, now),
            );
          }}
          onImport={(backup) => {
            updateSettings(backup.settings);
            const merged = mergeBestScores(bestScores, backup.bestScores);
            setBestScores(merged);
            preferences.saveBestScores(merged);
          }}
          onBack={() => {
            back('home');
          }}
        />
      );
      break;
    }
    case 'play': {
      screen =
        round === null ? null : (
          <PlayScreen
            key={round.id}
            config={round.config}
            feedback={{ sound: settings.sound, vibrate: settings.vibrate }}
            onFinish={finishRound}
            onExit={() => {
              endRound();
              back('home');
            }}
            onRestart={() => {
              startRound({ replace: true });
            }}
          />
        );
      break;
    }
    case 'results': {
      screen =
        result === null ? null : (
          <ResultsScreen
            state={result.state}
            summary={result.summary}
            best={result.best}
            isNewBest={result.isNewBest}
            onPlayAgain={() => {
              startRound({ replace: true });
            }}
            onHome={() => {
              back('home');
            }}
          />
        );
      break;
    }
  }

  return (
    <>
      {screen}
      {applyUpdate !== null && route === 'home' && (
        <Snackbar
          message="A new version is ready."
          actionLabel="Reload"
          onAction={applyUpdate}
          onDismiss={() => {
            setApplyUpdate(null);
          }}
        />
      )}
    </>
  );
}
