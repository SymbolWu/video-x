import { type ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { type Tone } from "../../shared/tone";

export function Alert({
  title,
  children,
  tone = "neutral",
  action,
}: {
  title?: ReactNode;
  children?: ReactNode;
  tone?: Tone;
  action?: ReactNode;
}) {
  return (
    <div
      className="glass-alert"
      data-tone={tone}
      role={tone === "danger" ? "alert" : "status"}
    >
      <Icon name={tone === "success" ? "check" : "alert"} size={17} />
      <div>
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
}
