import { type ReactNode } from "react";

export function PageLayout({
  header,
  filters,
  children,
}: {
  header: ReactNode;
  filters?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="glass-page-layout">
      {header}
      {filters && <div className="glass-page-filters">{filters}</div>}
      {children}
    </div>
  );
}
