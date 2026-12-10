import type { TextareaHTMLAttributes } from "react";

export function Textarea({
  className,
  borderless,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { borderless?: boolean }) {
  return (
    <textarea
      {...rest}
      className={"vx-textarea" + (className ? " " + className : "")}
      data-borderless={borderless || undefined}
    />
  );
}
