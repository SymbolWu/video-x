import RcCollapse from "@rc-component/collapse";
import { type ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { expandMotion, useReducedMotion } from "../../shared/motion";

export function Collapse({
  items,
  defaultOpen,
}: {
  items: { key: string; label: ReactNode; children: ReactNode }[];
  defaultOpen?: string[];
}) {
  const reducedMotion = useReducedMotion();
  return (
    <RcCollapse
      prefixCls="glass-collapse"
      items={items}
      defaultActiveKey={defaultOpen}
      openMotion={reducedMotion ? undefined : expandMotion}
      expandIcon={() => <Icon name="chevronRight" size={14} />}
    />
  );
}
