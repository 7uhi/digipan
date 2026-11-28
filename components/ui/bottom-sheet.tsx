'use client';

import { useRef } from 'react';
import { Dialog } from 'radix-ui';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = Omit<React.ComponentProps<typeof Dialog.Content>, 'title'> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Read by screen readers; visible headings are part of each sheet's own layout. */
  title: string;
  description?: string;
  /**
   * Moves focus to the sheet itself rather than its first field, so opening it
   * doesn't raise the phone keyboard. Focus still moves into the dialog.
   */
  focusSheet?: boolean;
};

const DISMISS_DISTANCE = 90;

/** A modal sheet that rises from the bottom, with a grabber that can be dragged down to close. */
export function BottomSheet({ open, onOpenChange, title, description, focusSheet, className, children, onOpenAutoFocus, ...props }: Props) {
  const content = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; pointer: number } | null>(null);

  function move(event: React.PointerEvent) {
    if (!drag.current || !content.current) return;
    const distance = Math.max(0, event.clientY - drag.current.start);
    content.current.style.transform = `translateY(${distance}px)`;
  }

  function end(event: React.PointerEvent) {
    if (!drag.current || !content.current) return;
    const distance = event.clientY - drag.current.start;
    drag.current = null;
    content.current.style.transition = '';
    content.current.style.transform = '';
    if (distance > DISMISS_DISTANCE) onOpenChange(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content
          ref={content}
          className={cn('bottom-sheet', className)}
          {...(description ? {} : { 'aria-describedby': undefined })}
          onOpenAutoFocus={(event) => {
            onOpenAutoFocus?.(event);
            if (focusSheet && !event.defaultPrevented) {
              event.preventDefault();
              content.current?.focus();
            }
          }}
          {...props}
        >
          <div
            className="sheet-grabber"
            aria-hidden="true"
            onPointerDown={(event) => {
              drag.current = { start: event.clientY, pointer: event.pointerId };
              event.currentTarget.setPointerCapture(event.pointerId);
              if (content.current) content.current.style.transition = 'none';
            }}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
          >
            <span />
          </div>
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {description && <Dialog.Description className="sr-only">{description}</Dialog.Description>}
          <div className="sheet-body">{children}</div>
          <Dialog.Close className="sheet-close">
            <X size={20} aria-hidden="true" />
            <span className="sr-only">Close</span>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
