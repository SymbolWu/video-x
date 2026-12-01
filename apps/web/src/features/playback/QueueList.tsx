import type { Schemas } from "@video-x/sdk-ts";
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
      <p className="queue-empty">
        播放列表为空。可以在影片详情加入想看的影片。
      </p>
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
            <button
              type="button"
              className="vx-icon"
              aria-label={`移除 ${film.title}`}
              onClick={() => remove(film.id)}
            >
              <Icon name="close" size={16} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
