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
  return (
    <>
      <header className="vx-top">
        {desktop ? (
          <>
            <button
              className="vx-wordmark"
              aria-label="video-x 首页"
              onClick={() => openNav("发现")}
            >
              <i aria-hidden="true" />
              video<span>×</span>
            </button>
            <nav
              className="vx-watch-nav"
              aria-label="观看导航"
              style={
                {
                  "--nav-index": Math.max(0, active),
                  "--nav-indicator": Number(active >= 0),
                } as CSSProperties
              }
            >
              {tabs.map((name) => (
                <button
                  key={name}
                  aria-current={
                    (scope?.kind === "收藏夹" ? "收藏" : nav) === name
                      ? "page"
                      : undefined
                  }
                  onClick={() => openNav(name)}
                >
                  {name}
                </button>
              ))}
            </nav>
          </>
        ) : (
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
        )}
        <div className="vx-top-actions">
          <button
            className={desktop ? "vx-desktop-search" : "vx-icon"}
            aria-label="搜索片库"
            onClick={toggleSearch}
          >
            <Icon name="search" size={17} />
            {desktop && (
              <>
                <span>搜索片库、演员、系列</span>
                <kbd>⌘K</kbd>
              </>
            )}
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
          <div className="vx-header-settings" ref={settings}>
            <button
              ref={settingsButton}
              aria-expanded={desktop ? settingsOpen : undefined}
              aria-controls={desktop ? "vx-header-settings-panel" : undefined}
              className={desktop ? "vx-settings-button" : "vx-avatar-letter"}
              aria-label={desktop ? "我的" : "我的资料"}
              onClick={() =>
                desktop ? setSettingsOpen(!settingsOpen) : openNav("我的")
              }
            >
              {desktop && <span>我的</span>}
              <span className="vx-avatar-letter">{name.slice(0, 1)}</span>
            </button>
            {desktop && settingsOpen && (
              <div className="vx-settings-panel" id="vx-header-settings-panel">
                <div
                  className="vx-settings-themes"
                  role="group"
                  aria-label="主题"
                >
                  <p>主题配色</p>
                  {viewerThemes.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => chooseTheme(option)}
                      aria-label={option.label}
                      aria-pressed={theme.id === option.id}
                      style={{ "--swatch": option.color } as CSSProperties}
                    >
                      <i aria-hidden="true" />
                      {option.label}
                    </button>
                  ))}
                </div>
                <button
                  className="vx-admin-link"
                  onClick={() => {
                    setSettingsOpen(false);
                    openNav("我的");
                  }}
                >
                  <Icon name="user" size={16} /> 我的资料
                </button>
                <a className="vx-admin-link" href="/manage/">
                  <Icon name="grid" size={16} /> 管理端
                </a>
              </div>
            )}
          </div>
        </div>
      </header>
      {!desktop && searchOpen && (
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
          <button
            onClick={() => {
              cancelSearch();
            }}
          >
            取消
          </button>
        </div>
      )}
    </>
  );
}
