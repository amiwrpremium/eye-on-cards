import { fireEvent, render, screen, within } from '@testing-library/preact';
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

  test('gives a short label a fuller name for screen readers', () => {
    render(
      <SegmentedControl
        legend="Speed"
        name="speed"
        options={[{ value: 'normal', label: '1.5 s', accessibleName: 'Normal, 1.5 s per card' }]}
        value="normal"
        onChange={mock()}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Normal, 1.5 s per card' })).toBeDefined();
    expect(screen.getByText('1.5 s')).toBeDefined();
  });

  test('explains the setting behind an info button, outside the group name', () => {
    render(
      <SegmentedControl
        legend="Decks"
        help="How many decks are shuffled together."
        name="decks"
        options={options}
        value={1}
        onChange={mock()}
      />,
    );
    expect(screen.getByRole('group', { name: 'Decks' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'About Decks' }));
    expect(screen.getByText('How many decks are shuffled together.')).toBeDefined();
  });

  test('shows more controls for the setting inside its group, and selects nothing for a value no option gives', () => {
    render(
      <SegmentedControl
        legend="Decks"
        name="decks"
        options={options}
        value={null}
        onChange={mock()}
      >
        <button type="button">More</button>
      </SegmentedControl>,
    );
    const group = screen.getByRole('group', { name: 'Decks' });
    expect(within(group).getByRole('button', { name: 'More' })).toBeDefined();
    expect(
      within(group)
        .getAllByRole<HTMLInputElement>('radio')
        .some((radio) => radio.checked),
    ).toBe(false);
  });

  test('has no info button without help', () => {
    render(
      <SegmentedControl
        legend="Decks"
        name="decks"
        options={options}
        value={1}
        onChange={mock()}
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});
