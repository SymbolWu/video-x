import {
  AnchoredPopover,
  Button,
  ChoiceChipGroup,
  Select,
  Sheet,
} from "@video-x/ui";
import { Icon } from "../../shared/Icon";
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

export function BrowseFilters({
  panel,
  favoritesOnly,
  entity,
  draft,
  setDraft,
  anchor,
  releaseYears,
  total,
  apply,
  onClose,
}: {
  panel: string;
  favoritesOnly: boolean;
  entity: LibraryEntity;
  draft: Filters;
  setDraft: (f: Filters) => void;
  anchor?: DOMRect;
  releaseYears: string[];
  total?: number;
  apply: () => void;
  onClose: () => void;
}) {
  const sorting = panel === "sort";
  const picks = <K extends "favorite" | "gender" | "seen" | "rating">(
    key: K,
    label: string,
    values: readonly Filters[K][],
    format: (value: Filters[K]) => string,
  ) => (
    <ChoiceChipGroup
      label={label}
      value={draft[key]}
      onValueChange={(value) => {
        const option = values.find((option) => option === value);
        if (option) setDraft({ ...draft, [key]: option });
      }}
      items={values.map((value) => ({
        value,
        label: format(value),
      }))}
    />
  );
  const reset = () => {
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
  };
  const footer = (
    <>
      <Button size="sm" variant="ghost" onClick={reset}>
        重置
      </Button>
      <Button size="sm" variant="primary" onClick={apply}>
        {sorting
          ? "确认"
          : entity === "film"
            ? `查看 ${total ?? "…"} 部影片`
            : "应用条件"}
      </Button>
    </>
  );
  const content = (portalContainer?: HTMLElement) => (
    <div className="vx-filter-content">
      {sorting ? (
        <div className="vx-sort-list">
          {(entity === "film"
            ? (["createdAt", "year", "rating"] as const)
            : (["count", "name"] as const)
          ).map((option) => (
            <button
              key={option}
              type="button"
              className="vx-sort-row"
              aria-pressed={draft.sort === option}
              onClick={() => setDraft({ ...draft, sort: option })}
            >
              <span>{sortLabels[option]}</span>
              {draft.sort === option && <Icon name="check" size={16} />}
            </button>
          ))}
          <div className="vx-sort-divider" />
          {(
            [
              ["desc", "降序 ↓"],
              ["asc", "升序 ↑"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="vx-sort-row"
              aria-pressed={draft.direction === value}
              onClick={() => setDraft({ ...draft, direction: value })}
            >
              <span>{label}</span>
              {draft.direction === value && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      ) : entity === "actor" ? (
        <>
          <h3>收藏状态</h3>
          {picks(
            "favorite",
            "收藏状态",
            ["favorite", "notFavorite", "all"],
            (value) => favoriteLabels.actor[value],
          )}
          <h3>演员性别</h3>
          {picks(
            "gender",
            "演员性别",
            ["female", "male", "all"],
            (value) => genderLabels[value],
          )}
        </>
      ) : (
        <>
          <h3>观看状态</h3>
          {picks(
            "seen",
            "观看状态",
            ["all", "unwatched", "watched"],
            (value) => seenLabels[value],
          )}
          {!favoritesOnly && (
            <>
              <h3>喜欢状态</h3>
              {picks(
                "favorite",
                "喜欢状态",
                ["all", "favorite", "notFavorite"],
                (value) => favoriteLabels.film[value],
              )}
            </>
          )}
          <h3>发行年份</h3>
          <Select
            label="发行年份"
            size="sm"
            value={draft.year}
            portalContainer={portalContainer}
            options={[
              { value: "all", label: "全部年份" },
              ...releaseYears.map((year) => ({ value: year, label: year })),
            ]}
            onValueChange={(year) => setDraft({ ...draft, year })}
          />
          <h3>我的评分</h3>
          {picks(
            "rating",
            "我的评分",
            ["all", "unrated", "1", "2", "3", "4", "5"],
            ratingLabel,
          )}
        </>
      )}
    </div>
  );
  const title = sorting ? "排序方式" : `筛选${libraryEntityLabels[entity]}`;
  if (anchor) {
    return (
      <AnchoredPopover
        open
        anchor={anchor}
        title={title}
        width={sorting ? 196 : 330}
        className={sorting ? "vx-sort-popover" : "vx-filter-popover"}
        footer={footer}
        onClose={onClose}
      >
        {content}
      </AnchoredPopover>
    );
  }
  return (
    <Sheet
      open
      title={title}
      side="bottom"
      className="viewer-filter-sheet"
      onClose={onClose}
      footer={footer}
    >
      {content()}
    </Sheet>
  );
}
