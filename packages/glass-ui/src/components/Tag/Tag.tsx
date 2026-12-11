import { type ReactNode } from "react";
import { type Tone } from "../../shared/tone";

export function Tag({
  children,
  tone = "neutral",
  onRemove,
}: {
  children: ReactNode;
  tone?: Tone;
  onRemove?: () => void;
}) {
  return (
    <span className="glass-tag" data-tone={tone}>
      {children}
      {onRemove && (
        <button type="button" aria-label="移除标签" onClick={onRemove}>
          ×
        </button>
      )}
    </span>
  );
}
