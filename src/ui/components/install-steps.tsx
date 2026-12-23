import type { JSX } from 'preact';

import { Icon } from './icon.tsx';

/** Safari on iPhone and iPad has no install prompt: players add the app from the Share menu. */
export function ManualInstallSteps(): JSX.Element {
  return (
    <>
      Tap <Icon name="share" size={16} class="inline-icon" /> Share, then Add to Home Screen.
    </>
  );
}
