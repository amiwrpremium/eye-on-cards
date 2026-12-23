import type { JSX } from 'preact';

import { Icon } from './icon.tsx';

export interface SegmentOption<T extends string | number> {
  readonly value: T;
  readonly label: string;
  /** What screen readers say when the short label isn't enough, such as "Normal, 1.5 s per card". It must contain the label. */
  readonly accessibleName?: string;
}

interface SegmentedControlProps<T extends string | number> {
  readonly legend: string;
  /** Extra text after the legend, such as "1.5 s per card". */
  readonly hint?: string;
  readonly name: string;
  readonly options: readonly SegmentOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}

/** A row of mutually exclusive choices, built on native radio buttons for keyboard and screen readers. */
export function SegmentedControl<T extends string | number>({
  legend,
  hint,
  name,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>): JSX.Element {
  return (
    <fieldset class="segmented">
      <legend class="segmented__legend">
        {legend}
        {hint !== undefined && <span class="segmented__hint"> · {hint}</span>}
      </legend>
      <div class="segmented__track">
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <label key={option.value} class="segmented__option">
              <input
                class="segmented__input"
                type="radio"
                name={name}
                value={String(option.value)}
                aria-label={option.accessibleName}
                checked={isSelected}
                onChange={() => {
                  onChange(option.value);
                }}
              />
              <span class="segmented__label">
                {isSelected && <Icon name="check" size={18} />}
                {option.label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
