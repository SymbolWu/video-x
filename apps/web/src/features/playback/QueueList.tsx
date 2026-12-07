import type { Schemas } from "@video-x/sdk-ts";
import { EmptyState, IconButton } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";

export type QueueActions = {
  items: Schemas["Media"][];
  currentId?: string;
  play: (film: Schemas["Media"]) => void;
  remove: (id: string) => void;
};

export function QueueList({ items, currentId, play, remove }: QueueActions) {
  if (!items.length)
    return (
      <EmptyState
        title="播放列表为空"
        description="可以在影片详情加入想看的影片。"
      />
    );
  return (
    <ol className="viewing-queue">
      {items.map((film) => {
        const current = film.id === currentId;
        return (
          <li key={film.id}>
            <button
              type="button"
              onClick={() => play(film)}
              disabled={current}
              aria-current={current ? "true" : undefined}
            >
              <span className="queue-cover">
                <Art id={film.backdropId ?? film.posterId} alt="" />
              </span>
              <span>
                <strong>{film.title}</strong>
                {current && <small>正在播放</small>}
              </span>
              <Icon name="play" size={15} />
            </button>
            <IconButton
              label={`移除 ${film.title}`}
              className="vx-icon"
              icon={<Icon name="close" size={16} />}
              onClick={() => remove(film.id)}
            />
          </li>
        );
      })}
    </ol>
  );
}
