import { type CheckProps } from "../Checkbox/Checkbox";

export function Radio({ label, onCheckedChange, ...props }: CheckProps) {
  return (
    <label className="glass-choice">
      <input
        {...props}
        type="radio"
        onChange={(event) => onCheckedChange?.(event.currentTarget.checked)}
      />
      {label}
    </label>
  );
}
