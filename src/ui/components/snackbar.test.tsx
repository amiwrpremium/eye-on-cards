import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { Snackbar } from './snackbar.tsx';

describe('Snackbar', () => {
  test('announces a message with an action', () => {
    const onAction = mock();
    render(<Snackbar message="A new version is ready." actionLabel="Reload" onAction={onAction} />);
    expect(screen.getByRole('status').textContent).toContain('A new version is ready.');
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('can be dismissed', () => {
    const onDismiss = mock();
    render(<Snackbar message="A new version is ready." onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('can be a plain message', () => {
    render(<Snackbar message="Saved" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
