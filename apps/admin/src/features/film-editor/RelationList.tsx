import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Tag, Empty, Icon, SectionHeader } from "@video-x/glass-ui";
import { CreditGrid } from "./CreditGrid";
import { EditorError } from "./EditorParts";
import { moveItem } from "./moveItem";
import { RelationPicker } from "./RelationPicker";
import {
  relationLabels,
  singleRelation,
  type RelationItem,
  type RelationKind,
} from "./relationChoices";

export { relationLabels, type RelationItem };

export function RelationList({
  kind,
  draft,
  categoryId,
  ids,
  items,
  categories,
  change,
  remember,
  candidates,
}: {
  kind: RelationKind;
  draft: boolean;
  categoryId: string;
  ids: string[];
  items: Record<string, RelationItem>;
  categories: Schemas["Category"][];
  change: (ids: string[], names?: string[]) => void;
  remember: (items: RelationItem[]) => void;
  candidates?: { names: string[]; remove: (name: string) => void };
}) {
  const [picking, setPicking] = useState(false);
  const label = relationLabels[kind];
  const isCredit = kind === "actors" || kind === "directors";
  const draftStudio = draft && kind === "studios";
  const single = singleRelation(kind);
  const multiple =
    single &&
    (ids.length > 1 || (!ids.length && (candidates?.names.length ?? 0) > 1));
  const notice = multiple && (
    <small className="single-relation-notice">
      每部影片最多关联{single}，请选定要保留的{label}。
    </small>
  );
  const dictionary = kind === "tags" || kind === "studios";
  const unresolved = ids.filter((id) => !items[id]?.name).sort();
  const resolved = useQuery({
    queryKey: ["relation-labels", kind, unresolved],
    enabled: dictionary && unresolved.length > 0,
    queryFn: async () => {
      const found: RelationItem[] = [];
      for (let i = 0; i < unresolved.length; i += 100) {
        const res = await unwrap(
          api.GET("/api/dictionary/choices", {
            params: {
              query: {
                kind: kind === "tags" ? "tag" : "studio",
                ids: unresolved.slice(i, i + 100).join(","),
                pageSize: 100,
              },
            },
          }),
        );
        found.push(...res.items);
      }
      return Object.fromEntries(found.map((item) => [item.id, item.name]));
    },
  });
  const name = (id: string) =>
    items[id]?.name ||
    resolved.data?.[id] ||
    (resolved.isFetching ? "读取中…" : "未命名资料");
  const picker = picking ? (
    <RelationPicker
      kind={kind}
      categoryId={categoryId}
      categories={categories}
      ids={ids}
      sourceNames={isCredit ? undefined : candidates?.names}
      dismiss={() => setPicking(false)}
      itemForId={(id) => ({ ...items[id], id, name: name(id) })}
      confirm={(next, added, names) => {
        remember(added);
        change(next, names);
        setPicking(false);
      }}
    />
  ) : null;
  const errorNotice = (
    <>
      <EditorError error={resolved.error} />
      {resolved.isError && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => void resolved.refetch()}
        >
          重新读取{label}
        </Button>
      )}
    </>
  );
  if (isCredit || draftStudio) {
    return (
      <section className="editor-relation credit-relation" data-kind={kind}>
        <SectionHeader
          title={label}
          description={
            candidates || draftStudio ? undefined : String(ids.length)
          }
          actions={
            <Button
              size="sm"
              id={draftStudio ? "film-studios" : undefined}
              variant="secondary"
              icon={<Icon name="plus" size={14} />}
              onClick={() => setPicking(true)}
            >
              添加{label}
            </Button>
          }
        />
        {candidates && (
          <CreditGrid
            candidate
            heading="来源候选"
            label={"来源候选" + label}
            people={candidates.names.map((name) => ({ key: name, name }))}
            onRemove={candidates.remove}
          />
        )}
        {ids.length ? (
          <CreditGrid
            heading={candidates || draftStudio ? "资料库已选" : undefined}
            label={"已选" + label}
            people={ids.map((id) => ({
              key: id,
              name: name(id),
              art: items[id]?.art,
            }))}
            onRemove={(id) => change(ids.filter((item) => item !== id))}
            onReorder={
              isCredit
                ? (from, to) => change(moveItem(ids, from, to))
                : undefined
            }
          />
        ) : (
          !candidates && <Empty title={"尚未关联" + label} />
        )}
        {notice}
        {errorNotice}
        {picker}
      </section>
    );
  }
  return (
    <div className="meta-property" data-kind={kind}>
      <span className="meta-label">
        {label}{" "}
        {kind === "tags" && (
          <small>{ids.length + (candidates?.names.length ?? 0)}</small>
        )}
      </span>
      <div className="meta-value">
        {kind === "series" && candidates && (
          <div className="source-pending">
            <small>来源候选</small>
            {candidates.names.map((name) => (
              <Button
                size="sm"
                key={name}
                aria-label={"移除候选 " + name}
                onClick={() => candidates.remove(name)}
              >
                {name} ×
              </Button>
            ))}
          </div>
        )}
        <div className="editor-options">
          {kind === "tags" &&
            candidates?.names.map((text) => (
              <Tag
                key={"source:" + text}
                tone="accent"
                removeLabel={"移除 " + text}
                onRemove={() => candidates.remove(text)}
              >
                {text}
              </Tag>
            ))}
          {ids.map((id) => {
            const text = name(id);
            const removeLabel = "移除 " + text;
            const remove = () => change(ids.filter((item) => item !== id));
            return kind === "tags" ? (
              <Tag
                key={id}
                tone="accent"
                removeLabel={removeLabel}
                onRemove={remove}
              >
                {text}
              </Tag>
            ) : (
              <span key={id} className="meta-relation">
                <span>{text}</span>
                <Button
                  size="xs"
                  aria-label={removeLabel}
                  icon={<Icon name="close" size={12} />}
                  onClick={remove}
                />
              </span>
            );
          })}
          <Button
            icon={<Icon name="plus" size={12} />}
            size="xs"
            id={single ? "film-" + kind : undefined}
            aria-label={"添加" + label}
            onClick={() => setPicking(true)}
          >
            {multiple ? "选择" + label : label}
          </Button>
        </div>
        {notice}
        {errorNotice}
      </div>
      {picker}
    </div>
  );
}
