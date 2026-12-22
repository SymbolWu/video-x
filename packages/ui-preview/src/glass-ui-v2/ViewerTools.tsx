import { useRef, useState } from "react";
import { Badge, Button, Icon } from "@video-x/glass-ui";
import { SampleQueue } from "./SampleQueue";
import { useSamples } from "./useSamples";
import { useSearchShortcut } from "./useSearchShortcut";

export function ViewerTools({
  standalone,
  onPlay,
}: {
  standalone: boolean;
  onPlay: (id: string) => void;
}) {
  const { queue, select } = useSamples();
  const [open, setOpen] = useState(false);
  const search = useRef<HTMLButtonElement>(null);
  // The embedded gallery reserves this shortcut for its component directory.
  useSearchShortcut(search, standalone);
  return (
    <>
      <Button
        ref={search}
        variant="ghost"
        className="layout-search-trigger"
        aria-label="搜索片库"
        aria-haspopup="dialog"
        aria-keyshortcuts={standalone ? "Meta+K Control+K" : undefined}
        icon={<Icon name="search" size={16} />}
        onClick={() => select("search")}
      >
        <span>搜索片库、演员、系列</span>
        {standalone && <kbd>⌘ K</kbd>}
      </Button>
      <Button
        aria-label="播放列表"
        aria-description={queue.length + " 部影片"}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="layout-queue-trigger"
        tooltip=""
        onClick={() => setOpen(true)}
        icon={
          <Badge
            count={queue.length}
            size="small"
            label={queue.length + " 部影片"}
          >
            <Icon name="queue" size={19} />
          </Badge>
        }
      />
      <SampleQueue open={open} onClose={() => setOpen(false)} onPlay={onPlay} />
    </>
  );
}
