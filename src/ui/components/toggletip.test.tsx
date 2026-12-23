import { describe, expect, test } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/preact';

import { Toggletip } from './toggletip.tsx';

function renderTip(): ReturnType<typeof render> {
  return render(
    <div>
      <Toggletip topic="Speed">How long each card stays on screen.</Toggletip>
      <button type="button">Elsewhere</button>
    </div>,
  );
}

const tipButton = (): HTMLElement => screen.getByRole('button', { name: 'About Speed' });
const tipText = (): HTMLElement | null => screen.queryByText('How long each card stays on screen.');

describe('Toggletip', () => {
  test('starts closed, with a button named after its topic', () => {
    renderTip();
    expect(tipButton().getAttribute('aria-expanded')).toBe('false');
    expect(tipText()).toBeNull();
  });

  test('opens on a press and closes on the next one', () => {
    renderTip();
    fireEvent.click(tipButton());
    expect(tipButton().getAttribute('aria-expanded')).toBe('true');
    expect(tipText()).not.toBeNull();
    fireEvent.click(tipButton());
    expect(tipButton().getAttribute('aria-expanded')).toBe('false');
    expect(tipText()).toBeNull();
  });

  test('shows the text in a live region, so screen readers hear it', () => {
    renderTip();
    fireEvent.click(tipButton());
    expect(tipText()?.closest('[role="status"]')).not.toBeNull();
  });

  test('closes on a press anywhere else, but not on a press inside it', () => {
    renderTip();
    fireEvent.click(tipButton());
    const text = tipText();
    if (text === null) {
      throw new Error('The tip did not open');
    }
    fireEvent.pointerDown(text);
    expect(tipText()).not.toBeNull();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(tipText()).toBeNull();
  });

  test('closes on Escape and puts focus back on its button', () => {
    renderTip();
    fireEvent.click(tipButton());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(tipText()).toBeNull();
    expect(document.activeElement).toBe(tipButton());
  });

  test('ignores other keys', () => {
    renderTip();
    fireEvent.click(tipButton());
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(tipText()).not.toBeNull();
  });

  test('stops listening once closed', () => {
    renderTip();
    fireEvent.click(tipButton());
    fireEvent.click(tipButton());
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).not.toBe(tipButton());
  });

  test('takes an extra class', () => {
    const { container } = render(
      <Toggletip topic="Theme" class="extra">
        Light or dark.
      </Toggletip>,
    );
    expect(container.querySelector('.toggletip')?.getAttribute('class')).toBe('toggletip extra');
    fireEvent.click(screen.getByRole('button', { name: 'About Theme' }));
    expect(container.querySelector('.toggletip')?.getAttribute('class')).toBe(
      'toggletip toggletip--open extra',
    );
  });
});
