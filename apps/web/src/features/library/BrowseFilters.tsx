import { Icon } from "../../shared/Icon";
import { Overlay } from "../../shared/Overlay";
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
  const picks = (key: keyof Filters, values: string[]) => (
    <div className="vx-picks">
      {values.map((value) => (
        <button
          key={value}
          aria-pressed={draft[key] === value}
          className={draft[key] === value ? "selected" : ""}
          onClick={() => setDraft({ ...draft, [key]: value })}
        >
          {key === "rating" && /^[1-5]$/.test(value)
            ? `${value} 星及以上`
            : value}
          {draft[key] === value && <Icon name="check" size={13} />}
        </button>
      ))}
    </div>
  );
  return (
    <Overlay
      title={sorting ? "排序方式" : `筛选${entity}`}
      onClose={onClose}
      anchor={anchor}
      kind={sorting ? "library-sort" : "library-filter"}
      anchorWidth={sorting ? 196 : 330}
    >
      <div className="vx-filter-content">
        {sorting ? (
          <>
            <h3>排序依据</h3>
            {picks(
              "sort",
              entity === "影片"
                ? ["添加时间", "发行年份", "我的评分"]
                : ["作品数量", "添加时间"],
            )}
            <div className="vx-direction" role="group" aria-label="排列方向">
              {(["desc", "asc"] as const).map((direction) => (
                <button
                  key={direction}
                  aria-pressed={draft.direction === direction}
                  className={draft.direction === direction ? "selected" : ""}
                  onClick={() => setDraft({ ...draft, direction })}
                >
                  {direction === "desc" ? "降序 ↓" : "升序 ↑"}
                  {draft.direction === direction && (
                    <Icon name="check" size={14} />
                  )}
                </button>
              ))}
            </div>
          </>
        ) : entity === "演员" ? (
          <>
            <h3>收藏状态</h3>
            {picks("favorite", ["已收藏", "未收藏", "全部"])}
            <h3>演员性别</h3>
            {picks("gender", ["女演员", "男演员", "全部"])}
          </>
        ) : (
          <>
            <h3>观看状态</h3>
            {picks("seen", ["全部", "未看", "已看"])}
            {!favoritesOnly && (
              <>
                <h3>喜欢状态</h3>
                {picks("favorite", ["全部", "已喜欢", "未喜欢"])}
              </>
            )}
            <h3>发行年份</h3>
            <select
              aria-label="发行年份"
              value={draft.year}
              onChange={(event) =>
                setDraft({ ...draft, year: event.target.value })
              }
            >
              <option value="全部">全部年份</option>
              {releaseYears.map((year) => (
                <option key={year}>{year}</option>
              ))}
            </select>
            <h3>我的评分</h3>
            {picks("rating", ["全部", "未评分", "1", "2", "3", "4", "5"])}
          </>
        )}
      </div>
      <footer className="vx-panel-footer">
        <button
          className="vx-reset"
          onClick={() => {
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
          }}
        >
          重置
        </button>
        <button className="vx-primary" onClick={apply}>
          {sorting
            ? "确认"
            : entity === "影片"
              ? `查看 ${total ?? "…"} 部影片`
              : "应用条件"}
          <Icon name="chevron" size={16} />
        </button>
      </footer>
    </Overlay>
  );
}
