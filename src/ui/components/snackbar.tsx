import type { JSX } from 'preact';

interface SnackbarProps {
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

/** A short message at the bottom of the screen, announced politely to screen readers. */
export function Snackbar({ message, actionLabel, onAction }: SnackbarProps): JSX.Element {
  return (
    <div class="snackbar" role="status">
      <span class="snackbar__message">{message}</span>
      {actionLabel !== undefined && onAction !== undefined && (
        <button type="button" class="snackbar__action" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
