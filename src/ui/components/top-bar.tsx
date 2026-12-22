import type { ComponentChildren, JSX } from 'preact';

import { Icon, type IconName } from './icon.tsx';

interface IconButtonProps {
  readonly icon: IconName;
  readonly label: string;
  readonly onClick: () => void;
  readonly class?: string | undefined;
}

export function IconButton({
  icon,
  label,
  onClick,
  class: className,
}: IconButtonProps): JSX.Element {
  return (
    <button
      type="button"
      class={['icon-button', className].filter(Boolean).join(' ')}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <Icon name={icon} size={22} />
    </button>
  );
}

interface TopBarProps {
  readonly leading?: ComponentChildren;
  readonly title?: ComponentChildren;
  readonly trailing?: ComponentChildren;
  /** `center` puts the title in the middle, as on the play screen. */
  readonly align?: 'start' | 'center';
}

export function TopBar({ leading, title, trailing, align = 'start' }: TopBarProps): JSX.Element {
  // A centered title needs equal slots on both sides, even when one is empty.
  const isCentered = align === 'center';
  return (
    <header class={`top-bar top-bar--${align}`}>
      {(isCentered || leading !== undefined) && <div class="top-bar__leading">{leading}</div>}
      <div class="top-bar__title">{title}</div>
      {(isCentered || trailing !== undefined) && <div class="top-bar__trailing">{trailing}</div>}
    </header>
  );
}
