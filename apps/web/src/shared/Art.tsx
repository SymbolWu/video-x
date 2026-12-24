import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Icon, MediaArtwork } from "@video-x/glass-ui";

export type CoverView = NonNullable<
  Schemas["ViewerPreferences"]["detailCover"]
>;

export const artUrl = (id?: string | null) =>
  id ? "/api/art/" + id : undefined;

export function FilmArtwork({
  film,
  alt = "",
}: {
  film: { backdropId?: string | null; posterId?: string | null };
  alt?: string;
}) {
  return (
    <MediaArtwork
      src={artUrl(film.backdropId)}
      fallbackSrc={artUrl(film.posterId)}
      alt={alt}
    />
  );
}

export function DetailArtwork({
  view,
  backdropId,
  posterId,
  alt = "",
}: {
  view: CoverView;
  backdropId?: string | null;
  posterId?: string | null;
  alt?: string;
}) {
  const [primary, secondary] =
    view === "poster" ? [posterId, backdropId] : [backdropId, posterId];
  return <Art id={primary ?? secondary} fallbackId={secondary} alt={alt} />;
}

export function Art({
  id,
  alt,
  className,
  fallbackId,
  fallback = "film",
}: {
  id?: string | null;
  alt: string;
  className?: string;
  fallbackId?: string | null;
  fallback?: "film" | "user";
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const source = id && !failed.includes(id) ? id : fallbackId;
  return source && !failed.includes(source) ? (
    <img
      className={className}
      src={artUrl(source)}
      alt={alt}
      loading="lazy"
      onError={() => setFailed((previous) => [...previous, source])}
    />
  ) : (
    <span
      className={"vx-art-empty " + (className ?? "")}
      role={alt ? "img" : undefined}
      aria-hidden={alt ? undefined : true}
      aria-label={alt ? alt + " · 暂无图片" : undefined}
    >
      <Icon name={fallback} size={24} />
    </span>
  );
}
