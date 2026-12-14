import RcTooltip from "@rc-component/tooltip";
import {
  useEffect,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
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
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!visible) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setVisible(false);
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [visible]);
  return (
    <RcTooltip
      id={useId()}
      prefixCls="glass-tooltip"
      visible={visible}
      onVisibleChange={setVisible}
      trigger={["hover", "focus"]}
      placement={side}
      overlay={<div className="glass-tooltip-content">{label}</div>}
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
