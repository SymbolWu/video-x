import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";

export function Popover({
  trigger,
  title,
  children,
  align = "start",
  className,
}: {
  trigger: ReactElement;
  title: string;
  children: ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const id = useId();
  const close = useCallback(() => {
    setOpen(false);
    root.current?.querySelector<HTMLElement>("button,a,[tabindex]")?.focus();
  }, []);
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  const props = trigger.props as { onClick?: (event: MouseEvent) => void };
  const element = cloneElement(trigger, {
    onClick: (event: MouseEvent) => {
      props.onClick?.(event);
      setOpen((current) => !current);
    },
    "aria-expanded": open,
    "aria-haspopup": "dialog",
    "aria-controls": open ? id : undefined,
  } as Record<string, unknown>);
  return (
    <span className="vx-popover" ref={root}>
      {element}
      {open && (
        <div
          id={id}
          role="dialog"
          aria-label={title}
          className={
            "vx-popover-panel vx-glass-menu" +
            (className ? " " + className : "")
          }
          data-align={align}
        >
          {children}
        </div>
      )}
    </span>
  );
}
