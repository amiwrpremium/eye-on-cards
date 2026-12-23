import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { Icon } from './icon.tsx';

interface ToggletipProps {
  /** What the tip explains, for the button's name: "About Speed". */
  readonly topic: string;
  readonly children: ComponentChildren;
  readonly class?: string | undefined;
}

/**
 * An info button that shows a short explanation, and hides it again on a
 * second press, Escape or a press anywhere else. Unlike a hover tooltip it
 * works the same with touch, mouse and keyboard. Screen readers hear the
 * explanation when it opens, from the live region it appears in.
 */
export function Toggletip({ topic, children, class: className }: ToggletipProps): JSX.Element {
  const [isOpen, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Listen as soon as the tip opens, before the browser paints, so an Escape
  // pressed straight after opening it isn't missed.
  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    const closeIfOutside = (event: PointerEvent): void => {
      const isInside =
        event.target instanceof Node && root.current?.contains(event.target) === true;
      if (isInside) {
        return;
      }
      setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') {
        return;
      }
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', closeIfOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeIfOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  return (
    <span
      ref={root}
      class={['toggletip', isOpen && 'toggletip--open', className].filter(Boolean).join(' ')}
    >
      <button
        ref={button}
        type="button"
        class="icon-button icon-button--small toggletip__button"
        aria-label={`About ${topic}`}
        aria-expanded={isOpen}
        onClick={() => {
          setOpen(!isOpen);
        }}
      >
        <Icon name="info" size={20} />
      </button>
      <span class="toggletip__live" role="status">
        {isOpen && <span class="toggletip__bubble">{children}</span>}
      </span>
    </span>
  );
}
