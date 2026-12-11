import RcSwitch from "@rc-component/switch";
import { useId } from "react";
import { type CheckProps } from "../Checkbox/Checkbox";

export function Switch({
  label,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
}: Pick<
  CheckProps,
  "label" | "checked" | "defaultChecked" | "onCheckedChange" | "disabled"
>) {
  const id = useId();
  return (
    <div className="glass-choice">
      <RcSwitch
        prefixCls="glass-switch"
        aria-labelledby={id}
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled}
        onChange={onCheckedChange}
      />
      <span id={id}>{label}</span>
    </div>
  );
}
