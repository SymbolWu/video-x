import { Divider, Select } from "@video-x/ui";
import type { Schemas } from "@video-x/sdk-ts";
import "./media-catalog-filters.css";

const resolutions = [
  { value: "", label: "全部分辨率" },
  { value: "2160p", label: "4K / 2160p" },
  { value: "1080p", label: "1080p" },
  { value: "720p", label: "720p" },
  { value: "576p", label: "576p" },
  { value: "480p", label: "480p" },
  { value: "below360p", label: "低于 360p" },
  { value: "unknown", label: "未知" },
] as const;

const subtitleOptions = [
  { value: "", label: "全部字幕" },
  { value: "supported", label: "支持" },
  { value: "unsupported", label: "不支持" },
  { value: "unknown", label: "未标注" },
] as const;

export type FilmFilters = {
  resolution: (typeof resolutions)[number]["value"];
  chineseSubtitles: (typeof subtitleOptions)[number]["value"];
};
type Sort = "createdAt" | "year";
type Direction = "asc" | "desc";

export function MediaCatalogFilters({
  categories,
  categoryId,
  filters,
  onCategory,
  onFilters,
  onReset,
}: {
  categories: Schemas["Category"][];
  categoryId: string;
  filters: FilmFilters;
  onCategory: (value: string) => void;
  onFilters: (value: FilmFilters) => void;
  onReset: () => void;
}) {
  const hasFilters = !!(
    categoryId ||
    filters.resolution ||
    filters.chineseSubtitles
  );
  return (
    <div className="media-filter-fields">
      <Select
        label="分类"
        value={categoryId}
        onValueChange={onCategory}
        options={[
          { value: "", label: "全部分类" },
          ...categories.map((c) => ({ value: c.id, label: c.name })),
        ]}
      />
      <Select
        label="分辨率"
        value={filters.resolution}
        options={[...resolutions]}
        onValueChange={(value) =>
          onFilters({
            ...filters,
            resolution: value as FilmFilters["resolution"],
          })
        }
      />
      <Select
        label="中文字幕"
        value={filters.chineseSubtitles}
        options={[...subtitleOptions]}
        onValueChange={(value) =>
          onFilters({
            ...filters,
            chineseSubtitles: value as FilmFilters["chineseSubtitles"],
          })
        }
      />
      <button
        type="button"
        className="media-filter-reset"
        disabled={!hasFilters}
        onClick={onReset}
      >
        清除筛选
      </button>
    </div>
  );
}

export function MediaCatalogSort({
  sort,
  direction,
  onSort,
  onDirection,
}: {
  sort: Sort;
  direction: Direction;
  onSort: (value: Sort) => void;
  onDirection: (value: Direction) => void;
}) {
  return (
    <div
      className="admin-filter-divided media-sort-fields"
      role="group"
      aria-label="排序"
    >
      <Divider orientation="vertical" decorative />
      <Select
        label="排序字段"
        value={sort}
        options={[
          { value: "createdAt", label: "添加时间" },
          { value: "year", label: "发行年份" },
        ]}
        onValueChange={(value) => onSort(value as Sort)}
      />
      <Select
        label="排序方向"
        value={direction}
        options={[
          { value: "desc", label: "降序" },
          { value: "asc", label: "升序" },
        ]}
        onValueChange={(value) => onDirection(value as Direction)}
      />
    </div>
  );
}
