import type { ReactNode } from "react";

export function SectionHeader({
  title,
  description,
  count,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  count?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={"vx-section-header" + (className ? " " + className : "")}
    >
      <div className="vx-section-header-copy">
        <div className="vx-section-header-title">
          <h2>{title}</h2>
          {count && <span className="vx-section-header-count">{count}</span>}
        </div>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="vx-section-header-action">{action}</div>}
    </header>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  meta,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={"vx-page-header" + (className ? " " + className : "")}>
      <div className="vx-page-header-copy">
        {eyebrow && <span className="vx-page-header-eyebrow">{eyebrow}</span>}
        <div className="vx-page-header-title">
          <h1>{title}</h1>
          {meta && <div className="vx-page-header-meta">{meta}</div>}
        </div>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="vx-page-header-actions">{actions}</div>}
    </header>
  );
}
