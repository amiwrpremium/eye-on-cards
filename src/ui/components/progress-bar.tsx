import type { JSX } from 'preact';

interface ProgressBarProps {
  readonly label: string;
  readonly value: number;
  readonly max: number;
  readonly class?: string | undefined;
}

export function ProgressBar({
  label,
  value,
  max,
  class: className,
}: ProgressBarProps): JSX.Element {
  const fraction = max <= 0 ? 0 : Math.min(1, Math.max(0, value / max));
  return (
    <div
      class={['progress', className].filter(Boolean).join(' ')}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div class="progress__fill" style={{ transform: `scaleX(${fraction})` }} />
    </div>
  );
}
