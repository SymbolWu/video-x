import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ToastTone = "neutral" | "success" | "warning" | "danger";
export type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
  duration?: number;
};
type ToastItem = ToastInput & { id: string };

const ToastContext = createContext<{
  toast: (input: ToastInput) => string;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, number>());
  const next = useRef(0);
  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);
  const toast = useCallback(
    (input: ToastInput) => {
      const id = "toast-" + ++next.current;
      setItems((current) => [...current, { ...input, id }]);
      const duration = input.duration ?? 4000;
      if (duration > 0) {
        timers.current.set(
          id,
          window.setTimeout(() => remove(id), duration),
        );
      }
      return id;
    },
    [remove],
  );
  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current.clear();
    },
    [],
  );
  return (
    <ToastContext value={{ toast }}>
      {children}
      <div className="vx-toast-viewport" aria-live="polite" aria-label="通知">
        {items.map((item) => (
          <div
            className="vx-toast vx-glass-menu"
            key={item.id}
            data-tone={item.tone ?? "neutral"}
            role={item.tone === "danger" ? "alert" : "status"}
          >
            <span className="vx-toast-dot" aria-hidden="true" />
            <div className="vx-toast-copy">
              <strong>{item.title}</strong>
              {item.description && <p>{item.description}</p>}
            </div>
            <button
              type="button"
              className="vx-toast-close"
              aria-label="关闭通知"
              onClick={() => remove(item.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast 必须在 <ToastProvider> 内使用");
  return context;
}
