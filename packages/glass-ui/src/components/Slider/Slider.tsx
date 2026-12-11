import RcSlider from "@rc-component/slider";

export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  disabled,
  onValueChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onValueChange: (value: number) => void;
}) {
  return (
    <RcSlider
      prefixCls="glass-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      ariaLabelForHandle={label}
      onChange={(next) => {
        if (typeof next === "number") onValueChange(next);
      }}
    />
  );
}
