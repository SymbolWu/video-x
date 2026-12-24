import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Icon } from "@video-x/glass-ui";

export function CatalogCover({
  film,
  compact = false,
}: {
  film: Pick<Schemas["ManagementMedia"], "posterId" | "backdropId">;
  compact?: boolean;
}) {
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const candidates = [film.backdropId, film.posterId];
  const image = candidates.find((id) => id && !failedIds.includes(id));

  if (!image) {
    return (
      <span className="film-cover-empty">
        <Icon size={16} name="film" />
        {compact ? null : "暂无封面"}
      </span>
    );
  }
  return (
    <img
      key={image}
      loading="lazy"
      alt=""
      src={"/api/art/" + image}
      onError={() => setFailedIds((ids) => [...ids, image])}
    />
  );
}
