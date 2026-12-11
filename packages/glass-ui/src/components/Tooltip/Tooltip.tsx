import RcTooltip from "@rc-component/tooltip";
import { useId, type ReactElement, type ReactNode } from "react";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import { popupContainer } from "../../shared/popup";

export function Tooltip({
  label,
  children,
  side = "top",
}: {
  label: ReactNode;
  children: ReactElement;
  side?: "top" | "right" | "bottom" | "left";
}) {
  const reducedMotion = useReducedMotion();
  return (
    <RcTooltip
      id={useId()}
      prefixCls="glass-tooltip"
      trigger={["hover", "focus"]}
      placement={side}
      overlay={label}
      classNames={{ container: "glass-tooltip-surface" }}
      motion={reducedMotion ? undefined : overlayMotion}
      mouseEnterDelay={0.12}
      zIndex={85}
      showArrow={false}
      getTooltipContainer={popupContainer}
      destroyOnHidden
    >
      {children}
    </RcTooltip>
  );
}
