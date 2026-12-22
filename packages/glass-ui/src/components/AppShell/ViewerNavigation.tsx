import type { CSSProperties } from "react";
import { Icon, type IconName } from "../Icon/Icon";

export function ViewerNavigation<Key extends string>({
  items,
  activeKey,
  label = "观看端导航",
  onSelect,
}: {
  items: readonly { key: Key; label: string; icon: IconName }[];
  activeKey: string;
  label?: string;
  onSelect: (key: Key) => void;
}) {
  const activeIndex = items.findIndex(({ key }) => key === activeKey);
  return (
    <nav
      className="layout-nav"
      aria-label={label}
      style={{ "--nav-index": activeIndex } as CSSProperties}
    >
      {items.map(({ key, label, icon }) => (
        <button
          type="button"
          key={key}
          aria-current={key === activeKey ? "page" : undefined}
          onClick={() => onSelect(key)}
        >
          <Icon name={icon} size={16} />
          {label}
        </button>
      ))}
    </nav>
  );
}
