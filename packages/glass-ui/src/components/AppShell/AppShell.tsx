import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../Button/Button";
import { Drawer } from "../Drawer/Drawer";
import { Icon } from "../Icon/Icon";
import { SideMenu, type SideMenuProps } from "../SideMenu/SideMenu";
import { TopBar, type TopBarProps } from "../TopBar/TopBar";

export type AppShellProps = {
  sideMenu?: Omit<SideMenuProps, "collapsed">;
  topBar: TopBarProps;
  children: ReactNode;
};

export function AppShell({ sideMenu, topBar, children }: AppShellProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const small = entry.contentRect.width < 680;
      setNarrow(small);
      if (!small) setOpen(false);
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const dock = narrow && !sideMenu ? topBar.navigation : undefined;
  const footer = sideMenu?.footer;
  return (
    <div className="g2-app-shell" ref={frame} data-narrow={narrow}>
      {sideMenu && !narrow && (
        <SideMenu
          {...sideMenu}
          collapsed={collapsed}
          footer={
            <>
              {typeof footer === "function" ? footer(collapsed) : footer}
              <Button
                className="g2-app-toggle"
                size="sm"
                tooltipSide="right"
                aria-label={collapsed ? "展开侧栏" : "收起侧栏"}
                aria-expanded={!collapsed}
                icon={
                  <Icon
                    name={collapsed ? "chevronRight" : "chevronLeft"}
                    size={18}
                  />
                }
                onClick={() => setCollapsed(!collapsed)}
              />
            </>
          }
        />
      )}
      <div className="g2-app-panel">
        <TopBar
          {...topBar}
          navigation={dock ? undefined : topBar.navigation}
          leading={
            <>
              {sideMenu && narrow && (
                <Button
                  size="sm"
                  tooltip=""
                  aria-label="打开侧栏"
                  aria-expanded={open}
                  aria-haspopup="dialog"
                  icon={<Icon name="list" size={18} />}
                  onClick={() => setOpen(true)}
                />
              )}
              {topBar.leading}
            </>
          }
        />
        <div className="g2-app-content">{children}</div>
        {dock && (
          <div className="g2-bar-nav g2-app-dock" data-glass-material="frost">
            {dock}
          </div>
        )}
      </div>
      {sideMenu && narrow && (
        <Drawer
          title={sideMenu.label}
          placement="left"
          open={open}
          onClose={() => setOpen(false)}
        >
          <div
            className="g2-app-drawer"
            onClick={(event) => {
              // Links in the brand and footer can navigate outside the menu items.
              if (
                event.target instanceof Element &&
                event.target.closest("a[href]") &&
                !event.defaultPrevented &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.altKey &&
                !event.shiftKey
              )
                setOpen(false);
            }}
          >
            <SideMenu
              {...sideMenu}
              onSelect={(key) => {
                setOpen(false);
                sideMenu.onSelect?.(key);
              }}
            />
          </div>
        </Drawer>
      )}
    </div>
  );
}
