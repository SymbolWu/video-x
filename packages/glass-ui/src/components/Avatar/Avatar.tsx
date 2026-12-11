import { useState } from "react";

export function Avatar({
  name,
  src,
  size = 36,
}: {
  name: string;
  src?: string;
  size?: number;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <span
      className="glass-avatar"
      style={{ width: size, height: size }}
      role="img"
      aria-label={name}
    >
      {src && src !== failed ? (
        <img src={src} alt="" onError={() => setFailed(src)} />
      ) : (
        (Array.from(name.trim())[0] ?? "?")
      )}
    </span>
  );
}
