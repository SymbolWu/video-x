import { type ReactNode } from "react";
import { Icon } from "../Icon/Icon";

export function Empty({
  variant = "default",
  icon = <Icon name="folder" size={27} />,
  title = "暂无数据",
  description,
  action,
  role,
}: {
  variant?: "default" | "page";
  icon?: ReactNode;
  title?: ReactNode;
  description?: string;
  action?: ReactNode;
  role?: "alert" | "status";
}) {
  return (
    <div className="glass-empty" data-variant={variant} role={role}>
      {icon}
      {typeof title !== "string" ? (
        title
      ) : variant === "page" ? (
        <h3>{title}</h3>
      ) : (
        <strong>{title}</strong>
      )}
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
