import Trigger, { type TriggerRef } from "@rc-component/trigger";
import { cloneElement, useId, useRef, useState, type ReactNode } from "react";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import {
  popupContainer,
  placements,
  type TriggerElement,
} from "../../shared/popup";

export function Popover({
  trigger,
  label,
  children,
  align = "start",
  shiftY = false,
}: {
  trigger: TriggerElement;
  label: string;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end";
  shiftY?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<TriggerRef>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const reducedMotion = useReducedMotion();
  function close() {
    anchor.current?.nativeElement.focus({ preventScroll: true });
    setOpen(false);
  }
  return (
    <Trigger
      ref={anchor}
      action="click"
      popupVisible={open}
      popupMotion={reducedMotion ? undefined : overlayMotion}
      prefixCls="glass-trigger"
      onOpenChange={(next) => {
        if (!next && panel.current?.contains(document.activeElement))
          anchor.current?.nativeElement.focus({ preventScroll: true });
        setOpen(next);
      }}
      afterOpenChange={(next) => {
        const popup = panel.current;
        if (next && popup && !popup.contains(document.activeElement))
          (popup.querySelector<HTMLElement>("[data-autofocus]") ?? popup).focus(
            {
              preventScroll: true,
            },
          );
      }}
      builtinPlacements={placements}
      popupStyle={shiftY ? { paddingBlock: 6 } : undefined}
      popupAlign={
        shiftY
          ? {
              offset: [0, 0],
              overflow: { ...placements.bottomEnd.overflow, shiftY: true },
            }
          : undefined
      }
      popupPlacement={align === "end" ? "bottomEnd" : "bottomStart"}
      getPopupContainer={popupContainer}
      zIndex={75}
      autoDestroy
      popup={
        <div
          id={id}
          ref={panel}
          role="dialog"
          tabIndex={-1}
          aria-label={label}
          className="glass-ui-surface glass-popover"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.defaultPrevented) {
              event.stopPropagation();
              close();
            }
          }}
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      }
    >
      {cloneElement(trigger, {
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
      })}
    </Trigger>
  );
}
