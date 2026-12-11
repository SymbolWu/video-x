import RcSegmented from "@rc-component/segmented";
import { useId, type ReactNode } from "react";

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onValueChange,
  variant = "segmented",
}: {
  label: string;
  options: { value: T; label: ReactNode; disabled?: boolean }[];
  value: T;
  onValueChange: (value: T) => void;
  variant?: "segmented" | "pills";
}) {
  const name = useId();
  return (
    <RcSegmented
      prefixCls="glass-segmented"
      aria-label={label}
      name={name}
      data-variant={variant}
      options={options}
      value={value}
      onChange={onValueChange}
    />
  );
}
