import { type OverlayProps, Modal } from "../Modal/Modal";
import { Button } from "../Button/Button";

export function ConfirmDialog({
  open,
  title,
  onClose,
  children,
  onConfirm,
  confirmLabel = "确认",
  danger,
  loading,
}: Omit<OverlayProps, "footer"> & {
  onConfirm: () => void;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      width={400}
      footer={
        <div className="glass-actions">
          <Button autoFocus onClick={onClose} disabled={loading}>
            取消
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {children}
    </Modal>
  );
}
