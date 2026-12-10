import type { InputHTMLAttributes, ReactNode } from "react";

type ChoiceProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "children"
> & {
  label: ReactNode;
  description?: ReactNode;
};

function ChoiceText({
  label,
  description,
}: {
  label: ReactNode;
  description?: ReactNode;
}) {
  return (
    <span className="vx-choice-text">
      <span>{label}</span>
      {description && <small>{description}</small>}
    </span>
  );
}

export function Checkbox({
  label,
  description,
  className,
  ...rest
}: Omit<ChoiceProps, "label"> &
  ({ label: ReactNode } | { label?: never; "aria-label": string })) {
  return (
    <label className={"vx-choice" + (className ? " " + className : "")}>
      <input {...rest} type="checkbox" className="vx-choice-input" />
      <span className="vx-choice-box" aria-hidden="true" />
      {(label != null || description) && (
        <ChoiceText label={label} description={description} />
      )}
    </label>
  );
}

export function Switch({
  label,
  description,
  className,
  ...rest
}: ChoiceProps) {
  return (
    <label className={"vx-choice" + (className ? " " + className : "")}>
      <input
        {...rest}
        type="checkbox"
        role="switch"
        className="vx-choice-input"
      />
      <span className="vx-switch-track" aria-hidden="true">
        <span className="vx-switch-knob" />
      </span>
      <ChoiceText label={label} description={description} />
    </label>
  );
}

export function Radio({ label, description, className, ...rest }: ChoiceProps) {
  return (
    <label className={"vx-choice" + (className ? " " + className : "")}>
      <input {...rest} type="radio" className="vx-choice-input" />
      <span className="vx-radio-dot" aria-hidden="true" />
      <ChoiceText label={label} description={description} />
    </label>
  );
}
