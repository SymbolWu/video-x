import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Position = { top: number; left: number; width: number; maxHeight: number };

export function AnchoredPopover({
  open,
  anchor,
  title,
  width = 330,
  align = "end",
  className,
  footer,
  children,
  onClose,
}: {
  open: boolean;
  anchor: DOMRect;
  title: string;
  width?: number;
  align?: "start" | "end";
  className?: string;
  footer?: ReactNode;
  children: ReactNode;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const [position, setPosition] = useState<Position | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const panelWidth = Math.min(width, window.innerWidth - 24);
      const left =
        align === "end"
          ? Math.max(
              12,
              Math.min(
                anchor.right - panelWidth,
                window.innerWidth - panelWidth - 12,
              ),
            )
          : Math.max(
              12,
              Math.min(anchor.left, window.innerWidth - panelWidth - 12),
            );
      const top = anchor.bottom + 7;
      setPosition({
        top,
        left,
        width: panelWidth,
        maxHeight: Math.max(220, window.innerHeight - top - 12),
      });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [align, anchor, open, width]);
  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    function onPointer(event: PointerEvent) {
      if (!panel.current?.contains(event.target as Node)) closeRef.current();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeRef.current();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      restore.current?.focus();
    };
  }, [open]);
  useEffect(() => {
    if (!open || !position) return;
    panel.current
      ?.querySelector<HTMLElement>("button:not(:disabled),input,a[href]")
      ?.focus();
  }, [open, position]);
  if (!open || !position) return null;
  return createPortal(
    <>
      <div className="vx-anchored-popover-backdrop" aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={
          "vx-anchored-popover vx-glass-menu" +
          (className ? " " + className : "")
        }
        style={{
          top: position.top,
          left: position.left,
          width: position.width,
          maxHeight: position.maxHeight,
        }}
      >
        <div className="vx-anchored-popover-body">{children}</div>
        {footer && <div className="vx-anchored-popover-footer">{footer}</div>}
      </div>
    </>,
    document.body,
  );
}
