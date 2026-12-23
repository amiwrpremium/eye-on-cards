import type { JSX } from 'preact';

export interface SliderProps {
  /** The slider's name for screen readers, such as "Seconds per card". */
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
  /** What screen readers say for a value, such as "1.3 s per card". */
  readonly valueText: (value: number) => string;
  /** The words under each end of the track, such as "Slow" and "Fast". */
  readonly ends: readonly [start: string, end: string];
  readonly onChange: (value: number) => void;
}

/** How far along the track a value is, as a CSS percentage. */
export function trackPercent(value: number, min: number, max: number): string {
  return `${((value - min) / (max - min)) * 100}%`;
}

/** A native range input, styled to match, with its two ends labelled. */
export function Slider({
  label,
  min,
  max,
  step,
  value,
  valueText,
  ends,
  onChange,
}: SliderProps): JSX.Element {
  return (
    <div class="slider">
      <input
        class="slider__input"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={valueText(value)}
        style={{ '--slider-fill': trackPercent(value, min, max) }}
        onInput={(event) => {
          onChange(Number(event.currentTarget.value));
        }}
      />
      <div class="slider__ends" aria-hidden="true">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}
