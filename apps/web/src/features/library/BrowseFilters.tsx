import {
  AnchoredPopover,
  Button,
  ChoiceChipGroup,
  Select,
  Sheet,
} from "@video-x/ui";
import { Icon } from "../../shared/Icon";
import { defaultFilters, type Filters } from "./filterModel";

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
  entity: string;
  draft: Filters;
  setDraft: (f: Filters) => void;
  anchor?: DOMRect;
  releaseYears: string[];
  total?: number;
  apply: () => void;
  onClose: () => void;
}) {
  const sorting = panel === "sort";
  const picks = (key: keyof Filters, label: string, values: string[]) => (
    <ChoiceChipGroup
      label={label}
      value={String(draft[key])}
      onValueChange={(value) => setDraft({ ...draft, [key]: value })}
      items={values.map((value) => ({
        value,
        label:
          key === "rating" && /^[1-5]$/.test(value)
            ? `${value} 星及以上`
            : value,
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
          : entity === "影片"
            ? `查看 ${total ?? "…"} 部影片`
            : "应用条件"}
      </Button>
    </>
  );
  const content = (portalContainer?: HTMLElement) => (
    <div className="vx-filter-content">
      {sorting ? (
        <div className="vx-sort-list">
          {(entity === "影片"
            ? ["添加时间", "发行年份", "我的评分"]
            : ["作品数量", "名称"]
          ).map((option) => (
            <button
              key={option}
              type="button"
              className="vx-sort-row"
              aria-pressed={draft.sort === option}
              onClick={() => setDraft({ ...draft, sort: option })}
            >
              <span>{option}</span>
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
              onClick={() =>
                setDraft({ ...draft, direction: value as "asc" | "desc" })
              }
            >
              <span>{label}</span>
              {draft.direction === value && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      ) : entity === "演员" ? (
        <>
          <h3>收藏状态</h3>
          {picks("favorite", "收藏状态", ["已收藏", "未收藏", "全部"])}
          <h3>演员性别</h3>
          {picks("gender", "演员性别", ["女演员", "男演员", "全部"])}
        </>
      ) : (
        <>
          <h3>观看状态</h3>
          {picks("seen", "观看状态", ["全部", "未看", "已看"])}
          {!favoritesOnly && (
            <>
              <h3>喜欢状态</h3>
              {picks("favorite", "喜欢状态", ["全部", "已喜欢", "未喜欢"])}
            </>
          )}
          <h3>发行年份</h3>
          <Select
            label="发行年份"
            size="sm"
            value={draft.year}
            portalContainer={portalContainer}
            options={[
              { value: "全部", label: "全部年份" },
              ...releaseYears.map((year) => ({ value: year, label: year })),
            ]}
            onValueChange={(year) => setDraft({ ...draft, year })}
          />
          <h3>我的评分</h3>
          {picks("rating", "我的评分", [
            "全部",
            "未评分",
            "1",
            "2",
            "3",
            "4",
            "5",
          ])}
        </>
      )}
    </div>
  );
  const title = sorting ? "排序方式" : `筛选${entity}`;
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
