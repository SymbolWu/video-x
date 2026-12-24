import { useLayoutEffect, useState, type ReactNode } from "react";
import { Modal } from "@video-x/glass-ui";

export function FormDialog({
  title,
  close,
  description,
  footer,
  className = "",
  children,
  width = 720,
}: {
  title: string;
  close: () => void;
  description?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  width?: number;
}) {
  // These dialogs unmount immediately on cancel or success, before rc-dialog's exit animation.
  const [trigger] = useState(() => document.activeElement);
  useLayoutEffect(
    () => () => {
      queueMicrotask(() => {
        if (
          document.activeElement === document.body &&
          trigger instanceof HTMLElement &&
          trigger.isConnected
        )
          trigger.focus({ preventScroll: true });
      });
    },
    [trigger],
  );
  return (
    <Modal
      open
      title={<h2>{title}</h2>}
      onClose={close}
      width={width}
      footer={footer}
      className={"intake-dialog glass-ui-controls " + className}
    >
      {description && <p className="queue-dialog-description">{description}</p>}
      {children}
    </Modal>
  );
}
