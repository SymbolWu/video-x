import type { ReactNode } from "react";

type BreadcrumbItem = { label: ReactNode; href?: string; onClick?: () => void };

export function Breadcrumb({
  items,
  label = "当前位置",
}: {
  items: readonly BreadcrumbItem[];
  label?: string;
}) {
  return (
    <nav className="glass-breadcrumb" aria-label={label}>
      <ol>
        {items.map(({ label: text, href, onClick }, index) => {
          const current = index === items.length - 1;
          return (
            <li key={index}>
              {index > 0 && <span aria-hidden="true">›</span>}
              {current ? (
                <span aria-current="page">{text}</span>
              ) : href ? (
                <a href={href}>{text}</a>
              ) : onClick ? (
                <button type="button" onClick={onClick}>
                  {text}
                </button>
              ) : (
                text
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
