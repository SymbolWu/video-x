import type { ReactNode } from "react";

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={"vx-badge" + (className ? " " + className : "")}
      data-tone={tone}
    >
      {dot && <span className="vx-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
