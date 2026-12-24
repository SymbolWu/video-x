import RcSegmented from "@rc-component/segmented";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

function rowInsets(item: HTMLElement) {
  const top = item.offsetTop;
  const bottom = item.parentElement!.clientHeight - top - item.offsetHeight;
  return top + "px " + bottom + "px";
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onValueChange,
  variant = "segmented",
  highlight = variant === "segmented",
  borderless = false,
  block = false,
  wrap = false,
}: {
  label: string;
  options: { value: T; label: ReactNode; disabled?: boolean }[];
  value: T;
  onValueChange: (value: T) => void;
  variant?: "segmented" | "pills";
  highlight?: boolean;
  borderless?: boolean;
  block?: boolean;
  wrap?: boolean;
}) {
  const name = useId();
  const root = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!wrap || variant !== "segmented" || !root.current) return;
    // rc-segmented handles horizontal motion. Measure both rows after reflow.
    const from = selected.current;
    const to = root.current.querySelector<HTMLElement>(
      ".glass-segmented-item:has(:checked)",
    );
    selected.current = to;
    if (!from?.isConnected || !to || from === to) return;
    root.current.style.setProperty("--glass-thumb-from", rowInsets(from));
    root.current.style.setProperty("--glass-thumb-to", rowInsets(to));
  }, [value, wrap, variant]);
  return (
    <RcSegmented
      ref={root}
      prefixCls="glass-segmented"
      aria-label={label}
      name={name}
      data-variant={variant}
      data-highlight={highlight || undefined}
      data-borderless={(variant === "pills" && borderless) || undefined}
      data-block={block || undefined}
      data-wrap={wrap || undefined}
      options={options}
      value={value}
      onChange={onValueChange}
    />
  );
}
