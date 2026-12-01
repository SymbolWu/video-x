import { Fragment } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
type Film = Schemas["Media"];
export function FilmCard({
  m,
  coverView,
  onOpen,
  onFavorite,
}: {
  m: Film;
  coverView: "poster" | "backdrop";
  onOpen: () => void;
  onFavorite: () => void;
}) {
  return (
    <article className="vx-film" key={m.id}>
      <div className="vx-film-art">
        <button
          className="vx-cover"
          onClick={onOpen}
          aria-label={`查看${m.title}`}
        >
          <Art
            id={
              coverView === "poster"
                ? (m.posterId ?? m.backdropId)
                : (m.backdropId ?? m.posterId)
            }
            alt={m.title}
          />
          {m.rating != null && (
            <span className="vx-poster-rating">
              <Icon name="star" size={11} /> {m.rating}
            </span>
          )}
          {m.resumeMs && m.durationMs ? (
            <span
              className="vx-poster-progress"
              aria-hidden="true"
              style={{
                width: `${Math.min(100, (m.resumeMs / m.durationMs) * 100)}%`,
              }}
            />
          ) : null}
          {m.durationMs != null && (
            <span className="vx-runtime">
              {m.durationMs < 60000
                ? Math.floor(m.durationMs / 1000) + " 秒"
                : Math.round(m.durationMs / 60000) + " 分钟"}
            </span>
          )}
        </button>
        <button
          className={`vx-love ${m.isFavorite ? "chosen" : ""}`}
          onClick={onFavorite}
          aria-label={`${m.isFavorite ? "取消喜欢" : "喜欢"}${m.title}`}
          aria-pressed={m.isFavorite}
        >
          <Icon name="heart" size={17} />
        </button>
      </div>
      <button className="vx-title" onClick={onOpen}>
        {m.title}
      </button>
      <div className="vx-film-meta">
        <span className="vx-meta-line">
          {[m.releaseYear, m.categoryName, m.watchedAt ? "已看" : null]
            .filter((part) => part != null && part !== "")
            .map((part, index) => (
              <Fragment key={String(part)}>
                {index > 0 && <i className="vx-dot" aria-hidden="true" />}
                {part}
              </Fragment>
            ))}
        </span>
      </div>
    </article>
  );
}
