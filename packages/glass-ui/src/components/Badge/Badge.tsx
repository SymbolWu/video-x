import type { ReactNode } from "react";

export type BadgeProps = {
  children?: ReactNode;
  count?: number;
  overflowCount?: number;
  showZero?: boolean;
  dot?: boolean;
  size?: "default" | "small";
  label?: string;
};

export function Badge({
  children,
  count,
  overflowCount = 99,
  showZero = false,
  dot = false,
  size = "default",
  label,
}: BadgeProps) {
  const value =
    count === undefined
      ? undefined
      : Number.isFinite(count)
        ? Math.max(0, Math.trunc(count))
        : 0;
  const limit = Number.isFinite(overflowCount)
    ? Math.max(1, Math.trunc(overflowCount))
    : 99;
  const visible = value === undefined ? dot : value > 0 || showZero;
  const text = value !== undefined && value > limit ? limit + "+" : value;
  const name = label ?? (dot ? "有新消息" : String(value));
  const mark = visible ? (
    <span
      className="glass-badge-mark"
      data-size={size}
      data-dot={dot || undefined}
      role="img"
      aria-label={name}
      title={name}
    >
      {dot ? null : text}
    </span>
  ) : null;
  if (children == null) return mark;
  return (
    <span className="glass-badge">
      {children}
      {mark}
    </span>
  );
}
