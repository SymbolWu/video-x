import RcInput, { type InputProps as RcInputProps } from "@rc-component/input";

export function Input({
  borderless,
  className,
  ...props
}: RcInputProps & { borderless?: boolean }) {
  return (
    <RcInput
      {...props}
      className={"glass-input" + (className ? " " + className : "")}
      data-borderless={borderless || undefined}
    />
  );
}
