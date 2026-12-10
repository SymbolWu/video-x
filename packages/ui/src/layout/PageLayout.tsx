import type { ComponentProps, ReactNode } from "react";
import { PageHeader } from "./SectionHeader";

export function PageLayout({
  children,
  className,
  filters,
  ...header
}: Omit<ComponentProps<typeof PageHeader>, "className"> & {
  children: ReactNode;
  className?: string;
  filters?: ReactNode;
}) {
  return (
    <div className={"vx-page-layout" + (className ? " " + className : "")}>
      <PageHeader {...header} />
      {filters ? (
        <div
          className="vx-page-layout-filters"
          role="group"
          aria-label="搜索与筛选"
        >
          {filters}
        </div>
      ) : null}
      <div className="vx-page-layout-content">{children}</div>
    </div>
  );
}
