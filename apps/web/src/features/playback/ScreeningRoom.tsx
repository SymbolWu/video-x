import "./playback.css";
import { useLayoutEffect, useState, type ReactNode } from "react";
export function ScreeningRoom({
  title,
  selector,
  onClose,
  children,
  message,
}: {
  title: string;
  selector: (container: HTMLElement) => ReactNode;
  onClose: () => void;
  children: ReactNode;
  message: string;
}) {
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  useLayoutEffect(() => {
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [dialog]);
  return (
    <dialog
      ref={setDialog}
      className="screening-room"
      aria-label={title + " · 正在播放"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <header className="screening-controls">
        <button type="button" onClick={onClose}>
          ← 退出播放
        </button>
        <strong>{title}</strong>
        {dialog && selector(dialog)}
      </header>
      {children}
      {message && <small role="status">{message}</small>}
    </dialog>
  );
}
