import type { ReactNode } from "react";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={"vx-field" + (className ? " " + className : "")}>
      <label className="vx-field-label" htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="vx-field-required" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p className="vx-field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="vx-field-hint">{hint}</p>
      ) : null}
    </div>
  );
}
