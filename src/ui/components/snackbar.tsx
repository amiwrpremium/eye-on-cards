import type { JSX } from 'preact';

import { IconButton } from './top-bar.tsx';

interface SnackbarProps {
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly onDismiss?: () => void;
}

/** A short message at the bottom of the screen, announced politely to screen readers. */
export function Snackbar({
  message,
  actionLabel,
  onAction,
  onDismiss,
}: SnackbarProps): JSX.Element {
  return (
    <div class="snackbar" role="status">
      <span class="snackbar__message">{message}</span>
      <span class="snackbar__actions">
        {actionLabel !== undefined && onAction !== undefined && (
          <button type="button" class="snackbar__action" onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {onDismiss !== undefined && (
          <IconButton icon="close" label="Dismiss" onClick={onDismiss} class="snackbar__dismiss" />
        )}
      </span>
    </div>
  );
}
