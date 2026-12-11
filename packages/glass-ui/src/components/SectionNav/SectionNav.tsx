import type { ReactNode } from "react";

export function SectionNav({
  label,
  items,
  current,
}: {
  label: string;
  items: readonly { href: string; label: ReactNode }[];
  current?: string;
}) {
  return (
    <nav className="glass-section-nav" aria-label={label}>
      {items.map(({ href, label: text }) => (
        <a
          key={href}
          href={href}
          aria-current={href === current ? "location" : undefined}
        >
          {text}
        </a>
      ))}
    </nav>
  );
}
