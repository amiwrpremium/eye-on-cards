import type { JSX } from 'preact';
import { useId } from 'preact/hooks';

interface ToggleRowProps {
  readonly label: string;
  readonly description?: string;
  readonly isOn: boolean;
  readonly onChange: (isOn: boolean) => void;
  readonly children?: JSX.Element;
}

/** A settings row with an on/off switch. The whole row is the click target. */
export function ToggleRow({
  label,
  description,
  isOn,
  onChange,
  children,
}: ToggleRowProps): JSX.Element {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <label class="toggle-row">
      <span class="toggle-row__text">
        <span class="toggle-row__label" id={labelId}>
          {label}
        </span>
        {description !== undefined && (
          <span class="toggle-row__description" id={descriptionId}>
            {description}
          </span>
        )}
        {children}
      </span>
      <input
        class="switch"
        type="checkbox"
        role="switch"
        checked={isOn}
        // Name from the label only; the description is read once, as a description.
        aria-labelledby={labelId}
        aria-describedby={description === undefined ? undefined : descriptionId}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
      />
    </label>
  );
}
