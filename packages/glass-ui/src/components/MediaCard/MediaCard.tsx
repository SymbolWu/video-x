import type { ReactNode } from "react";
import { Icon } from "../Icon/Icon";
import { MediaAction } from "../MediaAction/MediaAction";
import { MediaArtwork } from "../MediaArtwork/MediaArtwork";
import { ViewerCard } from "./ViewerCard";

export type MediaCardProps = {
  variant?: "landscape" | "poster" | "admin";
  captionPlacement?: "overlay" | "below";
  duration?: string;
  progress?: number;
  onPlay?: () => void;
  onCollect?: () => void;
  title: string;
  cover?: string;
  poster?: string;
  meta?: ReactNode;
  quality?: string;
  rating?: number;
  status?: ReactNode;
  openId?: string;
  onOpen?: () => void;
  favorite?: boolean;
  onFavoriteChange?: (next: boolean) => void;
};

export function MediaCard(props: MediaCardProps) {
  if (props.variant !== "admin" && props.captionPlacement === "below")
    return <ViewerCard {...props} />;
  const {
    variant = "landscape",
    title,
    cover,
    poster,
    quality,
    rating,
    meta,
    status,
    onOpen,
    favorite = false,
    onFavoriteChange,
  } = props;
  const admin = variant === "admin";
  const portrait = variant === "poster";
  return (
    <article
      className="g2-media"
      data-variant={variant}
      data-glass-panel={admin || undefined}
    >
      <div className="g2-cover">
        <MediaArtwork
          src={portrait ? poster : cover}
          fallbackSrc={portrait ? cover : poster}
          fit={admin ? "contain" : "cover"}
          alt=""
        />
        {quality && (
          <span className="g2-quality" data-glass-material="cinema">
            {quality}
          </span>
        )}
      </div>
      <div
        className="g2-media-caption"
        data-glass-material={admin ? undefined : "cinema"}
      >
        <div>
          <strong title={title}>{title}</strong>
          {meta && <span>{meta}</span>}
        </div>
        {admin
          ? status
          : rating !== undefined && (
              <span className="g2-rating" aria-label={"评分 " + rating}>
                <Icon name="star" size={15} />
                {rating.toFixed(1)}
              </span>
            )}
      </div>
      {onOpen && (
        <button
          type="button"
          id={props.openId}
          className="g2-open"
          aria-label={(admin ? "编辑" : "查看") + title}
          onClick={onOpen}
        />
      )}
      {!admin && onFavoriteChange && (
        <MediaAction
          icon="heart"
          label={"收藏" + title}
          pressed={favorite}
          onClick={() => onFavoriteChange(!favorite)}
        />
      )}
    </article>
  );
}
