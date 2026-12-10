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
  subtitle,
  description,
  meta,
  actions,
  headingLevel = 1,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <header className={"vx-page-header" + (className ? " " + className : "")}>
      <div className="vx-page-header-copy">
        {eyebrow && <span className="vx-page-header-eyebrow">{eyebrow}</span>}
        <div className="vx-page-header-title">
          <Heading>{title}</Heading>
          {subtitle && (
            <span className="vx-page-header-subtitle">{subtitle}</span>
          )}
          {meta && <div className="vx-page-header-meta">{meta}</div>}
        </div>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="vx-page-header-actions">{actions}</div>}
    </header>
  );
}
