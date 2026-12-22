import type { ReactNode } from "react";
import { Button } from "../Button/Button";
import { Empty } from "../Empty/Empty";
import { Icon } from "../Icon/Icon";

type QueueItem = {
  id: string;
  title: string;
  artwork: ReactNode;
  meta: string;
  onPlay?: () => void;
  onRemove: () => void;
};

export function PlaybackQueue({
  items,
  currentId,
}: {
  items: QueueItem[];
  currentId?: string;
}) {
  if (!items.length)
    return (
      <div role="status">
        <Empty
          title="播放列表为空"
          description="可以在影片详情加入想看的影片。"
        />
      </div>
    );
  return (
    <ol className="glass-playback-queue">
      {items.map((item) => {
        const current = item.id === currentId;
        return (
          <li key={item.id}>
            <button
              type="button"
              className="glass-queue-play"
              aria-label={"播放 " + item.title}
              aria-current={current || undefined}
              disabled={!item.onPlay}
              onClick={item.onPlay}
            >
              <span className="glass-queue-art">{item.artwork}</span>
              <span>
                <strong>{item.title}</strong>
                {item.meta && <small>{item.meta}</small>}
              </span>
              <Icon name={current ? "activity" : "play"} size={16} />
            </button>
            <Button
              className="glass-queue-remove"
              aria-label={"移除 " + item.title}
              icon={<Icon name="close" size={16} />}
              onClick={({ currentTarget }) => {
                const row = currentTarget.closest("li");
                const next =
                  row?.nextElementSibling ?? row?.previousElementSibling;
                const target =
                  next?.querySelector<HTMLElement>(".glass-queue-remove") ??
                  row
                    ?.closest(".glass-queue-surface")
                    ?.querySelector<HTMLElement>(
                      ".glass-drawer-heading button",
                    );
                target?.focus({ preventScroll: true });
                item.onRemove();
              }}
            />
          </li>
        );
      })}
    </ol>
  );
}
