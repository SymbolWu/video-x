import { type ReactNode } from "react";
import { type Tone } from "../../shared/tone";

export function Tag({
  children,
  tone = "neutral",
  variant = "default",
  dot = false,
  onRemove,
  removeLabel = "移除标签",
}: {
  children: ReactNode;
  tone?: Tone;
  variant?: "default" | "status";
  dot?: boolean;
  removeLabel?: string;
  onRemove?: () => void;
}) {
  return (
    <span className="glass-tag" data-tone={tone} data-variant={variant}>
      {dot && <i aria-hidden="true" />}
      {children}
      {onRemove && (
        <button type="button" aria-label={removeLabel} onClick={onRemove}>
          ×
        </button>
      )}
    </span>
  );
}
