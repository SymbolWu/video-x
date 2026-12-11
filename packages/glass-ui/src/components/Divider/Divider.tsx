export function Divider({
  vertical = false,
  decorative = false,
}: {
  vertical?: boolean;
  decorative?: boolean;
}) {
  return (
    <span
      className="glass-divider"
      data-vertical={vertical || undefined}
      role={decorative ? undefined : "separator"}
      aria-hidden={decorative || undefined}
      aria-orientation={vertical ? "vertical" : "horizontal"}
    />
  );
}
