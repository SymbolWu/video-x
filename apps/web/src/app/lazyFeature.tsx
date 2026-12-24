import { lazy, Suspense, type ComponentType } from "react";
import { Alert, Button, Spinner, Toast } from "@video-x/glass-ui";

export function lazyFeature<Props extends object>(
  label: string,
  load: () => Promise<ComponentType<Props>>,
  placement: "inline" | "overlay" = "overlay",
) {
  const Feature = lazy(async () => {
    try {
      return { default: await load() };
    } catch {
      // A deployment can replace a chunk while the viewer is still open.
      const action = (
        <Button size="sm" onClick={() => window.location.reload()}>
          刷新页面
        </Button>
      );
      const message = `${label}加载失败，请检查网络后刷新。`;
      return {
        default: () =>
          placement === "inline" ? (
            <Alert tone="danger" action={action}>
              {message}
            </Alert>
          ) : (
            <Toast role="alert" action={action}>
              {message}
            </Toast>
          ),
      };
    }
  });
  const fallback =
    placement === "inline" ? (
      <Spinner label={`正在加载${label}…`} />
    ) : (
      <Toast>正在加载{label}…</Toast>
    );
  return function DeferredFeature(props: Props) {
    return (
      <Suspense fallback={fallback}>
        <Feature {...props} />
      </Suspense>
    );
  };
}
