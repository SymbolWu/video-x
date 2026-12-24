import { type ReactNode } from "react";

export function Card({
  title,
  actions,
  ariaLabel,
  variant,
  compactHeader = false,
  solid = false,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  ariaLabel?: string;
  variant?: "default" | "subtle";
  compactHeader?: boolean;
  solid?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className="glass-card"
      aria-label={ariaLabel}
      data-variant={solid ? undefined : variant}
      data-solid={solid || undefined}
      data-glass-panel={!solid || undefined}
      data-compact-header={(compactHeader && !!(title || actions)) || undefined}
    >
      {(title || actions) && (
        <header>
          <h3>{title}</h3>
          {actions}
        </header>
      )}
      <div className="glass-card-body">{children}</div>
    </section>
  );
}
