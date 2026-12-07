import type { ReactNode } from "react";

export function RadioCard({
  name,
  value,
  checked,
  onSelect,
  title,
  description,
  meta,
  icon,
  disabled,
}: {
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label
      className="vx-radio-card"
      data-selected={checked || undefined}
      data-disabled={disabled || undefined}
    >
      <input
        type="radio"
        className="vx-radio-card-input"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
      />
      <span className="vx-radio-card-dot" aria-hidden="true" />
      {icon && <span className="vx-radio-card-icon">{icon}</span>}
      <span className="vx-radio-card-copy">
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      {meta && <span className="vx-radio-card-meta">{meta}</span>}
    </label>
  );
}

export function OptionCard({
  title,
  description,
  meta,
  icon,
  selected,
  onSelect,
  disabled,
}: {
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="vx-option-card"
      data-selected={selected || undefined}
      disabled={disabled}
      aria-pressed={selected}
      onClick={onSelect}
    >
      {icon && <span className="vx-option-card-icon">{icon}</span>}
      <span className="vx-option-card-copy">
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      {meta && <span className="vx-option-card-meta">{meta}</span>}
    </button>
  );
}
