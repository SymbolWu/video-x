import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { Icon } from "../icon/Icon";

export function Sheet({
  open,
  onClose,
  title,
  children,
  side = "bottom",
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  side?: "bottom" | "right";
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="vx-sheet-backdrop" />
        <DialogPrimitive.Content
          className={
            "vx-sheet vx-modal-surface" + (className ? " " + className : "")
          }
          data-side={side}
          aria-describedby={undefined}
        >
          {side === "bottom" && (
            <span className="vx-sheet-handle" aria-hidden="true" />
          )}
          <header className="vx-sheet-head">
            <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="vx-sheet-close"
                aria-label="关闭"
              >
                <Icon name="close" size={16} />
              </button>
            </DialogPrimitive.Close>
          </header>
          <div className="vx-sheet-body">{children}</div>
          {footer && <footer className="vx-sheet-footer">{footer}</footer>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
