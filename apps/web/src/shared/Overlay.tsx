import "./overlay.css";
import { useRef, useEffect } from "react";
import { Icon } from "./Icon";
export function Overlay({
  title,
  children,
  onClose,
  kind = "sheet",
  anchor,
  anchorWidth = 330,
  initialFocus = "button,input",
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  kind?: string;
  anchor?: DOMRect;
  anchorWidth?: number;
  initialFocus?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLElement>(initialFocus)?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close.current();
      }
      if (e.key === "Tab") {
        const els = [
          ...(ref.current?.querySelectorAll<HTMLElement>(
            "button:not(:disabled),input,a[href]",
          ) || []),
        ].filter((x) => x.getClientRects().length);
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [initialFocus]);
  return (
    <div
      className={`vx-overlay${anchor ? " vx-anchored" : ""}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`vx-panel ${kind}`}
        style={
          anchor && {
            top: Math.max(
              12,
              Math.min(anchor.bottom + 7, window.innerHeight - 240),
            ),
            left: Math.max(
              12,
              Math.min(
                anchor.right - anchorWidth,
                window.innerWidth - anchorWidth - 12,
              ),
            ),
            width: anchorWidth,
            maxHeight: Math.min(
              460,
              window.innerHeight -
                Math.max(
                  12,
                  Math.min(anchor.bottom + 7, window.innerHeight - 240),
                ) -
                12,
            ),
          }
        }
      >
        <div className="vx-handle" />
        {kind !== "viewer-search" && (
          <header className="vx-panel-head">
            <h2>{title}</h2>
            <button className="vx-icon" aria-label="关闭" onClick={onClose}>
              <Icon name="close" />
            </button>
          </header>
        )}
        {children}
      </div>
    </div>
  );
}
