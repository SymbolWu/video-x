import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useEffect, useRef, type ReactNode } from "react";
export function Modal({
  title,
  close,
  children,
  className,
  headerLeading,
  description,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string;
  headerLeading?: ReactNode;
  description?: ReactNode;
}) {
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
  }, []);
  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-backdrop">
          <DialogPrimitive.Content
            className={
              "dialog vx-modal-surface" + (className ? " " + className : "")
            }
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              returnFocus.current?.focus();
            }}
          >
            <header>
              {headerLeading ? (
                <div className="dialog-header-leading">{headerLeading}</div>
              ) : null}
              <div className="dialog-header-copy">
                <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
                {description ? (
                  <p className="dialog-header-description">{description}</p>
                ) : null}
              </div>
              <DialogPrimitive.Close asChild>
                <button type="button" aria-label="关闭">
                  ×
                </button>
              </DialogPrimitive.Close>
            </header>
            {children}
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
