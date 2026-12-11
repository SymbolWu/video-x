import { Line } from "@rc-component/progress";

export function Progress({ label, value }: { label: string; value: number }) {
  const percent = Math.min(100, Math.max(0, value));
  return (
    <div
      className="glass-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <Line
        percent={percent}
        strokeWidth={2}
        strokeColor="var(--accent)"
        railWidth={2}
        railColor="var(--surface-4)"
        aria-hidden="true"
      />
      <span aria-hidden="true">{percent}%</span>
    </div>
  );
}
