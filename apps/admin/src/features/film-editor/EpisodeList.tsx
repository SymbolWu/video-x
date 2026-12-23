import { useLayoutEffect, useRef } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Button, Empty, SectionHeader, MediaArtwork } from "@video-x/glass-ui";
import { moveItem } from "./moveItem";

export type EpisodeOrigin = { id: string; scroll: number };

export function EpisodeList({
  episodes,
  ids,
  restored,
  onOpen,
  onReorder,
}: {
  episodes: Schemas["Media"][];
  ids: string[];
  restored?: EpisodeOrigin;
  onOpen: (id: string) => void;
  onReorder: (ids: string[]) => void;
}) {
  const focused = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    if (restored) {
      focused.current?.focus({ preventScroll: true });
      window.scrollTo(0, restored.scroll);
    }
  }, [restored]);
  const byId = new Map(episodes.map((episode) => [episode.id, episode]));
  return (
    <div className="editor-episode-list">
      <SectionHeader title="容器内作品" description={String(ids.length)} />
      {ids.length ? (
        <ul className="editor-data-list">
          {ids.map((id, index) => {
            const episode = byId.get(id)!;
            const art = episode.backdropId || episode.posterId;
            return (
              <li key={id}>
                <span className="editor-row-index">
                  {episodes[index]?.episodeLabel ??
                    `第 ${episodes[index]?.episodeNumber ?? index + 1} 集`}
                </span>
                <span className="editor-episode-art" aria-hidden="true">
                  <MediaArtwork
                    src={art ? "/api/art/" + art : undefined}
                    alt=""
                  />
                </span>
                <Button
                  className="editor-row-name"
                  ref={restored?.id === id ? focused : undefined}
                  href={"#media/" + id}
                  onClick={(event: React.MouseEvent<HTMLAnchorElement>) => {
                    if (
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey
                    )
                      return;
                    event.preventDefault();
                    onOpen(id);
                  }}
                >
                  {episode.title}
                </Button>
                <div className="glass-actions">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={"上移 " + episode.title}
                    disabled={!index}
                    onClick={() => onReorder(moveItem(ids, index, index - 1))}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={"下移 " + episode.title}
                    disabled={index === ids.length - 1}
                    onClick={() => onReorder(moveItem(ids, index, index + 1))}
                  >
                    ↓
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="暂无分集" />
      )}
    </div>
  );
}
