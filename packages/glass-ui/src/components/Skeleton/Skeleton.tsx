export function Skeleton({
  label = "加载中",
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div className="glass-skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <i aria-hidden="true" key={index} />
      ))}
    </div>
  );
}
