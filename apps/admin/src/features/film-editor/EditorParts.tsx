import { Alert, Button } from "@video-x/glass-ui";

export function EditorError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert tone="danger">
      {typeof error === "string"
        ? error
        : error instanceof Error
          ? error.message
          : "请求失败，请重试"}
    </Alert>
  );
}

export function CategoryChoices({
  label,
  items,
  value,
  onValueChange,
}: {
  label: string;
  items: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
}) {
  return (
    <div className="editor-options" role="group" aria-label={label}>
      {items.map((item) => (
        <Button
          key={item.value}
          size="sm"
          aria-pressed={value === item.value}
          variant={value === item.value ? "primary" : "secondary"}
          onClick={() => onValueChange(item.value)}
        >
          {item.label}
        </Button>
      ))}
    </div>
  );
}
