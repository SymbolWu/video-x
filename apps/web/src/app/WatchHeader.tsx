import { useEffect, useRef, useState, type CSSProperties } from "react";
import { viewerThemes, type ViewerTheme } from "./ViewerTheme";
import { Icon } from "../shared/Icon";
export function WatchHeader({
  desktop,
  scope,
  nav,
  entity,
  query,
  name,
  searchOpen,
  queueCount,
  theme,
  chooseTheme,
  openQueue,
  openNav,
  changeSearch,
  toggleSearch,
  cancelSearch,
}: {
  desktop: boolean;
  scope: { name: string; kind: string } | null;
  nav: string;
  entity: string;
  query: string;
  name: string;
  searchOpen: boolean;
  queueCount: number;
  theme: ViewerTheme;
  chooseTheme: (theme: ViewerTheme) => void;
  openQueue: () => void;
  openNav: (name: string) => void;
  changeSearch: (value: string) => void;
  toggleSearch: () => void;
  cancelSearch: () => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useRef<HTMLDivElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const tabs = ["发现", "片库", "收藏"];
  const active = tabs.indexOf(scope?.kind === "收藏夹" ? "收藏" : nav);
  useEffect(() => {
    if (!settingsOpen) return;
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !settings.current?.contains(event.target)
      )
        setSettingsOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSettingsOpen(false);
      settingsButton.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [settingsOpen]);

  const [lineX, setLineX] = useState(0);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!desktop) return;
    const position = () => {
      const el = navRef.current?.querySelector<HTMLElement>(
        '[aria-current="page"]',
      );
      if (el) setLineX(el.offsetLeft + (el.offsetWidth - 22) / 2);
    };
    position();
    window.addEventListener("resize", position);
    document.fonts?.ready.then(position).catch(() => {});
    return () => window.removeEventListener("resize", position);
  }, [desktop, active, nav]);

  if (desktop)
    return (
      <header className="vh-bar">
        <div className="vh-in">
          <button
            className="vh-logo"
            aria-label="video-x 首页"
            onClick={() => openNav("发现")}
          >
            <span className="vh-mark" aria-hidden="true" />
            <span className="vh-word">
              video<b>×</b>
            </span>
          </button>
          <nav className="vh-nav" aria-label="观看导航" ref={navRef}>
            {tabs.map((item) => (
              <button
                key={item}
                aria-current={
                  (scope?.kind === "收藏夹" ? "收藏" : nav) === item
                    ? "page"
                    : undefined
                }
                onClick={() => openNav(item)}
              >
                {item}
              </button>
            ))}
            <span
              className="vh-line"
              aria-hidden="true"
              style={{ transform: `translateX(${lineX}px)` }}
            />
          </nav>
          <div className="vh-actions">
            <button
              className="vh-search"
              aria-label="搜索片库"
              onClick={toggleSearch}
            >
              <Icon name="search" size={15} />
              <span>搜索片库、演员、系列</span>
              <kbd>⌘K</kbd>
            </button>
            <button
              className="vh-icon watch-queue"
              type="button"
              onClick={openQueue}
              aria-label="播放列表"
            >
              <Icon name="queue" size={18} />
              {queueCount > 0 && <small aria-hidden="true">{queueCount}</small>}
            </button>
            <div className="vh-account" ref={settings}>
              <button
                ref={settingsButton}
                className="vh-me"
                aria-expanded={settingsOpen}
                aria-controls="vx-header-settings-panel"
                aria-label="我的"
                onClick={() => setSettingsOpen(!settingsOpen)}
              >
                <span>我的</span>
                <i aria-hidden="true">{name.slice(0, 1)}</i>
              </button>
              {settingsOpen && (
                <div className="vh-panel" id="vx-header-settings-panel">
                  <div className="vh-panel-head">
                    <i aria-hidden="true">{name.slice(0, 1)}</i>
                    <strong>我的设置</strong>
                  </div>
                  <div className="vh-themes">
                    <p>主题配色</p>
                    <div role="group" aria-label="主题配色">
                      {viewerThemes.map((option) => (
                        <button
                          key={option.id}
                          onClick={() => chooseTheme(option)}
                          aria-pressed={theme.id === option.id}
                          style={{ "--c": option.color } as CSSProperties}
                        >
                          <i aria-hidden="true" />
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="vh-panel-row"
                    onClick={() => {
                      setSettingsOpen(false);
                      openNav("我的");
                    }}
                  >
                    <Icon name="user" size={15} /> 我的资料
                    <Icon name="chevron" size={12} />
                  </button>
                  <a className="vh-panel-row" href="/manage/">
                    <Icon name="settings" size={15} /> 管理端
                    <Icon name="chevron" size={12} />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    );

  return (
    <>
      <header className="vx-top">
        <div className="vx-heading">
          <span className="vx-mark" aria-hidden="true">
            v<span>×</span>
          </span>
          {scope ? (
            <span>{scope.kind === "收藏夹" ? "收藏" : "片库"}</span>
          ) : (
            <h1>{nav}</h1>
          )}
        </div>
        <div className="vx-top-actions">
          <button
            className="vx-icon"
            aria-label="搜索片库"
            onClick={toggleSearch}
          >
            <Icon name="search" size={19} />
          </button>
          <button
            className="vx-icon watch-queue"
            type="button"
            onClick={openQueue}
            aria-label="播放列表"
          >
            <Icon name="queue" size={20} />
            {queueCount > 0 && <small aria-hidden="true">{queueCount}</small>}
          </button>
          <button
            className="vx-avatar-letter"
            aria-label="我的资料"
            onClick={() => openNav("我的")}
          >
            {name.slice(0, 1)}
          </button>
        </div>
      </header>
      {searchOpen && (
        <div className="vx-search">
          <Icon name="search" size={18} />
          <input
            autoFocus
            placeholder={
              scope
                ? "搜索当前作品"
                : `搜索${entity === "影片" ? "影片或演员" : entity}`
            }
            aria-label="搜索片库"
            value={query}
            onChange={(e) => changeSearch(e.target.value)}
          />
          <button onClick={cancelSearch}>取消</button>
        </div>
      )}
    </>
  );
}
