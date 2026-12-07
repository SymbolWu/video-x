import type { ReactNode } from "react";

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="vx-empty">
      {icon && (
        <span className="vx-empty-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action && <div className="vx-empty-actions">{action}</div>}
    </div>
  );
}
