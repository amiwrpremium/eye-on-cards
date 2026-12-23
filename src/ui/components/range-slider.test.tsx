import { describe, expect, mock, test } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/preact';

import { RangeSlider } from './range-slider.tsx';
import { trackPercent } from './slider.tsx';

function renderRange(onChange = mock()): readonly [HTMLInputElement, HTMLInputElement] {
  render(
    <RangeSlider
      labels={['Fewest cards', 'Most cards']}
      min={1}
      max={10}
      step={1}
      low={3}
      high={5}
      valueText={(value) => `${value} cards`}
      ends={['1', '10']}
      onChange={onChange}
    />,
  );
  return [
    screen.getByRole<HTMLInputElement>('slider', { name: 'Fewest cards' }),
    screen.getByRole<HTMLInputElement>('slider', { name: 'Most cards' }),
  ];
}

describe('RangeSlider', () => {
  test('has a named handle for each end of the range', () => {
    const [low, high] = renderRange();
    expect([low.value, high.value]).toEqual(['3', '5']);
    expect([low.min, low.max, high.min, high.max]).toEqual(['1', '10', '1', '10']);
    expect(low.getAttribute('aria-valuetext')).toBe('3 cards');
    expect(high.getAttribute('aria-valuetext')).toBe('5 cards');
  });

  test('fills the track between the handles', () => {
    renderRange();
    const track = document.querySelector<HTMLElement>('.range-slider');
    expect(track?.style.getPropertyValue('--range-from')).toBe(trackPercent(3, 1, 10));
    expect(track?.style.getPropertyValue('--range-to')).toBe(trackPercent(5, 1, 10));
  });

  test('moves one end and keeps the other', () => {
    const onChange = mock();
    const [low, high] = renderRange(onChange);
    fireEvent.input(low, { target: { value: '2' } });
    expect(onChange).toHaveBeenLastCalledWith(2, 5);
    fireEvent.input(high, { target: { value: '8' } });
    expect(onChange).toHaveBeenLastCalledWith(3, 8);
  });

  test('pushes the other end along instead of crossing it', () => {
    const onChange = mock();
    const [low, high] = renderRange(onChange);
    fireEvent.input(low, { target: { value: '7' } });
    expect(onChange).toHaveBeenLastCalledWith(7, 7);
    fireEvent.input(high, { target: { value: '1' } });
    expect(onChange).toHaveBeenLastCalledWith(1, 1);
  });

  test('labels both ends of the track, for the eyes only', () => {
    renderRange();
    expect(screen.getByText('10').parentElement?.getAttribute('aria-hidden')).toBe('true');
  });
});
