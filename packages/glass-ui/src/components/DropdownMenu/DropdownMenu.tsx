import RcMenu, { type MenuRef } from "@rc-component/menu";
import Trigger, { type TriggerRef } from "@rc-component/trigger";
import { cloneElement, useId, useRef, useState, type ReactNode } from "react";
import { overlayMotion, useReducedMotion } from "../../shared/motion";
import {
  popupContainer,
  placements,
  type TriggerElement,
} from "../../shared/popup";

export type MenuItem = {
  key: string;
  label: ReactNode;
  disabled?: boolean;
  danger?: boolean;
};

export function DropdownMenu({
  trigger,
  items,
  onSelect,
  align = "start",
}: {
  trigger: TriggerElement;
  items: readonly MenuItem[];
  onSelect: (key: string) => void;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<TriggerRef>(null);
  const menu = useRef<MenuRef>(null);
  const id = useId();
  const reducedMotion = useReducedMotion();
  return (
    <Trigger
      ref={anchor}
      action="click"
      popupVisible={open}
      popupMotion={reducedMotion ? undefined : overlayMotion}
      prefixCls="glass-trigger"
      onOpenChange={(next) => {
        if (
          !next &&
          anchor.current?.popupElement?.contains(document.activeElement)
        )
          anchor.current.nativeElement.focus();
        setOpen(next);
      }}
      afterOpenChange={(next) => {
        if (next) menu.current?.focus();
      }}
      builtinPlacements={placements}
      popupPlacement={align === "end" ? "bottomEnd" : "bottomStart"}
      getPopupContainer={popupContainer}
      zIndex={75}
      autoDestroy
      popup={
        <div className="glass-ui-surface glass-menu-panel">
          <RcMenu
            id={id}
            ref={menu}
            prefixCls="glass-menu"
            selectable={false}
            items={items.map(({ danger, ...item }) => ({
              ...item,
              className: danger ? "glass-menu-danger" : undefined,
            }))}
            onClick={({ key }) => {
              setOpen(false);
              anchor.current?.nativeElement.focus();
              onSelect(key);
            }}
          />
        </div>
      }
    >
      {cloneElement(trigger, {
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
      })}
    </Trigger>
  );
}
