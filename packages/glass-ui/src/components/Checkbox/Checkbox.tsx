import RcCheckbox from "@rc-component/checkbox";
import { type InputHTMLAttributes, type ReactNode } from "react";

export type CheckProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "onChange"
> & { label: ReactNode; onCheckedChange?: (checked: boolean) => void };

export function Checkbox({
  label,
  onCheckedChange,
  variant,
  ...props
}: CheckProps & { variant?: "default" | "card" }) {
  return (
    <label className="glass-choice" data-variant={variant}>
      <RcCheckbox
        {...props}
        prefixCls="glass-check"
        onChange={(event) => onCheckedChange?.(event.target.checked)}
      />
      {label}
    </label>
  );
}
