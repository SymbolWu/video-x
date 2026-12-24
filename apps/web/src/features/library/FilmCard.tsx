import { Fragment } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { MediaCard } from "@video-x/glass-ui";
import { runtime } from "../../shared/mediaText";
import { artUrl } from "../../shared/Art";

type Film = Schemas["Media"];
export function FilmCard({
  m,
  coverView,
  onOpen,
  onFavorite,
  onPlay,
  onCollect,
}: {
  m: Film;
  coverView: "poster" | "backdrop";
  onOpen: () => void;
  onFavorite: () => void;
  onPlay: () => void;
  onCollect: () => void;
}) {
  const meta = [
    m.releaseYear,
    m.categoryName,
    m.watchedAt ? "已看" : null,
  ].filter((part) => part != null && part !== "");
  const duration = m.durationMs;
  return (
    <MediaCard
      openId={"film-" + m.id}
      variant={coverView === "poster" ? "poster" : "landscape"}
      captionPlacement="below"
      title={m.title}
      cover={artUrl(m.backdropId)}
      poster={artUrl(m.posterId)}
      rating={m.rating ?? undefined}
      progress={
        m.resumeMs && duration ? (m.resumeMs / duration) * 100 : undefined
      }
      duration={duration === 0 ? "0 秒" : runtime(duration)}
      meta={
        meta.length > 0 && (
          <span className="vx-meta-line">
            {meta.map((part, index) => (
              <Fragment key={String(part)}>
                {index > 0 && <i className="vx-dot" aria-hidden="true" />}
                {part}
              </Fragment>
            ))}
          </span>
        )
      }
      favorite={m.isFavorite}
      onFavoriteChange={onFavorite}
      onOpen={onOpen}
      onPlay={onPlay}
      onCollect={onCollect}
    />
  );
}
