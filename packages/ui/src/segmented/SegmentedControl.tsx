import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type ToggleItem = {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
};

type BaseProps = {
  items: ToggleItem[];
  label: string;
  size?: "sm" | "md";
  className?: string;
  disabled?: boolean;
};

export function SegmentedControl({
  items,
  value,
  onValueChange,
  label,
  size = "md",
  className,
  disabled,
}: BaseProps & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const active = group.current?.querySelector<HTMLElement>(
      '[aria-pressed="true"]',
    );
    if (!active) return;
    function update() {
      if (!active) return;
      setIndicator({ left: active.offsetLeft, width: active.offsetWidth });
    }
    update();
    const observer = new ResizeObserver(update);
    if (group.current) observer.observe(group.current);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [value, items]);
  return (
    <div
      ref={group}
      className={"vx-segmented" + (className ? " " + className : "")}
      data-size={size}
      role="group"
      aria-label={label}
      onKeyDown={(event) => {
        const buttons = Array.from(
          group.current?.querySelectorAll<HTMLButtonElement>(
            ".vx-segmented-item",
          ) ?? [],
        );
        const index = buttons.indexOf(
          document.activeElement as HTMLButtonElement,
        );
        if (index < 0) return;
        let next = index;
        if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
        else if (event.key === "ArrowLeft")
          next = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = buttons.length - 1;
        else return;
        event.preventDefault();
        buttons[next]?.focus();
        buttons[next]?.click();
      }}
    >
      <span
        className="vx-segmented-indicator"
        style={{ left: indicator.left, width: indicator.width }}
        aria-hidden="true"
      />
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          className="vx-segmented-item"
          aria-pressed={value === item.value}
          disabled={disabled || item.disabled}
          onClick={() => onValueChange(item.value)}
        >
          {item.icon}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ToggleGroup(
  props: BaseProps &
    (
      | {
          multiple?: false;
          value: string;
          onValueChange: (value: string) => void;
        }
      | {
          multiple: true;
          value: string[];
          onValueChange: (value: string[]) => void;
        }
    ),
) {
  if (!props.multiple) {
    return (
      <SegmentedControl
        items={props.items}
        value={props.value}
        onValueChange={props.onValueChange}
        label={props.label}
        size={props.size}
        className={props.className}
        disabled={props.disabled}
      />
    );
  }
  const selected = props.value;
  return (
    <div
      className={
        "vx-toggle-group" + (props.className ? " " + props.className : "")
      }
      role="group"
      aria-label={props.label}
    >
      {props.items.map((item) => {
        const pressed = selected.includes(item.value);
        return (
          <button
            key={item.value}
            type="button"
            className="vx-toggle-item"
            aria-pressed={pressed}
            disabled={props.disabled || item.disabled}
            onClick={() =>
              props.onValueChange(
                pressed
                  ? selected.filter((entry) => entry !== item.value)
                  : [...selected, item.value],
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
