import RcSelect from "@rc-component/select";
import { type ControlSize } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import { popupContainer } from "../../shared/popup";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = {
  id?: string;
  label: string;
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  searchable?: boolean;
  disabled?: boolean;
  borderless?: boolean;
  size?: ControlSize;
  invalid?: boolean;
};

export function Select({
  id,
  label,
  options,
  value,
  defaultValue,
  placeholder = "请选择",
  onValueChange,
  disabled,
  borderless,
  size = "md",
  invalid,
  searchable,
}: SelectProps) {
  const reducedMotion = useReducedMotion();
  return (
    <div
      className="glass-select-frame"
      data-borderless={borderless || undefined}
      data-size={size}
      data-invalid={invalid || undefined}
    >
      <RcSelect<string>
        prefixCls="glass-select"
        id={id}
        aria-label={label}
        aria-invalid={invalid || undefined}
        options={[...options]}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        disabled={disabled}
        onChange={onValueChange}
        showSearch={searchable ? { optionFilterProp: "label" } : false}
        virtual={false}
        notFoundContent="没有匹配结果"
        suffixIcon={<Icon name="chevron" size={15} />}
        menuItemSelectedIcon={<Icon name="check" size={14} />}
        getPopupContainer={popupContainer}
        popupClassName="glass-ui-surface"
        transitionName={reducedMotion ? undefined : overlayMotion.motionName}
      />
    </div>
  );
}
