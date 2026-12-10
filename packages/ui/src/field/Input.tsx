import type { InputHTMLAttributes } from "react";

export function Input({
  className,
  borderless,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { borderless?: boolean }) {
  return (
    <input
      {...rest}
      className={"vx-input" + (className ? " " + className : "")}
      data-borderless={borderless || undefined}
    />
  );
}
