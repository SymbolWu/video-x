import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  iconRight,
  block = false,
  className,
  children,
  type = "button",
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
}) {
  return (
    <button
      {...rest}
      type={type}
      className={"vx-btn" + (className ? " " + className : "")}
      data-variant={variant}
      data-size={size}
      data-block={block || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
    >
      {loading ? <span className="vx-spinner" aria-hidden="true" /> : icon}
      {children != null && <span className="vx-btn-label">{children}</span>}
      {iconRight}
    </button>
  );
}

export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  icon,
  className,
  type = "button",
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon: ReactNode;
}) {
  return (
    <button
      {...rest}
      type={type}
      className={"vx-btn vx-btn-icon" + (className ? " " + className : "")}
      data-variant={variant}
      data-size={size}
      aria-label={label}
      title={rest.title ?? label}
    >
      {icon}
    </button>
  );
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  block = false,
  className,
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
}) {
  return (
    <a
      {...rest}
      className={"vx-btn" + (className ? " " + className : "")}
      data-variant={variant}
      data-size={size}
      data-block={block || undefined}
    >
      {icon}
      {children != null && <span className="vx-btn-label">{children}</span>}
      {iconRight}
    </a>
  );
}
