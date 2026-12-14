import { Button, Drawer, Empty, Icon } from "@video-x/glass-ui";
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
  return (
    <Drawer title="播放列表" open={open} onClose={onClose}>
      {queue.length ? (
        <div className="studio-list studio-queue">
          {queue.map((item) => (
            <div key={item.id}>
              <button
                type="button"
                aria-label={"播放" + item.title}
                aria-current={current.id === item.id ? "true" : undefined}
                onClick={() => {
                  onClose();
                  (onPlay ?? play)(item.id);
                }}
              >
                <img src={item.cover} alt="" />
                <span>
                  {item.title}
                  <small>
                    {item.genre} · {item.quality}
                  </small>
                </span>
                <Icon name={current.id === item.id ? "activity" : "play"} />
              </button>
              <Button
                aria-label={"移除" + item.title}
                icon={<Icon name="close" size={15} />}
                onClick={() => toggleQueued(item.id)}
              />
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="播放列表为空"
          description="可以从影片详情加入想看的影片。"
        />
      )}
    </Drawer>
  );
}
