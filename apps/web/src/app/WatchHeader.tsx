import { adminHref } from "./admin-link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../shared/Icon";
import {
  libraryEntityLabels,
  type LibraryEntity,
  type LibraryScope,
} from "../features/library/libraryModel";
import { isViewerNav, viewerNavLabels, type ViewerNav } from "./routes";
import {
  AppearanceControls,
  type AppearanceControlsProps,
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
  appearanceSettings,
  openQueue,
  openNav,
  changeSearch,
  toggleSearch,
  cancelSearch,
}: {
  desktop: boolean;
  scope: LibraryScope | null;
  nav: ViewerNav;
  entity: LibraryEntity;
  query: string;
  name: string;
  searchOpen: boolean;
  queueCount: number;
  appearanceSettings: AppearanceControlsProps;
  openQueue: () => void;
  openNav: (nav: ViewerNav) => void;
  changeSearch: (value: string) => void;
  toggleSearch: () => void;
  cancelSearch: () => void;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settings = useRef<HTMLDivElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState({ top: 0, right: 12 });
  const tabs = ["discover", "library", "collections"] as const;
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
        className="vh-panel vx-glass-menu"
        role="region"
        aria-label="我的设置"
        style={{ top: panelPos.top, right: panelPos.right }}
      >
        <div className="vh-panel-head">
          <Avatar name={name} size={32} />
          <strong>我的设置</strong>
        </div>
        <AppearanceControls {...appearanceSettings} />
        <button
          className="vh-panel-row"
          onClick={() => {
            setSettingsOpen(false);
            openNav("me");
          }}
        >
          <Icon name="user" size={15} /> 我的资料
          <Icon name="chevron" size={12} />
        </button>
        <a className="vh-panel-row" href={adminHref()}>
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
              onClick={() => openNav("discover")}
            >
              <span className="vh-mark" aria-hidden="true" />
              <span className="vh-word">
                video<b>×</b>
              </span>
            </button>
            <nav className="vh-nav" aria-label="观看导航">
              <Tabs
                value={scope?.kind === "collection" ? "collections" : nav}
                onValueChange={(value) => {
                  if (isViewerNav(value)) openNav(value);
                }}
                variant="underline"
                className="vh-tabs"
              >
                <TabsList label="观看导航">
                  {tabs.map((item) => (
                    <TabsTrigger key={item} value={item}>
                      {viewerNavLabels[item]}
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
                  <Avatar name={name} size={24} />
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
            <span>
              {
                viewerNavLabels[
                  scope.kind === "collection" ? "collections" : "library"
                ]
              }
            </span>
          ) : (
            <h1>{viewerNavLabels[nav]}</h1>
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
            icon={<Avatar name={name} size={24} />}
            onClick={() => openNav("me")}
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
                : `搜索${entity === "film" ? "影片或演员" : libraryEntityLabels[entity]}`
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
