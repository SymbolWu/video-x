import type { RefObject } from "react";
import {
  AccountPanel,
  type AppearanceControlsProps,
  Avatar,
  Button,
  Icon,
  Popover,
  SearchField,
  ShellBrand,
  TopBar,
  ViewerActions,
  ViewerNavigation,
} from "@video-x/glass-ui";
import {
  libraryEntityLabels,
  type LibraryEntity,
  type LibraryScope,
} from "../features/library/libraryModel";
import { adminHref } from "./admin-link";
import { viewerNavLabels, type ViewerNav } from "./routes";

const destinations = [
  { key: "discover", label: viewerNavLabels.discover, icon: "discover" },
  { key: "library", label: viewerNavLabels.library, icon: "library" },
  { key: "collections", label: viewerNavLabels.collections, icon: "heart" },
] as const;
const mobileDestinations = [
  ...destinations,
  { key: "me", label: viewerNavLabels.me, icon: "user" },
] as const;

type NavigationProps = {
  nav: ViewerNav;
  openNav: (nav: ViewerNav) => void;
};

export function WatchDock({ nav, openNav }: NavigationProps) {
  return (
    <div className="g2-bar-nav g2-app-dock" data-glass-material="frost">
      <ViewerNavigation
        label="主导航"
        items={mobileDestinations}
        activeKey={nav}
        onSelect={openNav}
      />
    </div>
  );
}

export function WatchHeader({
  desktop,
  scope,
  nav,
  entity,
  query,
  name,
  searchTrigger,
  searchOpen,
  queueOpen,
  queueCount,
  appearanceSettings,
  openQueue,
  openNav,
  changeSearch,
  toggleSearch,
  cancelSearch,
}: NavigationProps & {
  desktop: boolean;
  scope: LibraryScope | null;
  entity: LibraryEntity;
  query: string;
  name: string;
  searchTrigger: RefObject<HTMLButtonElement | null>;
  searchOpen: boolean;
  queueOpen: boolean;
  queueCount: number;
  appearanceSettings: AppearanceControlsProps;
  openQueue: () => void;
  changeSearch: (value: string) => void;
  toggleSearch: () => void;
  cancelSearch: () => void;
}) {
  function closeSearch() {
    cancelSearch();
    searchTrigger.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <TopBar
        leading={
          <button
            type="button"
            className="vx-plain-button watch-home"
            aria-label="video-x 首页"
            onClick={() => openNav("discover")}
          >
            <ShellBrand />
          </button>
        }
        navigation={
          desktop && (
            <ViewerNavigation
              items={destinations}
              activeKey={nav}
              onSelect={openNav}
            />
          )
        }
        actions={
          <>
            <ViewerActions
              searchRef={searchTrigger}
              shortcut={desktop}
              inlineSearch={!desktop}
              searchOpen={searchOpen}
              onSearch={toggleSearch}
              queueCount={queueCount}
              queueOpen={queueOpen}
              onQueue={openQueue}
            />
            <Popover
              label="我的设置"
              align="end"
              trigger={
                <Button
                  aria-label={desktop ? "我的" : "我的设置"}
                  aria-current={desktop && nav === "me" ? "page" : undefined}
                  tooltip=""
                  icon={<Avatar name={name} size={28} />}
                />
              }
            >
              {(close) => (
                <AccountPanel
                  name={name}
                  title="我的设置"
                  {...appearanceSettings}
                >
                  <Button
                    variant="ghost"
                    icon={<Icon name="user" size={15} />}
                    onClick={() => {
                      close();
                      openNav("me");
                    }}
                  >
                    我的资料
                    <Icon name="chevronRight" size={12} />
                  </Button>
                  <Button
                    variant="ghost"
                    href={adminHref()}
                    icon={<Icon name="settings" size={15} />}
                  >
                    管理端
                    <Icon name="chevronRight" size={12} />
                  </Button>
                </AccountPanel>
              )}
            </Popover>
          </>
        }
      />
      {!desktop && searchOpen && (
        <div
          className="vx-mobile-search"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing)
              closeSearch();
          }}
        >
          <SearchField
            autoFocus
            value={query}
            onValueChange={changeSearch}
            label="搜索片库"
            placeholder={
              scope
                ? "搜索当前作品"
                : `搜索${entity === "film" ? "影片或演员" : libraryEntityLabels[entity]}`
            }
          />
          <Button variant="ghost" onClick={closeSearch}>
            取消
          </Button>
        </div>
      )}
    </>
  );
}
