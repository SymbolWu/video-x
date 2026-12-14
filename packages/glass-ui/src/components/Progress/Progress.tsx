export function Progress({ label, value }: { label: string; value: number }) {
  const percent = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;
  return (
    <div
      className="glass-progress"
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
      <span aria-hidden="true">{percent}%</span>
    </div>
  );
}
