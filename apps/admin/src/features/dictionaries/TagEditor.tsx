import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, ApiError, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Field,
  Input,
  Modal,
  Select,
  Switch,
} from "@video-x/glass-ui";

type Topic = Schemas["TagTopic"];
export type TagAction =
  | { kind: "topic"; categoryId: string; topic?: Topic }
  | { kind: "tag"; topic: Topic; item?: Schemas["DictionaryEntry"] };

export function TagEditor({
  action,
  categories,
  topics,
  close,
  saved,
}: {
  action: TagAction;
  categories: Schemas["Category"][];
  topics: Topic[];
  close: () => void;
  saved: (category: string, topic: string, names: string[]) => void;
}) {
  const client = useQueryClient();
  const isTag = action.kind === "tag";
  const entry = isTag ? action.item : action.topic;
  const label = isTag ? "标签" : "主题";
  const initial = isTag
    ? (action.item?.isVisible ?? true)
    : (action.topic?.isEnabled ?? true);
  const [enabled, setEnabled] = useState(initial);
  const [name, setName] = useState(entry?.name ?? "");
  const [category, setCategory] = useState(
    isTag ? action.topic.categoryId : action.categoryId,
  );
  const [topicId, setTopic] = useState(action.topic?.id ?? "");
  const options = topics.filter(
    (t) =>
      t.categoryId === category && (t.isEnabled || t.id === action.topic?.id),
  );
  const selected = options.find((t) => t.id === topicId);
  const text = name.trim();
  const changed =
    !entry ||
    text !== entry.name ||
    enabled !== initial ||
    topicId !== action.topic?.id;
  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ["tag-topics"] }),
      client.invalidateQueries({ queryKey: ["dictionary"] }),
      client.invalidateQueries({ queryKey: ["relation-labels", "tags"] }),
    ]);
  }
  const save = useMutation({
    mutationFn: async () => {
      if (action.kind === "topic") {
        const t = action.topic;
        const result = t
          ? await unwrap(
              api.PATCH("/api/tag-topics/{id}", {
                params: { path: { id: t.id } },
                body: {
                  name: text,
                  isEnabled: enabled,
                  expectedRevision: t.revision,
                },
              }),
            )
          : await unwrap(
              api.POST("/api/tag-topics", {
                body: { categoryId: category, name: text },
              }),
            );
        return result.id;
      }
      const body = {
        kind: "tag" as const,
        categoryId: category,
        topicId,
        name: text,
        isVisible: enabled,
      };
      if (action.item)
        await unwrap(
          api.PATCH("/api/dictionary/{id}", {
            params: { path: { id: action.item.id } },
            body: { ...body, expectedRevision: action.item.revision },
          }),
        );
      else await unwrap(api.POST("/api/dictionary", { body }));
      return topicId;
    },
    onSuccess: async (id) => {
      await refresh();
      saved(category, id, isTag ? [text, selected?.name ?? ""] : [text]);
    },
  });
  const stale =
    save.error instanceof ApiError &&
    ["REVISION_CONFLICT", "INVALID_TOPIC", "DISABLED_TOPIC"].includes(
      save.error.code ?? "",
    );
  const busy = save.isPending;
  const disabled =
    busy || stale || !changed || !text || !category || (isTag && !selected);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!disabled) save.mutate();
  }
  return (
    <Modal
      open
      title={(entry ? "编辑" : "新增") + label}
      width={440}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form className="tag-editor glass-ui-controls" onSubmit={submit}>
        <Field label={label + "名称"} required htmlFor="tag-editor-name">
          <Input
            id="tag-editor-name"
            autoFocus
            required
            maxLength={120}
            value={name}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="所属分类" htmlFor="tag-category" required>
          <Select
            id="tag-category"
            label="所属分类"
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            value={category}
            disabled={busy || (!isTag && !!entry)}
            onValueChange={(id) => {
              setCategory(id);
              setTopic(
                topics.find((t) => t.categoryId === id && t.isEnabled)?.id ??
                  "",
              );
            }}
          />
        </Field>
        {isTag && (
          <Field
            label="所属主题"
            htmlFor="tag-topic"
            required
            hint={
              !options.length
                ? "该分类下没有可用主题，请先新增或启用主题。"
                : selected && !selected.isEnabled
                  ? "所属主题已禁用，启用主题后才能在影片中添加此标签。"
                  : undefined
            }
          >
            <Select
              id="tag-topic"
              label="所属主题"
              options={options.map((t) => ({ value: t.id, label: t.name }))}
              value={topicId || undefined}
              disabled={busy || !options.length}
              onValueChange={setTopic}
            />
          </Field>
        )}
        {entry && (
          <div className="tag-enabled">
            <Switch
              label={"启用" + label}
              checked={enabled}
              disabled={busy}
              onCheckedChange={setEnabled}
            />
            <small>
              {isTag
                ? "禁用后无法新增关联，已关联的 " +
                  action.item!.workCount +
                  " 部影片保留此标签。"
                : "禁用后，影片无法添加该主题下的标签。已有影片关联和各标签的启用状态都会保留。"}
            </small>
          </div>
        )}
        {save.error && (
          <Alert tone="danger" title="保存失败">
            {save.error.message}
          </Alert>
        )}
        <div className="glass-actions">
          <Button variant="ghost" disabled={busy} onClick={close}>
            取消
          </Button>
          {stale ? (
            <Button
              variant="primary"
              onClick={() => {
                void refresh();
                close();
              }}
            >
              重新读取
            </Button>
          ) : (
            <Button
              variant="primary"
              type="submit"
              disabled={disabled}
              loading={busy}
            >
              保存
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
