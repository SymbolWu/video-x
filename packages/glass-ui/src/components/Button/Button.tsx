import {
  Children,
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Tooltip } from "../Tooltip/Tooltip";

export type ControlSize = "xs" | "sm" | "md" | "lg";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "option"
  | "ghost"
  | "link"
  | "danger";

type ButtonOptions = {
  variant?: ButtonVariant;
  highlight?: boolean;
  size?: ControlSize;
  loading?: boolean;
  icon?: ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  tooltip?: string;
  tooltipSide?: "top" | "right" | "bottom" | "left";
};

export type ButtonProps = ButtonOptions &
  (
    | (ComponentPropsWithRef<"button"> & { href?: never })
    | (Omit<ComponentPropsWithRef<"a">, "href"> & { href: string })
  );

function blockLinkActivation(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  event.stopPropagation();
}

export function Button({
  variant,
  highlight,
  size = "md",
  loading,
  icon,
  disabled,
  disabledReason,
  tooltip,
  tooltipSide,
  children,
  className,
  ...nativeProps
}: ButtonProps) {
  const inactive = disabled || loading || !!disabledReason;
  const hasChildren = Children.toArray(children).some((child) => child !== "");
  const iconOnly = Boolean(icon) && !hasChildren;
  const linked = nativeProps.href !== undefined;
  const appearance = {
    className: "glass-button" + (className ? " " + className : ""),
    "data-variant":
      variant ?? (linked ? "link" : iconOnly ? "ghost" : "secondary"),
    "data-size": size,
    "data-highlight": inactive ? undefined : highlight,
    "data-icon-only": iconOnly ? "" : undefined,
    "data-disabled": inactive || undefined,
    "aria-busy": loading || nativeProps["aria-busy"],
  };
  const content = (
    <>
      {loading ? <i className="glass-spinner" aria-hidden="true" /> : icon}
      {children}
    </>
  );
  let control;
  if (linked) {
    const { href, ...linkProps } = nativeProps;
    control = (
      <a
        {...linkProps}
        {...appearance}
        href={inactive ? undefined : href}
        role={linkProps.role ?? (inactive ? "link" : undefined)}
        aria-disabled={inactive || linkProps["aria-disabled"]}
        tabIndex={inactive ? -1 : linkProps.tabIndex}
        onClick={inactive ? blockLinkActivation : linkProps.onClick}
        onAuxClick={inactive ? blockLinkActivation : linkProps.onAuxClick}
      >
        {content}
      </a>
    );
  } else {
    const { type = "button", ...buttonProps } = nativeProps;
    control = (
      <button {...buttonProps} {...appearance} type={type} disabled={inactive}>
        {content}
      </button>
    );
  }

  const label = nativeProps["aria-label"];
  const tip =
    disabledReason && iconOnly && label
      ? label + " · " + disabledReason
      : disabledReason || (tooltip ?? (iconOnly ? label : undefined));
  if (!tip) return control;
  if (!inactive)
    return (
      <Tooltip label={tip} side={tooltipSide}>
        {control}
      </Tooltip>
    );
  return (
    <Tooltip label={tip} side={tooltipSide}>
      <span
        className="glass-disabled-trigger"
        tabIndex={0}
        role="group"
        aria-label={
          label ?? (typeof children === "string" ? children : undefined)
        }
      >
        {control}
      </span>
    </Tooltip>
  );
}
