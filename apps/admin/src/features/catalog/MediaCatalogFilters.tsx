import { Divider, Icon, Segmented, Select } from "@video-x/glass-ui";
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
type Sort = "createdAt" | "year" | "count";
type Direction = "asc" | "desc";

export function MediaCatalogFilters({
  filters,
  onFilters,
}: {
  filters: FilmFilters;
  onFilters: (value: FilmFilters) => void;
}) {
  return (
    <>
      <Select
        variant="simple"
        label="分辨率"
        value={filters.resolution}
        options={resolutions}
        onValueChange={(value) =>
          onFilters({
            ...filters,
            resolution: value as FilmFilters["resolution"],
          })
        }
      />
      <Select
        variant="simple"
        label="中文字幕"
        value={filters.chineseSubtitles}
        options={subtitleOptions}
        onValueChange={(value) =>
          onFilters({
            ...filters,
            chineseSubtitles: value as FilmFilters["chineseSubtitles"],
          })
        }
      />
    </>
  );
}

const views = [
  { value: "backdrop", label: "横图", icon: "landscape" },
  { value: "table", label: "列表", icon: "list" },
] as const;

export type FilmView = (typeof views)[number]["value"];

export function MediaCatalogDisplay({
  sort,
  direction,
  onSort,
  onDirection,
  kind,
  filmView,
}: {
  sort: Sort;
  direction: Direction;
  onSort: (value: Sort) => void;
  onDirection: (value: Direction) => void;
  kind: "people" | "media";
  filmView?: { value: FilmView; onChange: (value: FilmView) => void };
}) {
  return (
    <div className="media-catalog-display">
      <Divider vertical decorative />
      <div className="media-sort-fields" role="group" aria-label="排序">
        <Select
          variant="simple"
          label="排序字段"
          value={sort}
          options={[
            { value: "createdAt", label: "添加时间" },
            kind === "media"
              ? { value: "year", label: "发行年份" }
              : { value: "count", label: "作品数量" },
          ]}
          onValueChange={(value) => onSort(value as Sort)}
        />
        <Select
          variant="simple"
          label="排序方向"
          value={direction}
          options={[
            { value: "desc", label: "降序" },
            { value: "asc", label: "升序" },
          ]}
          onValueChange={(value) => onDirection(value as Direction)}
        />
      </div>
      {filmView && (
        <>
          <Divider vertical decorative />
          <Segmented
            label="影片展示方式"
            value={filmView.value}
            onValueChange={filmView.onChange}
            options={views.map(({ value, label, icon }) => ({
              value,
              label: (
                <span className="media-view-label">
                  <Icon name={icon} size={15} />
                  {label}
                </span>
              ),
            }))}
          />
        </>
      )}
    </div>
  );
}
