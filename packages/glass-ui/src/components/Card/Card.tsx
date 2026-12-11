import { type ReactNode } from "react";

export function Card({
  title,
  actions,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="glass-card">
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
