import type { Ref } from "react";
import { Badge } from "../Badge/Badge";
import { Button } from "../Button/Button";
import { Icon } from "../Icon/Icon";

export function ViewerActions({
  searchRef,
  shortcut,
  onSearch,
  inlineSearch = false,
  searchOpen,
  queueCount,
  queueOpen,
  onQueue,
}: {
  searchRef?: Ref<HTMLButtonElement>;
  shortcut: boolean;
  onSearch: () => void;
  inlineSearch?: boolean;
  searchOpen?: boolean;
  queueCount: number;
  queueOpen: boolean;
  onQueue: () => void;
}) {
  return (
    <>
      <Button
        ref={searchRef}
        variant="ghost"
        className="layout-search-trigger"
        aria-label="搜索片库"
        aria-haspopup={inlineSearch ? undefined : "dialog"}
        aria-expanded={inlineSearch ? searchOpen : undefined}
        aria-keyshortcuts={shortcut ? "Meta+K Control+K" : undefined}
        icon={<Icon name="search" size={16} />}
        onClick={onSearch}
      >
        <span>搜索片库、演员、系列</span>
        {shortcut && <kbd>⌘ K</kbd>}
      </Button>
      <Button
        aria-label="播放列表"
        aria-description={queueCount + " 部影片"}
        aria-haspopup="dialog"
        aria-expanded={queueOpen}
        className="layout-queue-trigger"
        tooltip=""
        onClick={onQueue}
        icon={
          <Badge count={queueCount} size="small" label={queueCount + " 部影片"}>
            <Icon name="queue" size={19} />
          </Badge>
        }
      />
    </>
  );
}
