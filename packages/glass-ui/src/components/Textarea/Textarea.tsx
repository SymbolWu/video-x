import {
  TextArea as RcTextArea,
  type TextAreaProps,
} from "@rc-component/input";

export function Textarea({
  borderless,
  className,
  ...props
}: TextAreaProps & { borderless?: boolean }) {
  return (
    <RcTextArea
      {...props}
      className={"glass-input" + (className ? " " + className : "")}
      data-borderless={borderless || undefined}
    />
  );
}
