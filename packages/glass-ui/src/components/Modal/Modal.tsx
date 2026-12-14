import RcDialog from "@rc-component/dialog";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Alert } from "../Alert/Alert";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";

export type OverlayProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

type ModalProps = OverlayProps & { width?: number };

function ModalDialog({
  open,
  title,
  onClose,
  children,
  footer,
  width = 520,
  closeDisabled,
  maskClosable = true,
  afterClose,
  afterOpenChange,
}: ModalProps & {
  closeDisabled?: boolean;
  maskClosable?: boolean;
  afterClose?: () => void;
  afterOpenChange?: (open: boolean) => void;
}) {
  const reducedMotion = useReducedMotion();
  return (
    <RcDialog
      prefixCls="glass-dialog"
      visible={open}
      title={title}
      onClose={onClose}
      afterClose={afterClose}
      afterOpenChange={afterOpenChange}
      footer={footer}
      width={width}
      zIndex={60}
      maskClosable={maskClosable}
      transitionName={reducedMotion ? undefined : overlayMotion.motionName}
      maskTransitionName={reducedMotion ? undefined : overlayMotion.motionName}
      focusTriggerAfterClose
      closable={{
        "aria-label": "关闭",
        closeIcon: <Icon name="close" size={17} />,
        disabled: closeDisabled,
      }}
      classNames={{ container: "glass-ui-surface" }}
    >
      {children}
    </RcDialog>
  );
}

export type ConfirmOptions = {
  title: string;
  content: ReactNode;
  onOk?: () => void | Promise<void>;
  onCancel?: () => void;
  okText?: string;
  cancelText?: string;
  danger?: boolean;
};

function Confirmation({
  options,
  open,
  onMount,
  close,
  dispose,
}: {
  options: ConfirmOptions;
  open: boolean;
  onMount: () => void;
  close: () => void;
  dispose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(onMount, [onMount]);

  function cancel() {
    if (pending.current || !open) return;
    close();
    options.onCancel?.();
  }

  async function accept() {
    if (pending.current || !open) return;
    pending.current = true;
    setLoading(true);
    setFailed(false);
    try {
      await options.onOk?.();
      close();
    } catch {
      setFailed(true);
      setLoading(false);
      pending.current = false;
    }
  }

  return (
    <ModalDialog
      open={open}
      title={options.title}
      onClose={cancel}
      afterClose={dispose}
      afterOpenChange={(visible) => {
        if (visible) cancelButton.current?.focus({ preventScroll: true });
      }}
      width={400}
      maskClosable={false}
      closeDisabled={loading}
      footer={
        <div className="glass-actions">
          <Button
            size="sm"
            ref={cancelButton}
            disabled={loading}
            onClick={cancel}
          >
            {options.cancelText ?? "取消"}
          </Button>
          <Button
            size="sm"
            variant={options.danger ? "danger" : "primary"}
            loading={loading}
            onClick={accept}
          >
            {options.okText ?? "确认"}
          </Button>
        </div>
      }
    >
      <div className="glass-confirm-content">
        {options.content}
        {failed && <Alert tone="danger">操作未完成，请重试。</Alert>}
      </div>
    </ModalDialog>
  );
}

function confirm(options: ConfirmOptions) {
  const root = createRoot(document.createDocumentFragment());
  let mounted = false;
  let closed = false;

  function onMount() {
    mounted = true;
  }

  function dispose() {
    queueMicrotask(() => root.unmount());
  }

  function destroy() {
    if (closed) return;
    closed = true;
    if (mounted) render(false);
    else dispose();
  }

  function render(open: boolean) {
    root.render(
      <Confirmation
        options={options}
        open={open}
        onMount={onMount}
        close={destroy}
        dispose={dispose}
      />,
    );
  }

  render(true);
  return { destroy };
}

export const Modal = Object.assign(
  function Modal(props: ModalProps) {
    return <ModalDialog {...props} />;
  },
  { confirm },
);
