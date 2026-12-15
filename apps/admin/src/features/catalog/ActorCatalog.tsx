import { Icon, Select, Skeleton } from "@video-x/glass-ui";
import { ActorCard } from "@video-x/glass-ui/v2";
import type { Schemas } from "@video-x/sdk-ts";
import "./actor-catalog.css";

const favorites = [
  { value: "", label: "全部收藏状态" },
  { value: "true", label: "已收藏" },
  { value: "false", label: "未收藏" },
] as const;

const genders = [
  { value: "", label: "全部性别" },
  { value: "female", label: "女" },
  { value: "male", label: "男" },
  { value: "other", label: "其他" },
  { value: "unknown", label: "未填写" },
] as const;

export type ActorFilters = {
  favorite: (typeof favorites)[number]["value"];
  gender: (typeof genders)[number]["value"];
};

export function ActorCatalogFilters({
  filters,
  onFilters,
}: {
  filters: ActorFilters;
  onFilters: (next: ActorFilters) => void;
}) {
  return (
    <>
      <Select
        variant="simple"
        label="收藏状态"
        options={favorites}
        value={filters.favorite}
        onValueChange={(value) =>
          onFilters({ ...filters, favorite: value as ActorFilters["favorite"] })
        }
      />
      <Select
        variant="simple"
        label="演员性别"
        options={genders}
        value={filters.gender}
        onValueChange={(value) =>
          onFilters({ ...filters, gender: value as ActorFilters["gender"] })
        }
      />
    </>
  );
}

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
