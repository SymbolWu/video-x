import type { ReactNode } from "react";

export type TopBarProps = {
  leading?: ReactNode;
  navigation?: ReactNode;
  actions?: ReactNode;
};

export function TopBar({ leading, navigation, actions }: TopBarProps) {
  return (
    <header className="g2-top-bar" data-glass-material="frost">
      <div className="g2-bar-leading">{leading}</div>
      {navigation && <div className="g2-bar-nav">{navigation}</div>}
      {actions && <div className="g2-bar-actions">{actions}</div>}
    </header>
  );
}
