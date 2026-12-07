export type ProgressTone = "accent" | "success" | "warning" | "danger";

function clamp(value: number, max: number) {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(Math.max(value, 0), max);
}

export function Progress({
  value,
  max = 100,
  label,
  tone = "accent",
  showValue = false,
  size = "md",
  className,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: ProgressTone;
  showValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const safe = clamp(value, max);
  const percent = (safe / max) * 100;
  return (
    <div
      className={"vx-progress" + (className ? " " + className : "")}
      data-size={size}
      data-tone={tone}
    >
      <div className="vx-progress-head">
        <span>{label}</span>
        {showValue && <span>{Math.round(percent)}%</span>}
      </div>
      <div
        className="vx-progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={safe}
      >
        <span className="vx-progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function Meter({
  value,
  max = 100,
  label,
  tone = "auto",
  showValue = true,
  size = "md",
  className,
}: {
  value: number;
  max?: number;
  label: string;
  tone?: ProgressTone | "auto";
  showValue?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const safe = clamp(value, max);
  const percent = (safe / max) * 100;
  const resolved =
    tone === "auto"
      ? percent >= 88
        ? "danger"
        : percent >= 70
          ? "warning"
          : "success"
      : tone;
  return (
    <div
      className={"vx-progress" + (className ? " " + className : "")}
      data-size={size}
      data-tone={resolved}
    >
      <div className="vx-progress-head">
        <span>{label}</span>
        {showValue && <span>{Math.round(percent)}%</span>}
      </div>
      <div
        className="vx-progress-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={safe}
      >
        <span className="vx-progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
