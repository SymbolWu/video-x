import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { viewerThemes, type ViewerTheme } from "./ViewerTheme";
import { Icon } from "../shared/Icon";
import {
  Avatar,
  Button,
  IconButton,
  SearchField,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@video-x/ui";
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
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState({ top: 0, right: 12 });
  const tabs = ["发现", "片库", "收藏"];
  useEffect(() => {
    if (!settingsOpen) return;
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !settings.current?.contains(event.target) &&
        !panelRef.current?.contains(event.target)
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

  useEffect(() => {
    if (!settingsOpen) return;
    const place = () => {
      const rect = settingsButton.current?.getBoundingClientRect();
      if (!rect) return;
      setPanelPos({
        top: rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [settingsOpen]);

  const mobileSearch = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!searchOpen) return;
    mobileSearch.current
      ?.querySelector<HTMLInputElement>(".vx-search-input")
      ?.focus();
  }, [searchOpen]);

  if (desktop) {
    const panel = settingsOpen ? (
      <div
        ref={panelRef}
        id="vx-header-settings-panel"
        className="vh-panel"
        role="region"
        aria-label="我的设置"
        style={{ top: panelPos.top, right: panelPos.right }}
      >
        <div className="vh-panel-head">
          <Avatar name={name} size={32} />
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
    ) : null;
    return (
      <>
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
            <nav className="vh-nav" aria-label="观看导航">
              <Tabs
                value={scope?.kind === "收藏夹" ? "收藏" : nav}
                onValueChange={openNav}
                variant="underline"
                className="vh-tabs"
              >
                <TabsList label="观看导航">
                  {tabs.map((item) => (
                    <TabsTrigger key={item} value={item}>
                      {item}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </nav>
            <div className="vh-actions">
              <Button
                className="vh-search"
                variant="ghost"
                aria-label="搜索片库"
                onClick={toggleSearch}
                icon={<Icon name="search" size={15} />}
                iconRight={<kbd>⌘K</kbd>}
              >
                搜索片库、演员、系列
              </Button>
              <IconButton
                className="vh-icon watch-queue"
                onClick={openQueue}
                label="播放列表"
                icon={
                  <>
                    <Icon name="queue" size={18} />
                    {queueCount > 0 && (
                      <small aria-hidden="true">{queueCount}</small>
                    )}
                  </>
                }
              />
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
                  <Avatar name={name} size={28} />
                </button>
              </div>
            </div>
          </div>
        </header>
        {panel && createPortal(panel, document.body)}
      </>
    );
  }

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
          <IconButton
            className="vx-icon"
            label="搜索片库"
            icon={<Icon name="search" size={19} />}
            onClick={toggleSearch}
          />
          <IconButton
            className="vx-icon watch-queue"
            label="播放列表"
            onClick={openQueue}
            icon={
              <>
                <Icon name="queue" size={20} />
                {queueCount > 0 && (
                  <small aria-hidden="true">{queueCount}</small>
                )}
              </>
            }
          />
          <IconButton
            className="vx-avatar-button"
            label="我的资料"
            icon={<Avatar name={name} size={28} />}
            onClick={() => openNav("我的")}
          />
        </div>
      </header>
      {searchOpen && (
        <div className="vx-mobile-search" ref={mobileSearch}>
          <SearchField
            value={query}
            onValueChange={changeSearch}
            label="搜索片库"
            placeholder={
              scope
                ? "搜索当前作品"
                : `搜索${entity === "影片" ? "影片或演员" : entity}`
            }
          />
          <Button variant="ghost" size="sm" onClick={cancelSearch}>
            取消
          </Button>
        </div>
      )}
    </>
  );
}
