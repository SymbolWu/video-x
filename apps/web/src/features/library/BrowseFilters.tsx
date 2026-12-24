import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@video-x/sdk-ts";
import {
  Button,
  Divider,
  Drawer,
  Icon,
  Popover,
  Segmented,
  Select,
} from "@video-x/glass-ui";
import {
  defaultFilters,
  favoriteLabels,
  genderLabels,
  ratingLabel,
  seenLabels,
  sortLabels,
  type Filters,
} from "./filterModel";
import { libraryEntityLabels, type LibraryEntity } from "./libraryModel";
import type { useLibraryData } from "./useLibraryData";

export type BrowseOptions = {
  entity: LibraryEntity;
  filters: Filters;
  setFilters: (filters: Filters) => void;
  favoritesOnly: boolean;
  releaseYears: string[];
  mediaParams: ReturnType<typeof useLibraryData>["mediaParams"];
};
type MenuProps = BrowseOptions & { mode: "sort" | "filter"; count?: number };

export function BrowseFilters({
  desktop,
  ...props
}: MenuProps & { desktop: boolean }) {
  const { mode, entity, filters, count } = props;
  const [open, setOpen] = useState(false);
  const sorting = mode === "sort";
  const title = sorting ? "排序方式" : `筛选${libraryEntityLabels[entity]}`;
  const trigger = (
    <Button
      variant="ghost"
      size="sm"
      className={sorting ? "vx-sort-trigger" : count ? "is-active" : undefined}
      icon={<Icon name={mode} size={16} />}
      {...(!desktop && {
        "aria-haspopup": "dialog" as const,
        "aria-expanded": open,
        onClick: () => setOpen(true),
      })}
    >
      {sorting
        ? sortLabels[filters.sort] +
          (filters.direction === "desc" ? " ↓" : " ↑")
        : count
          ? `筛选 ${count}`
          : "筛选"}
    </Button>
  );
  const content = (close: () => void) => (
    <FilterOptions {...props} close={close} />
  );
  if (desktop)
    return (
      <Popover trigger={trigger} label={title} align="end" shiftY>
        {content}
      </Popover>
    );
  const close = () => setOpen(false);
  return (
    <>
      {trigger}
      <Drawer open={open} title={title} placement="bottom" onClose={close}>
        {content(close)}
      </Drawer>
    </>
  );
}

function FilterOptions({
  mode,
  filters,
  favoritesOnly,
  entity,
  releaseYears,
  mediaParams,
  setFilters,
  close,
}: MenuProps & { close: () => void }) {
  const [draft, setDraft] = useState(filters);
  const sorting = mode === "sort";
  const query = mediaParams(draft);
  const preview = useQuery({
    queryKey: ["draft-count", query],
    enabled: entity === "film" && !sorting,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/media", {
          signal,
          params: { query: { ...query, pageSize: 1 } },
        }),
      ),
  });
  const picks = <K extends "favorite" | "gender" | "seen" | "rating">(
    key: K,
    label: string,
    values: readonly Filters[K][],
    format: (value: Filters[K]) => string,
  ) => (
    <div>
      <h3>{label}</h3>
      <Segmented
        label={label}
        block
        variant={key === "rating" ? "pills" : "segmented"}
        wrap={key === "rating"}
        value={draft[key]}
        onValueChange={(value) => setDraft({ ...draft, [key]: value })}
        options={values.map((value) => ({ value, label: format(value) }))}
      />
    </div>
  );
  function option<K extends "sort" | "direction">(
    key: K,
    value: Filters[K],
    label: string,
  ) {
    const selected = draft[key] === value;
    return (
      <Button
        key={value}
        variant="option"
        aria-pressed={selected}
        onClick={() => setDraft({ ...draft, [key]: value })}
      >
        {label}
        {selected && <Icon name="check" size={16} />}
      </Button>
    );
  }
  function reset() {
    const base = defaultFilters(entity);
    setDraft(
      sorting
        ? { ...draft, sort: base.sort, direction: base.direction }
        : {
            ...base,
            category: draft.category,
            sort: draft.sort,
            direction: draft.direction,
          },
    );
  }
  return (
    <div className="vx-browse-menu" data-mode={mode}>
      <div className="vx-filter-content">
        {sorting ? (
          <>
            {(entity === "film"
              ? (["createdAt", "year", "rating"] as const)
              : (["count", "name"] as const)
            ).map((key) => option("sort", key, sortLabels[key]))}
            <Divider />
            {option("direction", "desc", "降序 ↓")}
            {option("direction", "asc", "升序 ↑")}
          </>
        ) : entity === "actor" ? (
          <>
            {picks(
              "favorite",
              "收藏状态",
              ["favorite", "notFavorite", "all"],
              (value) => favoriteLabels.actor[value],
            )}
            {picks(
              "gender",
              "演员性别",
              ["female", "male", "all"],
              (value) => genderLabels[value],
            )}
          </>
        ) : (
          <>
            {picks(
              "seen",
              "观看状态",
              ["all", "unwatched", "watched"],
              (value) => seenLabels[value],
            )}
            {!favoritesOnly &&
              picks(
                "favorite",
                "喜欢状态",
                ["all", "favorite", "notFavorite"],
                (value) => favoriteLabels.film[value],
              )}
            <div>
              <h3>发行年份</h3>
              <Select
                label="发行年份"
                value={draft.year}
                options={[
                  { value: "all", label: "全部年份" },
                  ...releaseYears.map((year) => ({ value: year, label: year })),
                ]}
                onValueChange={(year) => setDraft({ ...draft, year })}
              />
            </div>
            {picks(
              "rating",
              "我的评分",
              ["all", "unrated", "1", "2", "3", "4", "5"],
              ratingLabel,
            )}
          </>
        )}
      </div>
      <footer>
        <Button variant="ghost" onClick={reset}>
          重置
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            close();
            setFilters(draft);
          }}
        >
          {sorting
            ? "确认"
            : entity === "film" && !preview.isError
              ? `查看 ${preview.data?.total ?? "…"} 部影片`
              : "应用条件"}
        </Button>
      </footer>
    </div>
  );
}
