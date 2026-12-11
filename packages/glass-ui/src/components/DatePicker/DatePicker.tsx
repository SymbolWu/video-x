import RcPicker from "@rc-component/picker";
import dayjsConfig from "@rc-component/picker/generate/dayjs";
import locale from "@rc-component/picker/locale/zh_CN";
import dayjs from "dayjs";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import { popupContainer } from "../../shared/popup";

const format = "YYYY-MM-DD";

export default function DatePicker({
  id,
  label,
  value,
  onValueChange,
  disabled,
  borderless,
  invalid,
  min = "1800-01-01",
  max = "2500-12-31",
}: {
  id?: string;
  label: string;
  value?: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  borderless?: boolean;
  invalid?: boolean;
  min?: string;
  max?: string;
}) {
  const reducedMotion = useReducedMotion();
  const date = value ? dayjs(value) : null;
  return (
    <div
      className="glass-picker-frame"
      data-borderless={borderless || undefined}
      data-invalid={invalid || undefined}
    >
      <RcPicker
        generateConfig={dayjsConfig}
        locale={locale}
        prefixCls="glass-picker"
        id={id}
        aria-label={label}
        picker="date"
        placeholder="YYYY-MM-DD"
        format={format}
        value={date?.format(format) === value ? date : null}
        onChange={(next) =>
          onValueChange(Array.isArray(next) ? "" : (next?.format(format) ?? ""))
        }
        minDate={dayjs(min)}
        maxDate={dayjs(max)}
        disabled={disabled}
        preserveInvalidOnBlur
        suffixIcon={<Icon name="calendar" size={16} />}
        allowClear={{
          clearIcon: <Icon name="close" size={14} />,
          label: "清除日期",
        }}
        getPopupContainer={popupContainer}
        popupAlign={{ overflow: { adjustX: false, adjustY: 1, shiftX: true } }}
        classNames={{ popup: { root: "glass-ui-surface" } }}
        styles={{ popup: { root: { minWidth: 0 } } }}
        transitionName={reducedMotion ? undefined : overlayMotion.motionName}
      />
    </div>
  );
}
