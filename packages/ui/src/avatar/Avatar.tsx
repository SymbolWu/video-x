import { useEffect, useState } from "react";

export function Avatar({
  name,
  src,
  size = 48,
  shape = "circle",
}: {
  name: string;
  src?: string | null;
  size?: number;
  shape?: "circle" | "square";
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const initials = name.trim().slice(0, 1).toUpperCase() || "?";
  return (
    <span
      className="vx-avatar"
      data-shape={shape}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.32)),
      }}
      aria-hidden="true"
    >
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        initials
      )}
    </span>
  );
}
