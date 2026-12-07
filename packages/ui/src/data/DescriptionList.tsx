import type { ReactNode } from "react";

export type DescriptionItem = {
  term: ReactNode;
  description: ReactNode;
};

export function DescriptionList({
  items,
  columns = 1,
  divided = false,
  className,
}: {
  items: DescriptionItem[];
  columns?: 1 | 2;
  divided?: boolean;
  className?: string;
}) {
  return (
    <dl
      className={"vx-description-list" + (className ? " " + className : "")}
      data-columns={columns}
      data-divided={divided || undefined}
    >
      {items.map((item, index) => (
        <div className="vx-description-row" key={index}>
          <dt>{item.term}</dt>
          <dd>{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PropertyRow({
  label,
  children,
  action,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={"vx-property-row" + (className ? " " + className : "")}>
      <span className="vx-property-label">{label}</span>
      <span className="vx-property-value">{children}</span>
      {action && <span className="vx-property-action">{action}</span>}
    </div>
  );
}
