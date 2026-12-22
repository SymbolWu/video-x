export function Progress({
  label,
  value,
  showInfo = true,
}: {
  label: string;
  value: number;
  showInfo?: boolean;
}) {
  const percent = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;
  return (
    <span
      className="glass-progress"
      data-compact={!showInfo || undefined}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <span className="glass-progress-rail" aria-hidden="true">
        <span
          className="glass-progress-fill"
          style={{ width: percent + "%" }}
        />
      </span>
      {showInfo && <span aria-hidden="true">{percent}%</span>}
    </span>
  );
}
