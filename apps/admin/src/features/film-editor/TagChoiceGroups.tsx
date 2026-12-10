import type { Schemas } from "@video-x/sdk-ts";
import { ChoiceChip, Icon } from "@video-x/ui";
import type { RelationItem } from "./relationChoices";

const groups = new Map([
  ["years", "年份"],
  ["theme", "主题"],
  ["role", "角色"],
  ["behavior", "行为"],
  ["physique", "体型"],
  ["clothing", "服装"],
  ["tricks", "玩法"],
  ["category", "类别"],
  ["place", "地点"],
  ["other", "其他"],
]);
const groupOrder = [...groups.keys()].filter((group) => group !== "other");
// Older tag records can contain the original group name instead of a code.
const legacyGroupCodes = new Map([
  ["年份", "years"],
  ["主题", "theme"],
  ["角色", "role"],
  ["行为", "behavior"],
  ["体型", "physique"],
  ["服装", "clothing"],
  ["玩法", "tricks"],
  ["类别", "category"],
  ["地点", "place"],
  ["其他", "other"],
]);

function groupCode(detail?: string | null) {
  const value = detail?.trim() || "other";
  return legacyGroupCodes.get(value) ?? value;
}

type TagChoice = RelationItem & { category: string; group: string };
type DictionaryEntry = Schemas["DictionaryEntry"];

export function tagChoices(
  entries: DictionaryEntry[],
  category: string,
  term: string,
  categories: Schemas["Category"][],
): TagChoice[] {
  const names = new Map(categories.map((item) => [item.id, item.name]));
  const search = term.trim().normalize("NFKC").toLocaleLowerCase();
  return entries
    .filter(
      (item) =>
        item.kind === "tag" &&
        item.isVisible &&
        (!category || item.categoryId === category) &&
        item.name.normalize("NFKC").toLocaleLowerCase().includes(search),
    )
    .map((item) => {
      const categoryName =
        (item.categoryId && names.get(item.categoryId)) || "";
      const group = groupCode(item.detail);
      const label = groups.get(group) ?? group;
      return {
        id: item.id,
        name: item.name,
        category: categoryName,
        group,
        detail: label,
        context: [categoryName, label].filter(Boolean).join(" · "),
      };
    });
}

function groupRank(group: string) {
  if (group === "other") return groupOrder.length + 1;
  const index = groupOrder.indexOf(group);
  return index < 0 ? groupOrder.length : index;
}

export function TagChoiceGroups({
  items,
  ids,
  selected,
  toggle,
  showCategories,
}: {
  items: TagChoice[];
  ids: ReadonlySet<string>;
  selected: ReadonlyMap<string, RelationItem>;
  toggle: (item: RelationItem) => void;
  showCategories: boolean;
}) {
  const byGroup = new Map<string, TagChoice[]>();
  for (const item of items) {
    const group = item.group;
    const members = byGroup.get(group);
    if (members) members.push(item);
    else byGroup.set(group, [item]);
  }
  const orderedGroups = [...byGroup].sort(
    ([a], [b]) => groupRank(a) - groupRank(b) || a.localeCompare(b, "zh-CN"),
  );
  return (
    <div className="picker-tag-groups">
      {orderedGroups.map(([group, members]) => (
        <section
          aria-label={groups.get(group) ?? group}
          className="picker-tag-group"
          key={group}
        >
          <h3>
            {groups.get(group) ?? group} <small>{members.length}</small>
          </h3>
          <div className="picker-tag-cloud">
            {members.map((item) => {
              const linked = ids.has(item.id);
              const checked = linked || selected.has(item.id);
              return (
                <ChoiceChip
                  className="picker-tag"
                  key={item.id}
                  shape="rounded"
                  disabled={linked}
                  selected={checked}
                  onSelect={() => toggle(item)}
                  icon={<Icon name={checked ? "check" : "plus"} size={13} />}
                  label={
                    <>
                      {item.name}
                      {showCategories && item.category && (
                        <small> {item.category}</small>
                      )}
                      {linked && <small> 已关联</small>}
                    </>
                  }
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
