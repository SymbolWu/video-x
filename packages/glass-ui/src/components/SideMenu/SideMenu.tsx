import type { ReactNode } from "react";
import { Icon, type IconName } from "../Icon/Icon";
import { Tooltip } from "../Tooltip/Tooltip";

export type SideMenuItem = {
  key: string;
  label: string;
  icon: IconName;
  count?: number;
  href?: string;
};

type MenuSlot = ReactNode | ((collapsed: boolean) => ReactNode);

export type SideMenuProps = {
  label: string;
  groups: readonly { title: string; items: readonly SideMenuItem[] }[];
  activeKey: string;
  onSelect?: (key: string) => void;
  collapsed?: boolean;
  brand?: MenuSlot;
  footer?: MenuSlot;
};

export function SideMenu({
  label,
  groups,
  activeKey,
  onSelect,
  collapsed = false,
  brand,
  footer,
}: SideMenuProps) {
  function slot(content: MenuSlot) {
    return typeof content === "function" ? content(collapsed) : content;
  }
  function renderItem({ key, label, icon, count, href }: SideMenuItem) {
    const name = count === undefined ? label : label + " · " + count;
    const props = {
      className: "g2-side-item",
      "aria-label": name,
      "aria-current": activeKey === key ? ("page" as const) : undefined,
    };
    const content = (
      <>
        <Icon name={icon} size={17} />
        {!collapsed && <span>{label}</span>}
        {!collapsed && count !== undefined && <small>{count}</small>}
      </>
    );
    const entry = href ? (
      <a
        {...props}
        href={href}
        onClick={(event) => {
          if (
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          )
            onSelect?.(key);
        }}
      >
        {content}
      </a>
    ) : (
      <button {...props} type="button" onClick={() => onSelect?.(key)}>
        {content}
      </button>
    );
    return (
      <li key={key}>
        {collapsed ? (
          <Tooltip label={name} side="right">
            {entry}
          </Tooltip>
        ) : (
          entry
        )}
      </li>
    );
  }
  return (
    <aside
      className="g2-side-menu"
      data-glass-material="frost"
      data-collapsed={collapsed}
    >
      {brand && <div className="g2-side-brand">{slot(brand)}</div>}
      <nav aria-label={label}>
        {groups.map(({ title, items }) => (
          <div key={title} role="group" aria-label={title}>
            {!collapsed && <div className="g2-side-title">{title}</div>}
            <ul>{items.map(renderItem)}</ul>
          </div>
        ))}
      </nav>
      {footer && <div className="g2-side-footer">{slot(footer)}</div>}
    </aside>
  );
}
