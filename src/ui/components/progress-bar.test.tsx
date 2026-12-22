import { render, screen } from '@testing-library/preact';
import { describe, expect, test } from 'bun:test';

import { ProgressBar } from './progress-bar.tsx';

describe('ProgressBar', () => {
  test('exposes its value and scales its fill', () => {
    render(<ProgressBar label="Round progress" value={23} max={52} class="extra" />);
    const bar = screen.getByRole('progressbar', { name: 'Round progress' });
    expect(bar.getAttribute('aria-valuenow')).toBe('23');
    expect(bar.getAttribute('aria-valuemax')).toBe('52');
    expect(bar.className).toBe('progress extra');
    const fill = bar.firstElementChild as HTMLElement;
    expect(fill.style.transform).toBe(`scaleX(${23 / 52})`);
  });

  test.each([
    [0, 0, 'scaleX(0)'],
    [5, 4, 'scaleX(1)'],
    [-1, 4, 'scaleX(0)'],
  ])('clamps %p of %p', (value, max, transform) => {
    render(<ProgressBar label="p" value={value} max={max} />);
    expect((screen.getByRole('progressbar').firstElementChild as HTMLElement).style.transform).toBe(
      transform,
    );
  });
});
