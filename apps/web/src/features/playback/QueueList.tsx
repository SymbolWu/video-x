import type { Schemas } from "@video-x/sdk-ts";
import { PlaybackQueue } from "@video-x/glass-ui";
import { Art } from "../../shared/Art";

export type QueueActions = {
  items: Schemas["Media"][];
  currentId?: string;
  play: (film: Schemas["Media"]) => void;
  remove: (id: string) => void;
};

export function QueueList({ items, currentId, play, remove }: QueueActions) {
  return (
    <PlaybackQueue
      currentId={currentId}
      items={items.map((film) => ({
        id: film.id,
        title: film.title,
        artwork: <Art id={film.backdropId ?? film.posterId} alt="" />,
        meta:
          film.id === currentId
            ? "正在播放"
            : [film.releaseYear, film.categoryName].filter(Boolean).join(" · "),
        onPlay: film.id === currentId ? undefined : () => play(film),
        onRemove: () => remove(film.id),
      }))}
    />
  );
}
