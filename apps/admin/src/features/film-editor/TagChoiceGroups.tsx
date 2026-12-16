import type { Schemas } from "@video-x/sdk-ts";
import {
  TagButton,
  normalizeSearch,
  compareTopics,
} from "../dictionaries/TagControls";
import { SectionHeader } from "@video-x/glass-ui";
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
type TagChoice = RelationItem & { category: string; group: string };
type DictionaryEntry = Schemas["DictionaryEntry"];

export function tagChoices(
  entries: DictionaryEntry[],
  category: string,
  term: string,
  categories: Schemas["Category"][],
  linked: ReadonlySet<string>,
  primaryCategory: string,
  sources: RelationItem[],
) {
  const names = new Map(categories.map((item) => [item.id, item.name]));
  const search = normalizeSearch(term);
  const choices: TagChoice[] = [];
  const existing = new Map<string, TagChoice>();
  // Mirror publication's exact, category-scoped name lookup without converting names to IDs.
  const matches = new Map<string, DictionaryEntry | null>();
  for (const item of entries) {
    if (item.kind === "tag" && item.categoryId === primaryCategory)
      matches.set(item.name, matches.has(item.name) ? null : item);
  }
  const aliases = new Map<string, string>();
  for (const source of sources) {
    const match = matches.get(source.name.trim());
    if (
      match?.isVisible &&
      match.topicEnabled !== false &&
      !linked.has(match.id) &&
      !aliases.has(match.id)
    ) {
      aliases.set(match.id, source.id);
    } else if (
      (!category || category === primaryCategory) &&
      normalizeSearch(source.name).includes(search)
    ) {
      choices.push({
        ...source,
        category: names.get(primaryCategory) ?? "",
        group: "来源标签",
      });
    }
  }
  for (const item of entries) {
    if (item.kind !== "tag") continue;
    const categoryName = (item.categoryId && names.get(item.categoryId)) || "";
    const group = item.detail?.trim() || "其他";
    const label = item.topicId ? group : (groups.get(group) ?? group);
    const choice = {
      id: aliases.get(item.id) ?? item.id,
      name: item.name,
      category: categoryName,
      group: label,
      detail: label,
      context: [categoryName, label].filter(Boolean).join(" · "),
    };
    // The selected list is independent of the current search, category and availability.
    if (linked.has(item.id)) existing.set(item.id, choice);
    if (
      item.isVisible &&
      item.topicEnabled !== false &&
      (!category || item.categoryId === category) &&
      (normalizeSearch(item.name).includes(search) ||
        normalizeSearch(label).includes(search))
    )
      choices.push(choice);
  }
  return { choices, existing };
}

export function TagChoiceGroups({
  items,
  selected,
  toggle,
  showCategories,
}: {
  items: TagChoice[];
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
  const orderedGroups = [...byGroup].sort(([a], [b]) => compareTopics(a, b));
  return (
    <div className="picker-tag-groups">
      {orderedGroups.map(([group, members]) => (
        <section aria-label={group} className="picker-tag-group" key={group}>
          <SectionHeader title={group} description={String(members.length)} />
          <div className="editor-options">
            {members.map((item) => (
              <TagButton
                key={item.id}
                selected={selected.has(item.id)}
                onClick={() => toggle(item)}
              >
                <span>{item.name}</span>
                {showCategories && item.category && (
                  <small> {item.category}</small>
                )}
              </TagButton>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
