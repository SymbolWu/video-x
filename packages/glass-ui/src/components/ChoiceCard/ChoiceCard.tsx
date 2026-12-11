import { type ReactNode } from "react";

export function ChoiceCard({
  name,
  value,
  title,
  description,
  checked,
  disabled,
  onSelect,
}: {
  name: string;
  value: string;
  title: ReactNode;
  description?: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <label className="glass-choice-card">
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
      />
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
    </label>
  );
}
