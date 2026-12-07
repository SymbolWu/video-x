export function Spinner({
  size = "md",
  label = "加载中",
}: {
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  return (
    <span
      className="vx-spinner"
      data-size={size}
      role="status"
      aria-label={label}
    />
  );
}
