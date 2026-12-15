import type { ReactNode } from "react";

export function SectionNav({
  label,
  items,
  current,
  onSelect,
}: {
  label: string;
  items: readonly { href: string; label: ReactNode }[];
  current?: string;
  onSelect?: (href: string) => void;
}) {
  return (
    <nav className="glass-section-nav" aria-label={label}>
      {items.map(({ href, label: text }) => (
        <a
          key={href}
          href={href}
          onClick={
            onSelect
              ? (event) => {
                  event.preventDefault();
                  onSelect(href);
                }
              : undefined
          }
          aria-current={href === current ? "location" : undefined}
        >
          {text}
        </a>
      ))}
    </nav>
  );
}
