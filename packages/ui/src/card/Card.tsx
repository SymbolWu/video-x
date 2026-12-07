import type { ReactNode } from "react";

export function Card({
  title,
  description,
  actions,
  children,
  className,
  id,
  ariaLabel,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  ariaLabel?: string;
}) {
  return (
    <section
      id={id}
      aria-label={ariaLabel}
      className={"vx-card" + (className ? " " + className : "")}
    >
      {(title || actions) && (
        <header className="vx-card-head">
          <div className="vx-card-heading">
            {title && <h3 className="vx-card-title">{title}</h3>}
            {description && <p className="vx-card-desc">{description}</p>}
          </div>
          {actions && <div className="vx-card-actions">{actions}</div>}
        </header>
      )}
      <div className="vx-card-body">{children}</div>
    </section>
  );
}
