import { render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { Dialog } from './dialog.tsx';

describe('Dialog', () => {
  test('opens as a modal and closes again', () => {
    const { rerender } = render(
      <Dialog open labelledBy="t" onCancel={mock()}>
        <h2 id="t">Round stopped</h2>
      </Dialog>,
    );
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Round stopped' });
    expect(dialog.open).toBe(true);

    rerender(
      <Dialog open={false} labelledBy="t" onCancel={mock()}>
        <h2 id="t">Round stopped</h2>
      </Dialog>,
    );
    expect(dialog.open).toBe(false);
  });

  test('stays closed until opened', () => {
    const { container } = render(
      <Dialog open={false} labelledBy="t" describedBy="d" onCancel={mock()}>
        <p id="d">Body</p>
      </Dialog>,
    );
    const dialog = container.querySelector('dialog');
    expect(dialog?.open).toBe(false);
    expect(dialog?.getAttribute('aria-describedby')).toBe('d');
  });

  test('takes an extra class', () => {
    const { container } = render(
      <Dialog open={false} labelledBy="t" class="dialog--wide" onCancel={mock()}>
        <h2 id="t">Title</h2>
      </Dialog>,
    );
    expect(container.querySelector('dialog')?.getAttribute('class')).toBe('dialog dialog--wide');
  });

  test('turns Escape into onCancel instead of closing by itself', () => {
    const onCancel = mock();
    const { container } = render(
      <Dialog open labelledBy="t" onCancel={onCancel}>
        <h2 id="t">Title</h2>
      </Dialog>,
    );
    const dialog = container.querySelector('dialog')!;
    const event = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(event);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });
});
