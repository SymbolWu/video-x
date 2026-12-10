import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from "react";
import { Tooltip, type TooltipSide } from "../tooltip/Tooltip";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "link"
  | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon,
  iconRight,
  block = false,
  wrap = false,
  className,
  children,
  type = "button",
  disabled,
  disabledReason,
  disabledTooltipSide,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
  wrap?: boolean;
  disabledReason?: string;
  disabledTooltipSide?: TooltipSide;
}) {
  const button = (
    <button
      {...rest}
      type={type}
      className={"vx-btn" + (className ? " " + className : "")}
      data-variant={variant}
      data-size={size}
      data-block={block || undefined}
      data-wrap={wrap || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading || Boolean(disabledReason)}
    >
      {loading ? <span className="vx-spinner" aria-hidden="true" /> : icon}
      {children != null && <span className="vx-btn-label">{children}</span>}
      {iconRight}
    </button>
  );
  if (!disabledReason) return button;
  const label =
    rest["aria-label"] ?? (typeof children === "string" ? children : undefined);
  return (
    <Tooltip
      label={disabledReason}
      side={disabledTooltipSide}
      disabledTrigger={{ label }}
    >
      {button}
    </Tooltip>
  );
}

export function IconButton({
  label,
  variant = "ghost",
  size = "md",
  icon,
  className,
  type = "button",
  title,
  disabled,
  disabledReason,
  tooltipSide,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon: ReactNode;
  disabledReason?: string;
  tooltipSide?: TooltipSide;
}) {
  const showTooltip = Boolean(tooltipSide || disabledReason);
  const inactive = disabled || Boolean(disabledReason);
  const button = (
    <button
      {...rest}
      type={type}
      className={"vx-btn vx-btn-icon" + (className ? " " + className : "")}
      data-variant={variant}
      data-size={size}
      aria-label={label}
      title={title ?? (showTooltip ? undefined : label)}
      disabled={inactive}
    >
      {icon}
    </button>
  );
  if (!showTooltip) return button;
  return (
    <Tooltip
      label={disabledReason ? label + " · " + disabledReason : label}
      side={tooltipSide}
      disabledTrigger={inactive ? { label } : undefined}
    >
      {button}
    </Tooltip>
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
