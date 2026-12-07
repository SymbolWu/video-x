import { Button, ChoiceChipGroup, Chip, SectionHeader } from "@video-x/ui";
import { Icon } from "../../shared/Icon";
import { defaultFilters, type Filters } from "./filterModel";
import type { LibraryScope } from "./WorkProfile";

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
}: {
  scope: LibraryScope | null;
  entity: string;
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
}) {
  const actorWorks = scope?.kind === "演员";
  const countLabel =
    entity === "影片"
      ? `${total ?? 0} 部影片`
      : entity === "演员"
        ? `${total ?? 0} 位演员`
        : `${total ?? 0} 个系列`;
  const hasFilters =
    filters.shape !== "全部" ||
    filters.year !== "全部" ||
    filters.seen !== "全部" ||
    filters.favorite !== "全部" ||
    filters.rating !== "全部";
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
            title={scope.kind === "系列" ? "系列作品" : "收藏影片"}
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
              {filters.sort}
              <span className="vx-sort-direction">
                {filters.direction === "desc" ? "↓" : "↑"}
              </span>
            </Button>
            {!scope && entity !== "系列" && (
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
            {entity === "系列" ? (
              <ChoiceChipGroup
                className="vx-series-view"
                label="封面视图"
                value={coverView}
                onValueChange={(view) =>
                  setCoverView(view as "poster" | "backdrop")
                }
                items={[
                  { value: "poster", label: "海报" },
                  { value: "backdrop", label: "横图" },
                ]}
              />
            ) : entity !== "演员" ? (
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
          {filters.shape !== "全部" && (
            <Chip tone="accent">{filters.shape}</Chip>
          )}
          {filters.year !== "全部" && <Chip tone="accent">{filters.year}</Chip>}
          {filters.seen !== "全部" && <Chip tone="accent">{filters.seen}</Chip>}
          {filters.favorite !== "全部" && (
            <Chip tone="accent">{filters.favorite}</Chip>
          )}
          {filters.rating !== "全部" && (
            <Chip tone="accent">
              {filters.rating === "未评分"
                ? "未评分"
                : `${filters.rating} 星及以上`}
            </Chip>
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
