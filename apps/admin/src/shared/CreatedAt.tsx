const createdTime = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function CreatedAt({ value }: { value?: string }) {
  if (!value || !Number.isFinite(Date.parse(value))) return <>—</>;
  const [date, time] = createdTime.format(new Date(value)).split(" ");
  return (
    <time dateTime={value}>
      <span>{date!.replaceAll("/", "-")}</span> <span>{time}</span>
    </time>
  );
}
