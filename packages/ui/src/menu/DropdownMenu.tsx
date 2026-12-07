import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { IconButton } from "../button/Button";
import { Icon } from "../icon/Icon";

export type DropdownMenuItem = {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  separator?: boolean;
};

export function DropdownMenu({
  trigger,
  items,
  label,
  align = "start",
  className,
}: {
  trigger: ReactElement;
  items: DropdownMenuItem[];
  label: string;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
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
    function onKey(event: globalThis.KeyboardEvent) {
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
  useLayoutEffect(() => {
    if (!open) return;
    menu.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus();
  }, [open]);
  const triggerProps = trigger.props as {
    onClick?: (event: MouseEvent) => void;
  };
  const element = cloneElement(trigger, {
    onClick: (event: MouseEvent) => {
      triggerProps.onClick?.(event);
      setOpen((current) => !current);
    },
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": open ? id : undefined,
  } as Record<string, unknown>);
  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    let next = index;
    if (event.key === "ArrowDown") next = (index + 1) % buttons.length;
    else if (event.key === "ArrowUp")
      next = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    else return;
    event.preventDefault();
    buttons[next]?.focus();
  }
  return (
    <span
      className={"vx-menu-root" + (className ? " " + className : "")}
      ref={root}
    >
      {element}
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={label}
          className="vx-menu vx-glass-menu"
          data-align={align}
          onKeyDown={onMenuKeyDown}
        >
          {items.map((item) =>
            item.separator ? (
              <div key={item.key} role="separator" className="vx-menu-sep" />
            ) : (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                className="vx-menu-item"
                data-danger={item.danger || undefined}
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect?.();
                  close();
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ),
          )}
        </div>
      )}
    </span>
  );
}

export function ActionMenu({
  items,
  label = "更多操作",
  align = "end",
}: {
  items: DropdownMenuItem[];
  label?: string;
  align?: "start" | "end";
}) {
  return (
    <DropdownMenu
      trigger={<IconButton label={label} icon={<Icon name="dots" />} />}
      items={items}
      label={label}
      align={align}
    />
  );
}
