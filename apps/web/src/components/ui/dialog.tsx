'use client';
import * as Primitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

// The keyboard can shrink and pan the visible area while the fixed dialog's
// containing block stays the same size. Follow it only while the portal exists.
function fitDialogToViewport(dialog: HTMLDivElement | null) {
  const viewport = window.visualViewport;
  if (!dialog || !viewport) return;

  let frame = 0;
  let revealField = false;
  const update = () => {
    frame = 0;
    // Keep the CSS defaults on desktop and let the user pan when zoomed in.
    if (viewport.scale !== 1 || viewport.height >= window.innerHeight) {
      dialog.style.removeProperty('--dialog-viewport-height');
      dialog.style.removeProperty('--dialog-viewport-top');
    } else {
      dialog.style.setProperty(
        '--dialog-viewport-height',
        `${viewport.height}px`,
      );
      dialog.style.setProperty(
        '--dialog-viewport-top',
        `${viewport.offsetTop}px`,
      );
      const field = document.activeElement;
      if (
        revealField &&
        field instanceof HTMLInputElement &&
        dialog.contains(field)
      ) {
        field.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    revealField = false;
  };
  function schedule(event: Event) {
    // Scrolling to another field or the submit button must not snap back.
    if (event.type !== 'scroll') revealField = true;
    if (!frame) frame = requestAnimationFrame(update);
  }
  update();
  viewport.addEventListener('resize', schedule);
  viewport.addEventListener('scroll', schedule);
  dialog.addEventListener('focusin', schedule);
  return () => {
    cancelAnimationFrame(frame);
    viewport.removeEventListener('resize', schedule);
    viewport.removeEventListener('scroll', schedule);
    dialog.removeEventListener('focusin', schedule);
  };
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  wide,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  // Callers open dialogs without a Radix Trigger, so remember where focus belongs.
  const returnFocus = useRef<HTMLElement | null>(null);
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Overlay className="dialog-overlay" />
        <Primitive.Content
          ref={fitDialogToViewport}
          className={wide ? 'dialog-content dialog-wide' : 'dialog-content'}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          // Escape on an open lookup list or date calendar closes that, not
          // the dialog.
          onEscapeKeyDown={(event) => {
            if (
              event.target instanceof HTMLElement &&
              (event.target.getAttribute('aria-expanded') === 'true' ||
                event.target.closest('[data-keeps-escape]'))
            )
              event.preventDefault();
          }}
          onOpenAutoFocus={() => {
            returnFocus.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocus.current?.isConnected) {
              event.preventDefault();
              returnFocus.current.focus();
            }
          }}
        >
          <div className="dialog-heading">
            <div>
              <Primitive.Title>{title}</Primitive.Title>
              {description && (
                <Primitive.Description>{description}</Primitive.Description>
              )}
            </div>
            <Primitive.Close
              className="button button-ghost button-icon"
              aria-label="Close dialog"
            >
              <X size={20} />
            </Primitive.Close>
          </div>
          {children}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
