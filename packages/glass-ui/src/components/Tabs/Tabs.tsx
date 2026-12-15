import RcTabs from "@rc-component/tabs";
import type { ReactNode } from "react";

const tabAnimation = { inkBar: true, tabPane: false };

export type TabItem = {
  key: string;
  label: ReactNode;
  children: ReactNode;
  disabled?: boolean;
};

export function Tabs({
  items,
  value,
  defaultValue,
  onValueChange,
}: {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (key: string) => void;
}) {
  return (
    <RcTabs
      prefixCls="glass-tabs"
      more={{ icon: "更多", trigger: ["click"] }}
      locale={{ dropdownAriaLabel: "更多页签" }}
      classNames={{ popup: "glass-ui-surface glass-menu-panel" }}
      items={items}
      activeKey={value}
      defaultActiveKey={defaultValue}
      onChange={onValueChange}
      animated={tabAnimation}
    />
  );
}
