import RcSelect from "@rc-component/select";
import { type ControlSize } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import { popupContainer } from "../../shared/popup";

// Allow a menu wider than its trigger to flip against either viewport edge.
const popupAlign = {
  offset: [0, 6],
  overflow: { adjustX: true, adjustY: true, shiftX: true },
  htmlRegion: "visible" as const,
};

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = {
  id?: string;
  label: string;
  options: readonly SelectOption[];
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  onSelect?: (value: string) => void;
  searchable?: boolean;
  disabled?: boolean;
  variant?: "default" | "simple";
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
  onSelect,
  disabled,
  variant = "default",
  borderless,
  size = "md",
  invalid,
  searchable,
}: SelectProps) {
  const reducedMotion = useReducedMotion();
  return (
    <div
      className="glass-select-frame"
      data-variant={variant}
      data-borderless={borderless || undefined}
      data-size={size}
      data-invalid={invalid || undefined}
    >
      <RcSelect<string>
        prefixCls="glass-select"
        title=""
        id={id}
        aria-label={label}
        aria-invalid={invalid || undefined}
        options={[...options]}
        value={value}
        defaultValue={defaultValue}
        placeholder={placeholder}
        disabled={disabled}
        onChange={onValueChange}
        onSelect={onSelect}
        showSearch={searchable ? { optionFilterProp: "label" } : false}
        labelRender={({ label, value }) => (
          <span className="glass-select-label">{label ?? value}</span>
        )}
        virtual={false}
        // Let the viewport determine the list height instead of rc's fixed 200px.
        listHeight={0}
        popupAlign={popupAlign}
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
