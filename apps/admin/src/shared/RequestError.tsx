import { Alert } from "@video-x/glass-ui";

export function RequestError({ error }: { error: unknown }) {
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
