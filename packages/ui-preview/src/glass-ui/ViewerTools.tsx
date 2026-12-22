import { useRef, useState } from "react";
import { ViewerActions } from "@video-x/glass-ui";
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
      <ViewerActions
        searchRef={search}
        shortcut={standalone}
        onSearch={() => select("search")}
        queueCount={queue.length}
        queueOpen={open}
        onQueue={() => setOpen(true)}
      />
      <SampleQueue open={open} onClose={() => setOpen(false)} onPlay={onPlay} />
    </>
  );
}
