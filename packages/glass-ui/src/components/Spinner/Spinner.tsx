export function Spinner({ label = "加载中" }: { label?: string }) {
  return (
    <span className="glass-loading" role="status">
      <i className="glass-spinner" aria-hidden="true" />
      {label}
    </span>
  );
}
