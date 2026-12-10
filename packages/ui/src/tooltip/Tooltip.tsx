import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

export type TooltipSide = "top" | "bottom" | "left";

export function Tooltip({
  label,
  children,
  side = "top",
  disabledTrigger,
}: {
  label: string;
  children: ReactNode;
  side?: TooltipSide;
  disabledTrigger?: { label?: string };
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        "aria-describedby": id,
      })
    : children;
  return (
    <span
      className="vx-tooltip"
      data-open={open || undefined}
      data-disabled-trigger={!!disabledTrigger || undefined}
      tabIndex={disabledTrigger ? 0 : undefined}
      role={disabledTrigger ? "group" : undefined}
      aria-label={disabledTrigger?.label}
      aria-describedby={disabledTrigger ? id : undefined}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      {child}
      <span
        className="vx-tooltip-content vx-glass-menu"
        id={id}
        role="tooltip"
        data-side={side}
      >
        {label}
      </span>
    </span>
  );
}
