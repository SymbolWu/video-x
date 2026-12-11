import { type CSSProperties, type ReactNode } from "react";

export function Typography({
  as: Tag = "p",
  size = "body",
  muted,
  children,
}: {
  as?: "p" | "span" | "h1" | "h2" | "h3";
  size?: "body" | "section" | "title";
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <Tag
      className="glass-typography"
      data-muted={muted || undefined}
      style={
        { fontSize: `var(--glass-ui-font-${size})` } satisfies CSSProperties
      }
    >
      {children}
    </Tag>
  );
}
