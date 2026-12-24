import RcDrawer from "@rc-component/drawer";
import { useId } from "react";
import { type OverlayProps } from "../Modal/Modal";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import { handleOverlayScroll } from "../../shared/overlay";

export function Drawer({
  open,
  title,
  onClose,
  children,
  footer,
  container,
  placement = "right",
  variant = "default",
}: OverlayProps & {
  container?: HTMLElement;
  placement?: "right" | "left" | "bottom";
  variant?: "default" | "queue";
}) {
  const titleId = useId();
  const reducedMotion = useReducedMotion();
  const queue = variant === "queue";
  const width = queue ? 400 : 420;
  return (
    <RcDrawer
      getContainer={container}
      open={open}
      onClose={onClose}
      prefixCls="glass-drawer"
      placement={placement}
      motion={reducedMotion ? undefined : overlayMotion}
      maskMotion={reducedMotion ? undefined : overlayMotion}
      size={placement === "bottom" ? "auto" : `min(${width}px, 100vw)`}
      zIndex={60}
      aria-labelledby={titleId}
      className={
        queue ? "glass-ui-surface glass-queue-surface" : "glass-ui-surface"
      }
      focusTrap
      focusTriggerAfterClose
      destroyOnHidden
    >
      <header className="glass-drawer-heading">
        <h2 id={titleId}>{title}</h2>
        <Button
          size={queue ? "lg" : "xs"}
          aria-label="关闭"
          tooltip=""
          icon={<Icon name="close" size={17} />}
          onClick={onClose}
        />
      </header>
      <div className="glass-drawer-body" onScroll={handleOverlayScroll}>
        {children}
      </div>
      {footer && <footer className="glass-drawer-footer">{footer}</footer>}
    </RcDrawer>
  );
}
