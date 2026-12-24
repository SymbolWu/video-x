import {
  Button,
  Icon,
  SectionHeader,
  Segmented,
  Tag,
  useViewerDesktop,
} from "@video-x/glass-ui";
import { BrowseFilters, type BrowseOptions } from "./BrowseFilters";
import { defaults, type appliedFilters } from "./filterModel";
import type { LibraryScope } from "./libraryModel";

export function LibraryToolbar({
  scope,
  categories,
  catName,
  total,
  coverView,
  setCoverView,
  active,
  browseActors,
  draw,
  ...options
}: BrowseOptions & {
  scope: LibraryScope | null;
  categories: string[];
  catName: (key: string) => string;
  total?: number;
  coverView: "poster" | "backdrop";
  setCoverView: (view: "poster" | "backdrop") => void;
  active: ReturnType<typeof appliedFilters>;
  browseActors: () => void;
  draw?: () => void;
}) {
  const { entity, filters, setFilters } = options;
  const desktop = useViewerDesktop();
  const actorWorks = scope?.kind === "actor";
  const unit = {
    film: "部影片",
    actor: "位演员",
    special: "个特辑",
    series: "个系列",
  }[entity];
  const nextCover = coverView === "poster" ? "横图" : "海报";
  return (
    <>
      <div className="vx-list-controls">
        {scope ? (
          <SectionHeader
            title={
              actorWorks
                ? "参演作品"
                : scope.kind === "series"
                  ? "系列作品"
                  : "收藏影片"
            }
            description={
              actorWorks && total !== undefined ? `${total} 部` : undefined
            }
          />
        ) : (
          <div className="vx-category-bar">
            <Segmented
              variant="pills"
              borderless
              wrap={desktop}
              label="分类"
              value={filters.category}
              onValueChange={(category) => setFilters({ ...filters, category })}
              options={categories.map((category) => ({
                value: category,
                label: catName(category),
              }))}
            />
          </div>
        )}
        <div className="vx-toolbar">
          {!actorWorks && (
            <span className="vx-result-count">
              {total ?? "—"} {unit}
            </span>
          )}
          <div key={desktop ? "popover" : "drawer"}>
            <BrowseFilters {...options} desktop={desktop} mode="sort" />
            {!scope && (entity === "film" || entity === "actor") && (
              <BrowseFilters
                {...options}
                desktop={desktop}
                mode="filter"
                count={active.length}
              />
            )}
            {draw && (
              <Button
                variant="ghost"
                size="sm"
                className="vx-draw-trigger"
                aria-label="随便看看"
                icon={<Icon name="refresh" size={16} />}
                data-discover-link="entry"
                onClick={draw}
              >
                <span>随便看看</span>
              </Button>
            )}
            {(entity === "film" || entity === "series") && (
              <Button
                variant="ghost"
                size="sm"
                className="vx-cover-trigger"
                icon={
                  <Icon
                    name={coverView === "poster" ? "film" : "grid"}
                    size={16}
                  />
                }
                aria-label={`切换为${nextCover}`}
                onClick={() =>
                  setCoverView(coverView === "poster" ? "backdrop" : "poster")
                }
              >
                <span>{nextCover}</span>
              </Button>
            )}
            {actorWorks && (
              <Button
                variant="ghost"
                size="sm"
                className="actor-directory"
                onClick={browseActors}
              >
                全部演员
                <Icon name="chevronRight" size={13} />
              </Button>
            )}
          </div>
        </div>
      </div>
      {active.length > 0 && (
        <div className="vx-active-filters">
          {active.map(({ key, label }) => (
            <Tag
              key={key}
              tone="accent"
              removeLabel={`移除${label}`}
              onRemove={() => setFilters({ ...filters, [key]: "all" })}
            >
              {label}
            </Tag>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              setFilters({
                ...defaults,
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
