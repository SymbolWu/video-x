import { type ReactNode } from "react";
import { type Tone } from "../../shared/tone";

export function Badge({
  children,
  tone = "neutral",
  dot,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
}) {
  return (
    <span className="glass-badge" data-tone={tone}>
      {dot && <i aria-hidden="true" />}
      {children}
    </span>
  );
}
