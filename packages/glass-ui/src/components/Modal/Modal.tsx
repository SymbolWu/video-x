import RcDialog from "@rc-component/dialog";
import { type ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";

export type OverlayProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 520,
}: OverlayProps & { width?: number }) {
  const reducedMotion = useReducedMotion();
  return (
    <RcDialog
      prefixCls="glass-dialog"
      visible={open}
      title={title}
      onClose={onClose}
      footer={footer}
      width={width}
      zIndex={60}
      transitionName={reducedMotion ? undefined : overlayMotion.motionName}
      maskTransitionName={reducedMotion ? undefined : overlayMotion.motionName}
      focusTriggerAfterClose
      closable={{
        "aria-label": "关闭",
        closeIcon: <Icon name="close" size={17} />,
      }}
      classNames={{ container: "glass-ui-surface" }}
    >
      {children}
    </RcDialog>
  );
}
