import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { ToggleRow } from './toggle-row.tsx';

describe('ToggleRow', () => {
  test('is a labelled switch with a description', () => {
    render(<ToggleRow label="Sound" description="Deal and answer sounds" isOn onChange={mock()} />);
    const toggle = screen.getByRole<HTMLInputElement>('switch', { name: 'Sound' });
    expect(toggle.checked).toBe(true);
    expect(toggle.getAttribute('aria-describedby')).toBe(
      screen.getByText('Deal and answer sounds').id,
    );
  });

  test('reports the new state', () => {
    const onChange = mock();
    render(
      <ToggleRow label="Vibrate" isOn={false} onChange={onChange}>
        <span>extra</span>
      </ToggleRow>,
    );
    const toggle = screen.getByRole('switch', { name: /Vibrate/ });
    expect(toggle.hasAttribute('aria-describedby')).toBe(false);
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.getByText('extra')).toBeDefined();
  });
});
