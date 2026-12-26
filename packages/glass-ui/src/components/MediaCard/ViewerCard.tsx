import { Icon } from "../Icon/Icon";
import { MediaAction } from "../MediaAction/MediaAction";
import { MediaArtwork } from "../MediaArtwork/MediaArtwork";
import { Progress } from "../Progress/Progress";
import type { MediaCardProps } from "./MediaCard";

export function ViewerCard({
  variant = "landscape",
  title,
  cover,
  poster,
  meta,
  rating,
  duration,
  progress,
  favorite = false,
  openId,
  onOpen,
  onFavoriteChange,
  onPlay,
  onCollect,
}: MediaCardProps) {
  const portrait = variant === "poster";
  return (
    <article className="g2-media" data-variant={variant} data-caption="below">
      <div className="g2-film-art">
        <button
          type="button"
          id={openId}
          className="g2-film-cover"
          onClick={onOpen}
          aria-label={"查看" + title}
        >
          <MediaArtwork
            src={portrait ? poster : cover}
            fallbackSrc={portrait ? cover : poster}
            alt={title}
          />
          {rating != null && (
            <span
              className="g2-film-rating glass-media-badge"
              aria-label={"评分 " + rating}
            >
              <Icon name="star" size={11} /> {rating}
            </span>
          )}
          {duration && (
            <span className="g2-film-duration glass-media-badge">
              {duration}
            </span>
          )}
        </button>
        {progress != null && progress > 0 && (
          <Progress
            label={title + "观看进度"}
            value={progress}
            showInfo={false}
          />
        )}
        {onFavoriteChange && (
          <MediaAction
            icon="heart"
            label={(favorite ? "取消喜欢" : "喜欢") + title}
            pressed={favorite}
            onClick={() => onFavoriteChange(!favorite)}
          />
        )}
        {(onPlay || onCollect) && (
          <div
            className="g2-film-actions glass-media-pill"
            data-glass-material="cinema"
          >
            {onPlay && (
              <MediaAction
                icon="play"
                label={"播放" + title}
                onClick={onPlay}
              />
            )}
            {onCollect && (
              <MediaAction
                icon="bookmark"
                label={"把" + title + "加入收藏夹"}
                onClick={onCollect}
              />
            )}
            {onOpen && (
              <MediaAction
                icon="info"
                label={"查看" + title + "详情"}
                onClick={onOpen}
              />
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        className="g2-film-title"
        title={title}
        onClick={onOpen}
      >
        {title}
      </button>
      {meta && <div className="g2-film-meta">{meta}</div>}
    </article>
  );
}
