import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

interface DialogProps {
  readonly open: boolean;
  readonly labelledBy: string;
  readonly describedBy?: string;
  /** Escape key or the browser's back gesture. */
  readonly onCancel: () => void;
  readonly children: ComponentChildren;
  readonly class?: string | undefined;
}

/** A modal built on `<dialog>`, which traps focus and blocks the page behind it. */
export function Dialog({
  open,
  labelledBy,
  describedBy,
  onCancel,
  children,
  class: className,
}: DialogProps): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (open && element?.open === false) {
      element.showModal();
    } else if (!open && element?.open === true) {
      element.close();
    }
  }, [open]);
  return (
    <dialog
      ref={dialog}
      class={['dialog', className].filter(Boolean).join(' ')}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      {children}
    </dialog>
  );
}
