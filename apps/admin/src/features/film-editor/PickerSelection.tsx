import { Tag } from "@video-x/glass-ui";
import type { RelationItem } from "./relationChoices";

export function PickerSelection({
  items,
  remove,
  hint,
}: {
  items: RelationItem[];
  remove: (item: RelationItem) => void;
  hint?: string;
}) {
  const counts = new Map<string, number>();
  for (const { name } of items) counts.set(name, (counts.get(name) ?? 0) + 1);
  return (
    <div className="picker-selection">
      <strong role="status">已选 {items.length} 项</strong>
      {items.length ? (
        <ul className="picker-selected-list" aria-label="本次已选">
          {items.map((item) => {
            const context =
              counts.get(item.name)! > 1 ? item.context || item.detail : "";
            return (
              <li
                key={item.id}
                title={[item.name, item.context || item.detail]
                  .filter(Boolean)
                  .join(" · ")}
              >
                <Tag
                  tone="accent"
                  removeLabel={["取消选择 " + item.name, context]
                    .filter(Boolean)
                    .join("，")}
                  onRemove={() => remove(item)}
                >
                  <span>{item.name}</span>
                  {context && <small>{context}</small>}
                </Tag>
              </li>
            );
          })}
        </ul>
      ) : (
        hint && <span>{hint}</span>
      )}
    </div>
  );
}
