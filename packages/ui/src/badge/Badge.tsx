import type { ReactNode } from "react";

export function Badge({
  children,
  tone = "neutral",
  dot = false,
}: {
  children: ReactNode;
  tone?: "neutral" | "accent" | "success" | "warning" | "danger";
  dot?: boolean;
}) {
  return (
    <span className="vx-badge" data-tone={tone}>
      {dot && <span className="vx-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
