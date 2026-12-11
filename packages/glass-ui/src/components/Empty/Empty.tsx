import { type ReactNode } from "react";
import { Icon } from "../Icon/Icon";

export function Empty({
  title = "暂无数据",
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="glass-empty">
      <Icon name="folder" size={27} />
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
