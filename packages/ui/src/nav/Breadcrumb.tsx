import type { ReactNode } from "react";

export type BreadcrumbItem = {
  label: string;
  href?: string;
  onClick?: () => void;
};

export function Breadcrumb({
  items,
  label = "面包屑",
  separator = "/",
}: {
  items: BreadcrumbItem[];
  label?: string;
  separator?: ReactNode;
}) {
  return (
    <nav className="vx-breadcrumb" aria-label={label}>
      <ol>
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={item.label + index}>
              {index > 0 && (
                <span className="vx-breadcrumb-sep" aria-hidden="true">
                  {separator}
                </span>
              )}
              {current ? (
                <span aria-current="page">{item.label}</span>
              ) : item.href ? (
                <a href={item.href}>{item.label}</a>
              ) : item.onClick ? (
                <button type="button" onClick={item.onClick}>
                  {item.label}
                </button>
              ) : (
                <span>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
