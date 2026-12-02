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
  return (
    <>
      <div className="vx-list-controls">
        {actorWorks ? (
          <div className="work-list-title">
            <h2 className="work-heading">参演作品</h2>
            {total !== undefined && <small>{total} 部</small>}
          </div>
        ) : scope ? (
          <h2 className="work-heading">
            {scope.kind === "系列" ? "系列作品" : "收藏影片"}
          </h2>
        ) : (
          <div className="vx-category-bar" aria-label="分类">
            {categories.map((c) => (
              <button
                aria-pressed={filters.category === c}
                className={filters.category === c ? "active" : ""}
                onClick={() => setFilters({ ...filters, category: c })}
                key={c}
              >
                {catName(c)}
              </button>
            ))}
          </div>
        )}
        <div className="vx-toolbar">
          {!actorWorks && (
            <span>
              {entity === "影片"
                ? `${total ?? 0} 部影片`
                : entity === "演员"
                  ? `${total ?? 0} 位演员`
                  : `${total ?? 0} 个系列`}
            </span>
          )}
          <div>
            <button
              aria-haspopup="dialog"
              aria-expanded={panel === "sort"}
              onClick={(e) => openFilters("sort", e.currentTarget)}
            >
              <Icon name="sort" size={16} />
              {filters.sort}
              <span>{filters.direction === "desc" ? "↓" : "↑"}</span>
            </button>
            {!scope && entity !== "系列" && (
              <button
                className={active ? "active" : ""}
                aria-haspopup="dialog"
                aria-expanded={panel === "filters"}
                onClick={(e) => openFilters("filters", e.currentTarget)}
              >
                <Icon name="filter" size={17} />
                <span>筛选{active ? ` ${active}` : ""}</span>
              </button>
            )}
            {entity === "影片" && (
              <button
                className="vx-cover-toggle"
                aria-label={
                  coverView === "poster" ? "切换为横图" : "切换为海报"
                }
                onClick={() =>
                  setCoverView(coverView === "poster" ? "backdrop" : "poster")
                }
              >
                <Icon name="grid" size={15} />
                {coverView === "poster" ? "横图" : "海报"}
              </button>
            )}
            {entity === "系列" && (
              <div
                className="vx-series-views"
                role="group"
                aria-label="系列封面布局"
              >
                <button
                  aria-pressed={coverView === "poster"}
                  onClick={() => setCoverView("poster")}
                >
                  海报
                </button>
                <button
                  aria-pressed={coverView === "backdrop"}
                  onClick={() => setCoverView("backdrop")}
                >
                  横图
                </button>
              </div>
            )}
            {actorWorks && (
              <button className="actor-directory" onClick={browseActors}>
                全部演员 <Icon name="chevron" size={13} />
              </button>
            )}
          </div>
        </div>
      </div>
      {(filters.shape !== "全部" ||
        filters.year !== "全部" ||
        filters.seen !== "全部" ||
        filters.favorite !== "全部" ||
        filters.rating !== "全部") && (
        <div className="vx-active-filters">
          {filters.shape !== "全部" && <span>{filters.shape}</span>}
          {filters.year !== "全部" && <span>{filters.year}</span>}
          {filters.seen !== "全部" && <span>{filters.seen}</span>}
          {filters.favorite !== "全部" && <span>{filters.favorite}</span>}
          {filters.rating !== "全部" && (
            <span>
              {filters.rating === "未评分"
                ? "未评分"
                : `${filters.rating} 星及以上`}
            </span>
          )}
          <button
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
          </button>
        </div>
      )}
    </>
  );
}
