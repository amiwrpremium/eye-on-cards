import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, mock, test } from 'bun:test';

import { SegmentedControl } from './segmented-control.tsx';

describe('SegmentedControl', () => {
  const options = [
    { value: 1, label: '1' },
    { value: 2, label: '2' },
    { value: 3, label: '3' },
  ] as const;

  test('is a labelled radio group with the value checked', () => {
    render(
      <SegmentedControl
        legend="Decks"
        name="decks"
        options={options}
        value={2}
        onChange={mock()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Decks' })).toBeDefined();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '2' }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '1' }).checked).toBe(false);
  });

  test('reports a new choice', () => {
    const onChange = mock();
    render(
      <SegmentedControl
        legend="Decks"
        name="decks"
        options={options}
        value={1}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole('radio', { name: '3' }));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  test('shows a hint after the legend', () => {
    render(
      <SegmentedControl
        legend="Speed"
        hint="1.5 s per card"
        name="speed"
        options={[{ value: 'normal', label: 'Normal' }]}
        value="normal"
        onChange={mock()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Speed · 1.5 s per card' })).toBeDefined();
  });
});
