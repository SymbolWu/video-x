import { Button, ChoiceChipGroup, Chip, SectionHeader } from "@video-x/ui";
import { Icon } from "../../shared/Icon";
import {
  defaultFilters,
  favoriteLabels,
  ratingLabel,
  seenLabels,
  sortLabels,
  type Filters,
} from "./filterModel";
import type { LibraryEntity, LibraryScope } from "./libraryModel";

export function LibraryToolbar({
  scope,
  entity,
  filters,
  setFilters,
  categories,
  catName,
  total,
  coverView,
  setCoverView,
  openFilters,
  active,
  panel,
  browseActors,
  draw,
}: {
  scope: LibraryScope | null;
  entity: LibraryEntity;
  filters: Filters;
  setFilters: (value: Filters) => void;
  categories: string[];
  catName: (key: string) => string;
  total?: number;
  coverView: "poster" | "backdrop";
  setCoverView: (view: "poster" | "backdrop") => void;
  openFilters: (mode: string, anchor: HTMLElement) => void;
  active: number;
  panel: string | null;
  browseActors: () => void;
  draw?: () => void;
}) {
  const actorWorks = scope?.kind === "actor";
  const countLabel =
    entity === "film"
      ? `${total ?? 0} 部影片`
      : entity === "actor"
        ? `${total ?? 0} 位演员`
        : `${total ?? 0} 个${entity === "special" ? "特辑" : "系列"}`;
  const hasFilters =
    filters.shape !== "all" ||
    filters.year !== "all" ||
    filters.seen !== "all" ||
    filters.favorite !== "all" ||
    filters.rating !== "all";
  return (
    <>
      <div className="vx-list-controls">
        {actorWorks ? (
          <SectionHeader
            className="vx-work-header"
            title="参演作品"
            count={total !== undefined ? `${total} 部` : undefined}
          />
        ) : scope ? (
          <SectionHeader
            className="vx-work-header"
            title={scope.kind === "series" ? "系列作品" : "收藏影片"}
          />
        ) : (
          <ChoiceChipGroup
            className="vx-category-bar"
            label="分类"
            value={filters.category}
            onValueChange={(category) => setFilters({ ...filters, category })}
            items={categories.map((category) => ({
              value: category,
              label: catName(category),
            }))}
          />
        )}
        <div className="vx-toolbar">
          {!actorWorks && <span className="vx-result-count">{countLabel}</span>}
          <div>
            <Button
              variant="ghost"
              size="sm"
              className="vx-sort-trigger"
              aria-haspopup="dialog"
              aria-expanded={panel === "sort"}
              icon={<Icon name="sort" size={16} />}
              onClick={(event) => openFilters("sort", event.currentTarget)}
            >
              {sortLabels[filters.sort]}
              <span className="vx-sort-direction">
                {filters.direction === "desc" ? "↓" : "↑"}
              </span>
            </Button>
            {!scope && entity !== "special" && entity !== "series" && (
              <Button
                variant="ghost"
                size="sm"
                className={active ? "is-active" : undefined}
                aria-haspopup="dialog"
                aria-expanded={panel === "filters"}
                icon={<Icon name="filter" size={17} />}
                onClick={(event) => openFilters("filters", event.currentTarget)}
              >
                筛选{active ? ` ${active}` : ""}
              </Button>
            )}
            {draw && (
              <Button
                variant="ghost"
                size="sm"
                className="vx-draw-trigger"
                aria-label="随便看看"
                title="随便看看"
                icon={<Icon name="refresh" size={15} />}
                data-discover-link="entry"
                onClick={draw}
              >
                <span>随便看看</span>
              </Button>
            )}
            {entity !== "actor" && entity !== "special" ? (
              <Button
                variant="ghost"
                size="sm"
                className="vx-cover-trigger"
                icon={
                  <Icon
                    name={coverView === "poster" ? "film" : "grid"}
                    size={14}
                  />
                }
                aria-label={`切换为${coverView === "poster" ? "横图" : "海报"}`}
                onClick={() =>
                  setCoverView(coverView === "poster" ? "backdrop" : "poster")
                }
              >
                {coverView === "poster" ? "横图" : "海报"}
              </Button>
            ) : null}
            {actorWorks && (
              <Button
                variant="ghost"
                size="sm"
                className="actor-directory"
                iconRight={<Icon name="chevron" size={13} />}
                onClick={browseActors}
              >
                全部演员
              </Button>
            )}
          </div>
        </div>
      </div>
      {hasFilters && (
        <div className="vx-active-filters">
          {filters.shape === "episodes" && <Chip tone="accent">仅分集</Chip>}
          {filters.year !== "all" && <Chip tone="accent">{filters.year}</Chip>}
          {filters.seen !== "all" && (
            <Chip tone="accent">{seenLabels[filters.seen]}</Chip>
          )}
          {filters.favorite !== "all" && (
            <Chip tone="accent">
              {
                favoriteLabels[entity === "actor" ? "actor" : "film"][
                  filters.favorite
                ]
              }
            </Chip>
          )}
          {filters.rating !== "all" && (
            <Chip tone="accent">{ratingLabel(filters.rating)}</Chip>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setFilters({
                ...defaultFilters(entity),
                category: filters.category,
                sort: filters.sort,
                direction: filters.direction,
              })
            }
          >
            清除
          </Button>
        </div>
      )}
    </>
  );
}
