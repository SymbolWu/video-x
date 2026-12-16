import { Icon, Skeleton } from "@video-x/glass-ui";
import { ActorCard } from "@video-x/glass-ui/v2";
import type { Schemas } from "@video-x/sdk-ts";
import "./actor-catalog.css";

export function ActorGrid({
  actors,
  remember,
}: {
  actors?: Schemas["Person"][];
  remember: (id: string) => void;
}) {
  if (!actors)
    return (
      <div className="actor-catalog-grid">
        <Skeleton rows={12} label="正在加载演员" />
      </div>
    );
  return (
    <div className="actor-catalog-grid" role="group" aria-label="演员资料卡片">
      {actors.map((actor) => (
        <ActorCard
          variant="portrait"
          captionPlacement="below"
          key={actor.id}
          id={"catalog-" + actor.id}
          href={"#actors/" + actor.id}
          name={actor.fullName}
          portrait={
            actor.portraitId ? "/api/art/" + actor.portraitId : undefined
          }
          meta={
            <span className="actor-summary">
              {actor.isFavorite && (
                <i aria-label="已收藏" role="img">
                  <Icon name="heart" size={12} />
                </i>
              )}
              <span>{actor.categoryName}</span>
              <span>{actor.workCount} 部</span>
            </span>
          }
          onOpen={() => remember(actor.id)}
        />
      ))}
    </div>
  );
}
