import { describe, expect, mock, test } from 'bun:test';
import { fireEvent, render, screen } from '@testing-library/preact';

import { Slider, trackPercent } from './slider.tsx';

function renderSlider(onChange = mock()): HTMLInputElement {
  render(
    <Slider
      label="Cards before the first question"
      min={3}
      max={30}
      step={1}
      value={12}
      valueText={(value) => `${value} cards`}
      ends={['3', '30']}
      onChange={onChange}
    />,
  );
  return screen.getByRole<HTMLInputElement>('slider', { name: 'Cards before the first question' });
}

describe('Slider', () => {
  test('is a named range input at the value', () => {
    const slider = renderSlider();
    expect([slider.min, slider.max, slider.step, slider.value]).toEqual(['3', '30', '1', '12']);
  });

  test('says the value in words', () => {
    expect(renderSlider().getAttribute('aria-valuetext')).toBe('12 cards');
  });

  test('fills the track up to the value', () => {
    expect(renderSlider().style.getPropertyValue('--slider-fill')).toBe(trackPercent(12, 3, 30));
  });

  test('labels both ends, for the eyes only', () => {
    renderSlider();
    expect(screen.getByText('3').parentElement?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('30')).toBeDefined();
  });

  test('reports a new value as a number while it moves', () => {
    const onChange = mock();
    const slider = renderSlider(onChange);
    fireEvent.input(slider, { target: { value: '20' } });
    expect(onChange).toHaveBeenCalledWith(20);
  });
});

describe('trackPercent', () => {
  test.each([
    [3, '0%'],
    [30, '100%'],
    [16.5, '50%'],
  ])('puts %p at %s of the track', (value, percent) => {
    expect(trackPercent(value, 3, 30)).toBe(percent);
  });
});
