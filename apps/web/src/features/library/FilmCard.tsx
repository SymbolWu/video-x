import { Fragment } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Badge, Button, IconButton } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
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
            <Badge className="vx-poster-rating">
              <Icon name="star" size={11} /> {m.rating}
            </Badge>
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
            <Badge className="vx-runtime">
              {m.durationMs < 60000
                ? Math.floor(m.durationMs / 1000) + " 秒"
                : Math.round(m.durationMs / 60000) + " 分钟"}
            </Badge>
          )}
        </button>
        <IconButton
          className={`vx-love ${m.isFavorite ? "chosen" : ""}`}
          label={`${m.isFavorite ? "取消喜欢" : "喜欢"}${m.title}`}
          aria-pressed={m.isFavorite}
          icon={<Icon name="heart" size={17} />}
          onClick={onFavorite}
        />
        <div className="vx-card-actions">
          <IconButton
            label={`播放${m.title}`}
            icon={<Icon name="play" size={12} />}
            onClick={onPlay}
          />
          <IconButton
            label={`把${m.title}加入收藏夹`}
            icon={<Icon name="bookmark" size={12} />}
            onClick={onCollect}
          />
          <IconButton
            label={`查看${m.title}详情`}
            icon={<Icon name="info" size={13} />}
            onClick={onOpen}
          />
        </div>
      </div>
      <Button variant="ghost" className="vx-title" onClick={onOpen}>
        {m.title}
      </Button>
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
