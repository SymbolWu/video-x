import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import type { Schemas } from "@video-x/sdk-ts";
import {
  Modal,
  Button,
  Checkbox,
  Avatar,
  Empty,
  Pagination,
  Spinner,
  Radio,
  SearchField,
} from "@video-x/glass-ui";
import { TagCategories } from "../dictionaries/TagControls";
import { useDictionary } from "../dictionaries/useDictionary";
import { CategoryChoices, EditorError } from "./EditorParts";
import {
  pagedChoices,
  relationLabels,
  singleRelation,
  type RelationItem,
  type RelationKind,
} from "./relationChoices";
import { TagChoiceGroups, tagChoices } from "./TagChoiceGroups";
import { PickerSelection } from "./PickerSelection";
import "./relation-picker.css";

function ChoiceRows({
  kind,
  group,
  items,
  selected,
  toggle,
}: {
  kind: RelationKind;
  group: string;
  items: RelationItem[];
  selected: ReadonlyMap<string, RelationItem>;
  toggle: (item: RelationItem) => void;
}) {
  const single = singleRelation(kind);
  const Choice = single ? Radio : Checkbox;
  return (
    <div className="picker-choice-list">
      {items.map((item) => (
        <Choice
          key={item.id}
          name={single ? group : undefined}
          checked={(!single || selected.size === 1) && selected.has(item.id)}
          onCheckedChange={() => toggle(item)}
          label={
            <span className="picker-choice-content">
              {kind !== "studios" && (
                <span aria-hidden="true">
                  <Avatar
                    name={item.name}
                    src={item.art ? "/api/art/" + item.art : undefined}
                  />
                </span>
              )}
              <span className="picker-choice-copy">
                <strong>{item.name}</strong>
                {item.detail && <small>{item.detail}</small>}
              </span>
            </span>
          }
        />
      ))}
    </div>
  );
}

