import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Avatar,
  Button,
  Tag,
  Empty,
  Icon,
  SectionHeader,
  useSortable,
} from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import { moveItem } from "./moveItem";
import { RelationPicker } from "./RelationPicker";
import {
  relationLabels,
  type RelationItem,
  type RelationKind,
} from "./relationChoices";

export { relationLabels, type RelationItem };

export function RelationList({
  kind,
  categoryId,
  ids,
  items,
  categories,
  change,
  remember,
  children,
}: {
  kind: RelationKind;
  categoryId: string;
  ids: string[];
  items: Record<string, RelationItem>;
  categories: Schemas["Category"][];
  change: (ids: string[]) => void;
  remember: (items: RelationItem[]) => void;
  children?: ReactNode;
}) {
  const [picking, setPicking] = useState(false);
  const label = relationLabels[kind];
  const isCredit = kind === "actors" || kind === "directors";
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
  const sortable = useSortable({
    onReorder: (from, to) => change(moveItem(ids, from, to)),
  });
  const picker = picking ? (
    <RelationPicker
      kind={kind}
      categoryId={categoryId}
      categories={categories}
      ids={ids}
      dismiss={() => setPicking(false)}
      add={(picked) => {
        remember(picked);
        change([...new Set([...ids, ...picked.map((item) => item.id)])]);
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
  if (isCredit) {
    return (
      <section className="editor-relation credit-relation">
        <SectionHeader
          title={label}
          description={String(ids.length)}
          actions={
            <Button
              size="sm"
              variant="secondary"
              icon={<Icon name="plus" size={14} />}
              onClick={() => setPicking(true)}
            >
              添加{label}
            </Button>
          }
        />
        {children}
        {errorNotice}
        {ids.length ? (
          <ul className="credit-grid">
            {ids.map((id, i) => (
              <li
                key={id}
                className="credit-tile"
                {...sortable.getItemProps(i)}
              >
                <Button
                  size="xs"
                  className="credit-drag"
                  aria-label={"调整" + name(id) + "顺序"}
                  icon={<span aria-hidden="true">⠿</span>}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowUp" && i > 0) {
                      event.preventDefault();
                      change(moveItem(ids, i, i - 1));
                    }
                    if (event.key === "ArrowDown" && i < ids.length - 1) {
                      event.preventDefault();
                      change(moveItem(ids, i, i + 1));
                    }
                  }}
                />
                <Avatar
                  name={name(id)}
                  src={items[id]?.art ? "/api/art/" + items[id].art : undefined}
                  size={56}
                />
                <span className="credit-name" title={name(id)}>
                  {name(id)}
                </span>
                <Button
                  size="xs"
                  className="credit-remove"
                  aria-label={"移除 " + name(id)}
                  icon={<Icon name="close" size={12} />}
                  onClick={() => change(ids.filter((item) => item !== id))}
                />
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={"尚未关联" + label} />
        )}
        {picker}
      </section>
    );
  }
  return (
    <div className="meta-property" data-kind={kind}>
      <span className="meta-label">
        {label} <small>{ids.length}</small>
      </span>
      <div className="meta-value">
        {children}
        <div className="editor-options">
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
            aria-label={"添加" + label}
            onClick={() => setPicking(true)}
          >
            {label}
          </Button>
        </div>
        {errorNotice}
      </div>
      {picker}
    </div>
  );
}
