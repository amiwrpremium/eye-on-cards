import type { JSX } from 'preact';

import { trackPercent } from './slider.tsx';

export interface RangeSliderProps {
  /** Screen reader names for the two handles, such as "Fewest cards between questions". */
  readonly labels: readonly [low: string, high: string];
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly low: number;
  readonly high: number;
  /** What screen readers say for a value, such as "3 cards". */
  readonly valueText: (value: number) => string;
  /** The words under each end of the track. */
  readonly ends: readonly [start: string, end: string];
  readonly onChange: (low: number, high: number) => void;
}

/**
 * A slider with two handles, for a range such as 3 to 5 cards: two native
 * range inputs over one track, filled between them. A handle dragged past the
 * other pushes it along, so the two can never cross or get stuck together.
 */
export function RangeSlider({
  labels,
  min,
  max,
  step,
  low,
  high,
  valueText,
  ends,
  onChange,
}: RangeSliderProps): JSX.Element {
  const handle = (
    label: string,
    value: number,
    move: (moved: number) => readonly [number, number],
  ): JSX.Element => (
    <input
      class="range-slider__input"
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      aria-valuetext={valueText(value)}
      onInput={(event) => {
        onChange(...move(Number(event.currentTarget.value)));
      }}
    />
  );
  return (
    <div class="slider">
      <div
        class="range-slider"
        style={{
          '--range-from': trackPercent(low, min, max),
          '--range-to': trackPercent(high, min, max),
        }}
      >
        {handle(labels[0], low, (moved) => [moved, Math.max(high, moved)])}
        {handle(labels[1], high, (moved) => [Math.min(low, moved), moved])}
      </div>
      <div class="slider__ends" aria-hidden="true">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}
