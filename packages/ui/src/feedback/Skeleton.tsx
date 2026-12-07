import type { CSSProperties } from "react";

export function Skeleton({
  width = "100%",
  height = 12,
  radius = 6,
  className,
}: {
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  className?: string;
}) {
  const style: CSSProperties = {
    width,
    height,
    borderRadius: radius,
  };
  return (
    <span
      className={"vx-skeleton" + (className ? " " + className : "")}
      style={style}
      aria-hidden="true"
    />
  );
}
