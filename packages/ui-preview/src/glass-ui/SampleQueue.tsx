import { Drawer, PlaybackQueue, useViewerDesktop } from "@video-x/glass-ui";
import { useSamples } from "./useSamples";

export function SampleQueue({
  open,
  onClose,
  onPlay,
}: {
  open: boolean;
  onClose: () => void;
  onPlay?: (id: string) => void;
}) {
  const { current, queue, toggleQueued, play } = useSamples();
  const desktop = useViewerDesktop();
  return (
    <Drawer
      title="播放列表"
      variant="queue"
      placement={desktop ? "right" : "bottom"}
      open={open}
      onClose={onClose}
    >
      <PlaybackQueue
        currentId={current.id}
        items={queue.map((item) => ({
          id: item.id,
          title: item.title,
          artwork: <img src={item.cover} alt="" />,
          meta: item.year + " · " + item.genre,
          onPlay: () => {
            onClose();
            (onPlay ?? play)(item.id);
          },
          onRemove: () => toggleQueued(item.id),
        }))}
      />
    </Drawer>
  );
}
