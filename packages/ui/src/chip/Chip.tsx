import type { ReactNode } from "react";

export function Chip({
  children,
  tone = "neutral",
  onRemove,
  removeLabel,
}: {
  children: ReactNode;
  tone?: "neutral" | "accent";
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <span className="vx-chip" data-tone={tone}>
      <span className="vx-chip-label">{children}</span>
      {onRemove && (
        <button
          type="button"
          className="vx-chip-remove"
          aria-label={removeLabel ?? "移除"}
          onClick={onRemove}
        >
          ×
        </button>
      )}
    </span>
  );
}

export function ChipAdd({
  children,
  label,
  onClick,
  disabled,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="vx-chip-add"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      + {children}
    </button>
  );
}
