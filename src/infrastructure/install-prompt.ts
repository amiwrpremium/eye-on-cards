/**
 * Installing the app. Chromium browsers fire `beforeinstallprompt`, which we
 * keep so Home can show its own Install button. iPhone needs manual steps.
 * @module
 */

/** Not in the TypeScript DOM types yet. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

/** Shows the browser's install dialog. Resolves true if the player installed. */
export type Install = () => Promise<boolean>;

type Target = Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;

/** Calls `onChange` with an install function when installing becomes possible, and null when not. */
export function watchInstallPrompt(
  onChange: (install: Install | null) => void,
  target: Target = globalThis,
): () => void {
  const handlePrompt = (event: Event): void => {
    event.preventDefault();
    const prompt = event as BeforeInstallPromptEvent;
    onChange(async () => {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      onChange(null);
      return outcome === 'accepted';
    });
  };
  const handleInstalled = (): void => {
    onChange(null);
  };
  target.addEventListener('beforeinstallprompt', handlePrompt);
  target.addEventListener('appinstalled', handleInstalled);
  return () => {
    target.removeEventListener('beforeinstallprompt', handlePrompt);
    target.removeEventListener('appinstalled', handleInstalled);
  };
}

export interface PlatformInfo {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
  readonly isStandalone: boolean;
}

export function currentPlatform(): PlatformInfo {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    isStandalone: matchMedia('(display-mode: standalone)').matches || iosStandalone === true,
  };
}

/** iPhone and iPad have no install prompt; players add the app from the Share menu. */
export function requiresManualInstall(platform: PlatformInfo = currentPlatform()): boolean {
  if (platform.isStandalone) {
    return false;
  }
  const isAppleMobile = /iphone|ipad|ipod/i.test(platform.userAgent);
  // iPadOS reports itself as a Mac; touch support gives it away.
  const isIpadAsMac = /macintosh/i.test(platform.userAgent) && platform.maxTouchPoints > 1;
  return isAppleMobile || isIpadAsMac;
}
