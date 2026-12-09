export function Divider({
  orientation = "horizontal",
  decorative = false,
  className,
}: {
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
  className?: string;
}) {
  return (
    <span
      className={className ? `vx-divider ${className}` : "vx-divider"}
      data-orientation={orientation}
      role={decorative ? undefined : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      aria-hidden={decorative || undefined}
    />
  );
}
