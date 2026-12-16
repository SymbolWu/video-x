import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Field,
  Input,
  Modal,
  Skeleton,
} from "@video-x/glass-ui";

export type CategoryAction =
  | { kind: "create" }
  | { kind: "edit" | "visibility"; row: Schemas["Category"] };

export function CategoryEditor({
  action,
  close,
}: {
  action: CategoryAction;
  close: () => void;
}) {
  const client = useQueryClient();
  const row = action.kind === "create" ? undefined : action.row;
  const visibility = action.kind === "visibility";
  const [name, setName] = useState(row?.name ?? "");
  const toggle = row?.isVisible ? "隐藏" : "显示";
  const title = visibility
    ? toggle + "分类"
    : row
      ? "编辑分类名称"
      : "新增分类";
  const count = useQuery({
    queryKey: ["category-film-count", row?.id],
    enabled: visibility,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const page = await unwrap(
        api.GET("/api/media", {
          params: {
            query: { categoryId: row!.id, pageSize: 1, includeEpisodes: true },
          },
          signal,
        }),
      );
      return page.total;
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      const value = name.trim();
      if (!row)
        return unwrap(api.POST("/api/categories", { body: { name: value } }));
      const params = { path: { id: row.id } };
      const expectedRevision = row.revision;
      return visibility
        ? unwrap(
            api.PATCH("/api/categories/{id}/visibility", {
              params,
              body: { expectedRevision, isVisible: !row.isVisible },
            }),
          )
        : unwrap(
            api.PATCH("/api/categories/{id}", {
              params,
              body: { expectedRevision, name: value },
            }),
          );
    },
    onSuccess: async () => {
      if (action.kind === "edit") {
        // These cached rows include the category name. Refresh them on return.
        void client.invalidateQueries({
          predicate: ({ queryKey: [key] }) =>
            [
              "list",
              "profile",
              "filmography",
              "film-editor-choices",
              "intake",
            ].includes(String(key)),
          refetchType: "none",
        });
      }
      await client.invalidateQueries({ queryKey: ["categories"] });
      close();
    },
  });
  const stale =
    save.error instanceof ApiError &&
    ["REVISION_CONFLICT", "NOT_FOUND"].includes(save.error.code ?? "");
  const disabled =
    stale ||
    save.isPending ||
    (visibility ? !count.isSuccess : !name.trim() || name.trim() === row?.name);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!disabled) save.mutate();
  }
  function cancel() {
    if (!save.isPending) close();
  }
  return (
    <Modal open title={title} width={440} onClose={cancel}>
      <form className="category-editor glass-ui-controls" onSubmit={submit}>
        {visibility && row ? (
          count.error ? (
            <Alert
              tone="danger"
              title="无法读取关联影片数量"
              action={
                <Button variant="ghost" onClick={() => void count.refetch()}>
                  重试
                </Button>
              }
            >
              {count.error.message}
            </Alert>
          ) : count.isPending ? (
            <Skeleton rows={2} label="正在统计关联影片" />
          ) : (
            <div>
              <p>
                「{row.name}」及其子分类当前有 {count.data} 部影片。
              </p>
              <p>
                {row.isVisible
                  ? "隐藏后，观看端的分类栏将收起此项。影片仍可从片库访问。"
                  : "显示后，可在观看端片库选择此分类。"}
              </p>
            </div>
          )
        ) : (
          <Field label="分类名称" required htmlFor="category-name">
            <Input
              id="category-name"
              autoFocus
              name="name"
              required
              maxLength={120}
              value={name}
              disabled={save.isPending}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
        )}
        {save.error && (
          <Alert tone="danger" title="保存失败">
            {save.error.message}
          </Alert>
        )}
        <div className="glass-actions">
          <Button variant="ghost" disabled={save.isPending} onClick={cancel}>
            取消
          </Button>
          {stale ? (
            <Button
              variant="primary"
              onClick={() => {
                void client.invalidateQueries({ queryKey: ["categories"] });
                close();
              }}
            >
              重新读取
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              loading={save.isPending}
              disabled={disabled}
            >
              {visibility ? "确认" + toggle : "保存"}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
