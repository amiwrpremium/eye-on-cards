import type { ComponentChildren, JSX } from 'preact';

import { Icon } from './icon.tsx';
import { Toggletip } from './toggletip.tsx';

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
  /** What the setting does, behind an info button at the end of the legend's line. */
  readonly help?: ComponentChildren;
  /** More controls for the same setting under the choices, such as a slider. */
  readonly children?: ComponentChildren;
  readonly name: string;
  readonly options: readonly SegmentOption<T>[];
  /** The chosen option, or null when the setting has a value none of the options give. */
  readonly value: T | null;
  readonly onChange: (value: T) => void;
}

/** A row of mutually exclusive choices, built on native radio buttons for keyboard and screen readers. */
export function SegmentedControl<T extends string | number>({
  legend,
  hint,
  help,
  name,
  options,
  value,
  onChange,
  children,
}: SegmentedControlProps<T>): JSX.Element {
  const group = (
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
      {children}
    </fieldset>
  );
  if (help === undefined) {
    return group;
  }
  // Outside the fieldset, so the button isn't part of the group's name, and
  // placed against the wrapper, since a fieldset's box starts below its
  // legend. First, so it comes before the choices with the keyboard too.
  return (
    <div class="segmented-setting">
      <Toggletip topic={legend} class="segmented-setting__help">
        {help}
      </Toggletip>
      {group}
    </div>
  );
}
