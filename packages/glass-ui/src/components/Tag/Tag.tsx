import { type ReactNode } from "react";
import { type Tone } from "../../shared/tone";

export function Tag({
  children,
  tone = "neutral",
  variant = "default",
  dot = false,
  onRemove,
}: {
  children: ReactNode;
  tone?: Tone;
  variant?: "default" | "status";
  dot?: boolean;
  onRemove?: () => void;
}) {
  return (
    <span className="glass-tag" data-tone={tone} data-variant={variant}>
      {dot && <i aria-hidden="true" />}
      {children}
      {onRemove && (
        <button type="button" aria-label="移除标签" onClick={onRemove}>
          ×
        </button>
      )}
    </span>
  );
}