export function RelationPicker({
  kind,
  title,
  requireSelection = false,
  categories,
  categoryId,
  ids,
  sourceNames = [],
  dismiss,
  itemForId,
  confirm,
}: {
  kind: RelationKind;
  title?: string;
  requireSelection?: boolean;
  categories: Schemas["Category"][];
  categoryId: string;
  ids: string[];
  sourceNames?: string[];
  dismiss: () => void;
  itemForId: (id: string) => RelationItem;
  confirm: (ids: string[], added: RelationItem[], names?: string[]) => void;
}) {
  const group = useId();
  const tags = kind === "tags";
  const single = singleRelation(kind);
  // Unresolved source names are local choices only. Never submit their keys as IDs.
  const sources = sourceNames.map((name) => ({
    id: "source:" + name,
    name,
    detail: "来源候选",
  }));
  const linked = new Set(ids);
  const initial = [
    ...(tags || (!ids.length && sources.length === 1) ? sources : []),
    ...ids.map(itemForId),
  ];
  const initialCategory = tags || kind === "series" ? categoryId : "";
  const label = relationLabels[kind];
  const categoryOptions = [
    { value: "", label: "全部分类" },
    ...categories.map((item) => ({ value: item.id, label: item.name })),
  ];
  const [q, setQ] = useState("");
  const [term, search] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [page, setPage] = useState(1);
  const [selection, pick] = useState<Map<string, RelationItem>>();
  const selected = selection ?? new Map(initial.map((item) => [item.id, item]));
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tags || term === q.trim()) return;
    const timer = setTimeout(() => {
      search(q.trim());
      setPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [q, tags, term]);

  const dictionary = useDictionary(tags);
  const paged = useQuery({
    queryKey: ["film-editor-choices", kind, term, category, page],
    queryFn:
      kind === "tags"
        ? skipToken
        : () => pagedChoices(kind, term, category, page),
  });
  const result = tags ? dictionary : paged;
  const tagData = tags
    ? tagChoices(
        dictionary.data ?? [],
        category,
        q,
        categories,
        linked,
        categoryId,
        sources,
      )
    : undefined;
  const filteredTags = tagData?.choices ?? [];
  const pagination =
    !tags && paged.data && paged.data.total > paged.data.pageSize
      ? paged.data
      : undefined;
  const rows = paged.data?.items ?? [];
  const count = tags ? filteredTags.length : (paged.data?.total ?? 0);
  const empty =
    !result.isPending &&
    !result.isError &&
    (tags ? !filteredTags.length : !rows.length);
  // Re-selecting an original credit restores its position. Labels may load after opening.
  const original = new Set(initial.map((item) => item.id));
  const selectedItems = [
    ...initial
      .filter((item) => selected.has(item.id))
      .map((item) => tagData?.existing.get(item.id) ?? item),
    ...[...selected.values()].filter((item) => !original.has(item.id)),
  ];
  const canConfirm =
    (!single || selected.size <= 1) &&
    (requireSelection
      ? selected.size > 0
      : (single && selection && original.size === 0 && sources.length > 1) ||
        selected.size !== original.size ||
        selectedItems.some((item) => !original.has(item.id)));
  function apply() {
    const sourceIds = new Set(sources.map((item) => item.id));
    const library = selectedItems.filter((item) => !sourceIds.has(item.id));
    confirm(
      library.map((item) => item.id),
      library.filter((item) => !linked.has(item.id)),
      sourceNames.length
        ? sources
            .filter((item) => selected.has(item.id))
            .map((item) => item.name)
        : undefined,
    );
  }

  const visibleSources = single
    ? sources.filter((item) =>
        item.name.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
      )
    : [];
  const resultTerm = tags ? q : term;
  useLayoutEffect(() => {
    if (resultsRef.current) resultsRef.current.scrollTop = 0;
  }, [page, category, resultTerm]);

  function chooseCategory(value: string) {
    setCategory(value);
    setPage(1);
  }
  function toggle(item: RelationItem, remove = false) {
    if (single && !remove) return pick(new Map([[item.id, item]]));
    const next = new Map(selected);
    if (next.has(item.id)) next.delete(item.id);
    else next.set(item.id, item);
    pick(next);
  }
  function submitSearch(value: string) {
    search(value);
    setPage(1);
  }

  return (
    <Modal
      open
      title={title ?? "添加" + label}
      onClose={dismiss}
      width={720}
      footer={
        <footer className="picker-footer">
          {pagination ? (
            <Pagination {...pagination} onPageChange={setPage} />
          ) : (
            !result.isPending &&
            !result.isError && (
              <span className="picker-total">
                {tags ? "当前" : visibleSources.length ? "资料库共" : "共"}{" "}
                {count}{" "}
                {kind === "actors" || kind === "directors"
                  ? "位人物"
                  : kind === "studios"
                    ? "家片商"
                    : "个" + label}
              </span>
            )
          )}
          <div className="glass-actions">
            <Button size="sm" onClick={dismiss}>
              取消
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!canConfirm}
              onClick={apply}
            >
              确认选择
            </Button>
          </div>
        </footer>
      }
    >
      <div className="relation-picker catalog-relation-picker" data-kind={kind}>
        <div className="picker-toolbar">
          <SearchField
            clearLabel="清除搜索"
            autoFocus
            label={"搜索" + label}
            placeholder={
              tags
                ? "搜索主题或标签"
                : kind === "directors"
                  ? "在人物库中搜索导演姓名"
                  : "搜索" + label + "名称"
            }
            value={q}
            maxLength={200}
            onValueChange={setQ}
            onSearch={submitSearch}
          />
          {tags ? (
            <TagCategories
              options={categoryOptions}
              value={category}
              change={chooseCategory}
            />
          ) : (
            kind !== "studios" && (
              <div className="picker-category-row">
                <span aria-hidden="true">分类</span>
                <CategoryChoices
                  label={label + "分类"}
                  items={categoryOptions}
                  value={category}
                  onValueChange={chooseCategory}
                />
              </div>
            )
          )}
          <PickerSelection
            items={selectedItems}
            remove={(item) => toggle(item, true)}
            hint={
              single
                ? sources.length > 1
                  ? "请从来源候选或资料库中选择" + single
                  : "每部影片最多选择" + single
                : kind === "directors"
                  ? "从共用人物库选择本片导演"
                  : undefined
            }
          />
        </div>
        <div
          className="picker-results"
          role={single ? "radiogroup" : undefined}
          aria-label={single ? "选择" + label : undefined}
          ref={resultsRef}
          aria-busy={result.isFetching}
        >
          {visibleSources.length > 0 && (
            <div className="picker-sources">
              <ChoiceRows
                kind={kind}
                group={group}
                items={visibleSources}
                selected={selected}
                toggle={toggle}
              />
            </div>
          )}
          {result.isPending ? (
            <Spinner label={"正在读取" + label + "…"} />
          ) : result.isError ? (
            <div className="picker-empty">
              <EditorError error={result.error} />
              <Button size="sm" onClick={() => void result.refetch()}>
                重试
              </Button>
            </div>
          ) : empty ? (
            <Empty
              title={
                visibleSources.length
                  ? "资料库中没有匹配的" + label
                  : "没有匹配的" + label
              }
              action={
                category && (
                  <Button size="sm" onClick={() => chooseCategory("")}>
                    查看全部分类
                  </Button>
                )
              }
            />
          ) : tags ? (
            <TagChoiceGroups
              items={filteredTags}
              selected={selected}
              toggle={toggle}
              showCategories={!category}
            />
          ) : (
            <ChoiceRows
              kind={kind}
              group={group}
              items={rows}
              selected={selected}
              toggle={toggle}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
