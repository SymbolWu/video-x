import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
  Tag,
  SearchField,
} from "@video-x/glass-ui";
import { TagCategories } from "../dictionaries/TagControls";
import { useDictionary } from "../dictionaries/useDictionary";
import { CategoryChoices, EditorError } from "./EditorParts";
import {
  pagedChoices,
  relationLabels,
  type RelationItem,
  type RelationKind,
} from "./relationChoices";
import { TagChoiceGroups, tagChoices } from "./TagChoiceGroups";
import "./relation-picker.css";

function ChoiceRows({
  kind,
  items,
  ids,
  selected,
  toggle,
}: {
  kind: RelationKind;
  items: RelationItem[];
  ids: ReadonlySet<string>;
  selected: ReadonlyMap<string, RelationItem>;
  toggle: (item: RelationItem) => void;
}) {
  return (
    <div
      className={
        kind === "series" ? "picker-series-grid" : "picker-choice-list"
      }
    >
      {items.map((item) => {
        const linked = ids.has(item.id);
        return (
          <Checkbox
            key={item.id}
            disabled={linked}
            checked={linked || selected.has(item.id)}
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
                  {linked && <small>已关联</small>}
                </span>
              </span>
            }
          />
        );
      })}
    </div>
  );
}

export function RelationPicker({
  kind,
  categories,
  categoryId,
  ids,
  dismiss,
  nameForId,
  confirm,
}: {
  kind: RelationKind;
  categories: Schemas["Category"][];
  categoryId: string;
  ids: string[];
  dismiss: () => void;
  nameForId: (id: string) => string;
  confirm: (ids: string[], added: RelationItem[]) => void;
}) {
  const tags = kind === "tags";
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
  const [changes, pick] = useState<Map<string, RelationItem>>(new Map());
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
  const linked = new Set(ids);
  const tagData = tags
    ? tagChoices(dictionary.data ?? [], category, q, categories, linked)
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
  // Only tags allow removing existing links. Toggle twice to undo the change.
  const selected = new Map<string, RelationItem>();
  if (tagData) {
    for (const id of linked) {
      if (!changes.has(id))
        selected.set(
          id,
          tagData.existing.get(id) ?? { id, name: nameForId(id) },
        );
    }
  }
  const added = [...changes.values()].filter((item) => !linked.has(item.id));
  for (const item of added) selected.set(item.id, item);
  const selectedItems = [...selected.values()];
  const seenNames = new Set<string>();
  const duplicateNames = new Set<string>();
  for (const item of selectedItems) {
    if (seenNames.has(item.name)) duplicateNames.add(item.name);
    else seenNames.add(item.name);
  }

  const resultTerm = tags ? q : term;
  useLayoutEffect(() => {
    if (resultsRef.current) resultsRef.current.scrollTop = 0;
  }, [page, category, resultTerm]);

  function chooseCategory(value: string) {
    setCategory(value);
    setPage(1);
  }
  function toggle(item: RelationItem) {
    pick((current) => {
      const next = new Map(current);
      if (next.has(item.id)) next.delete(item.id);
      else next.set(item.id, item);
      return next;
    });
  }
  function submitSearch(value: string) {
    search(value);
    setPage(1);
  }

  return (
    <Modal
      open
      title={"添加" + label}
      onClose={dismiss}
      width={720}
      footer={
        <footer className="picker-footer">
          {pagination && <Pagination {...pagination} onPageChange={setPage} />}
          {!!selected.size && (
            <ul
              className="editor-options picker-selected-list"
              aria-label="本次已选"
            >
              {selectedItems.map((item) => {
                const context = duplicateNames.has(item.name)
                  ? item.context || item.detail
                  : "";
                return (
                  <li
                    key={item.id}
                    title={item.context || item.detail || undefined}
                  >
                    <Tag
                      removeLabel={["取消选择 " + item.name, context]
                        .filter(Boolean)
                        .join("，")}
                      onRemove={() => toggle(item)}
                    >
                      <span>{item.name}</span>
                      {context && <small>{context}</small>}
                    </Tag>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="glass-actions">
            <div className="picker-summary" role="status">
              <strong>已选 {selected.size} 项</strong>
              {!pagination && !result.isPending && !result.isError && (
                <span>
                  {tags ? "当前" : "共"} {count} 个{label}
                </span>
              )}
            </div>
            <Button size="sm" onClick={dismiss}>
              取消
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={!changes.size}
              onClick={() =>
                confirm(
                  tags ? [...selected.keys()] : [...linked, ...selected.keys()],
                  added,
                )
              }
            >
              {tags ? "确认选择" : "添加所选"}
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
            placeholder={tags ? "搜索主题或标签" : "搜索" + label + "名称"}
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
        </div>
        <div
          className="picker-results"
          ref={resultsRef}
          aria-busy={result.isFetching}
        >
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
              title={"没有匹配的" + label}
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
              items={rows}
              ids={linked}
              selected={selected}
              toggle={toggle}
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
