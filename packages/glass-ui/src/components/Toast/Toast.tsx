import { useNotification } from "@rc-component/notification";
import { createContext, useContext, type ReactNode } from "react";
import { Alert } from "../Alert/Alert";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import { type Tone } from "../../shared/tone";

type ToastOptions = { message: ReactNode; tone?: Tone; duration?: number };

const ToastContext = createContext<((options: ToastOptions) => void) | null>(
  null,
);

export function ToastProvider({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();
  const [api, holder] = useNotification({
    prefixCls: "glass-toast",
    placement: "topRight",
    maxCount: 4,
    motion: reducedMotion ? undefined : overlayMotion,
  });
  return (
    <ToastContext.Provider
      value={({ message, tone = "neutral", duration = 4 }) => {
        api.open({
          className: "glass-ui-surface",
          description: <Alert tone={tone}>{message}</Alert>,
          duration,
          closable: {
            closeIcon: <Icon name="close" size={15} />,
            "aria-label": "关闭通知",
          },
        });
      }}
    >
      {children}
      {holder}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast requires ToastProvider");
  return toast;
}

// Keep actionable messages mounted for as long as the owning operation requires.
export function Toast({
  children,
  placement = "bottom",
  role = "status",
  action,
}: {
  children: ReactNode;
  placement?: "bottom" | "bottomRight";
  role?: "status" | "alert";
  action?: ReactNode;
}) {
  return (
    <div
      className="glass-toast-message glass-ui-surface"
      data-placement={placement}
      role={role}
    >
      <span>{children}</span>
      {action}
    </div>
  );
}
