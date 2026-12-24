import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Button,
  Checkbox,
  Field,
  Input,
  Select,
  Segmented,
  Tag,
  Textarea,
} from "@video-x/glass-ui";
import { IntakeCover } from "./ReviewCard";
import {
  episodeLabel,
  issue,
  issueLabels,
  type Row,
  type Perform,
} from "./queueModel";
import "./special-dialog.css";

async function choices(signal: AbortSignal) {
  const rows: Schemas["Special"][] = [];
  for (let page = 1; ; page++) {
    const result = await unwrap(
      api.GET("/api/manage/specials", {
        signal,
        params: { query: { page, pageSize: 100 } },
      }),
    );
    rows.push(...result.items);
    if (!result.items.length || rows.length >= result.total) return rows;
  }
}

// Keep a container together while arranging works. Only the container editor changes episode order.
function worksOf(rows: Row[]) {
  const works = new Map<string, Row[]>();
  for (const row of rows) {
    const id = row.group?.id ?? row.id;
    const items = works.get(id) ?? [];
    items.push(row);
    works.set(id, items);
  }
  return [...works.values()].map((items) =>
    items.sort((a, b) => (a.group?.position ?? 0) - (b.group?.position ?? 0)),
  );
}

export function SpecialDialog({
  initial,
  categories,
  busy,
  error,
  perform,
  saved,
  close,
}: {
  initial: Row[];
  categories: Schemas["Category"][];
  busy: boolean;
  error: string;
  perform: Perform;
  saved: () => void;
  close: () => void;
}) {
  const id = useId();
  const current = initial.find((r) => r.special)?.special;
  const [mode, setMode] = useState<"create" | "append" | "remove">(
    current ? "append" : "create",
  );
  const [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [category, setCategory] = useState(initial[0]!.fields.categoryId);
  const [target, setTarget] = useState(current?.id ?? "");
  const [generate, setGenerate] = useState(true);
  const [works, setWorks] = useState(() => worksOf(initial));
  const [titles, setTitles] = useState<Record<string, string>>({});
  const hasGroups = initial.some((row) => row.group);
  const rows = works
    .flat()
    .map((row) => ({ row, title: titles[row.id] ?? row.fields.title }));
  const existing = useQuery({
    queryKey: ["intake", "specials"],
    queryFn: ({ signal }) => choices(signal),
    enabled: mode === "append",
  });
  const missing = rows.filter(
    ({ row }) => !row.fields.identifier?.trim(),
  ).length;
  const transfer = rows.filter(
    ({ row }) =>
      row.special && (mode === "create" || row.special.id !== target),
  ).length;
  const canRemove = initial.every((r) => r.special);
  const preserveOrder =
    mode === "append" && initial.some((r) => r.special?.id === target);
  const valid =
    mode === "remove"
      ? canRemove
      : rows.every((r) => r.title.trim()) &&
        (mode === "create"
          ? title.trim() && category
          : existing.data?.some((s) => s.id === target));
  const changeOrder = (index: number, d: number) =>
    setWorks((old) => {
      const result = [...old];
      const [item] = result.splice(index, 1);
      result.splice(index + d, 0, item!);
      return result;
    });
  const remove = () =>
    void perform(async () => {
      await unwrap(
        api.POST("/api/imports/specials/remove", {
          body: {
            members: initial.map(({ id, revision }) => ({ id, revision })),
          },
        }),
      );
      saved();
      close();
    }, "已移出特辑，草稿需要重新核对。");
  const submit = () =>
    void perform(async () => {
      await unwrap(
        api.POST("/api/imports/specials", {
          body: {
            ...(mode === "create"
              ? { title, description, categoryId: category }
              : { specialId: target }),
            generateMissing: generate,
            members: rows.map(({ row, title }) => ({
              id: row.id,
              revision: row.revision,
              title,
            })),
          },
        }),
      );
      saved();
      close();
    }, "所选草稿已加入特辑。请核对后手动发布。");
  return (
    <FormDialog
      title="加入特辑"
      width={780}
      className="special-dialog"
      close={() => !busy && close()}
      footer={
        <>
          <RequestError error={error} />
          <div className="glass-actions">
            <Button disabled={busy} onClick={close}>
              取消
            </Button>
            <Button
              loading={busy}
              variant="primary"
              disabled={!valid}
              onClick={mode === "remove" ? remove : submit}
            >
              {mode === "remove"
                ? "确认移出"
                : mode === "create"
                  ? "创建并加入"
                  : "确认加入"}{" "}
              {works.length} {hasGroups ? "部" : "条"}
            </Button>
          </div>
        </>
      }
    >
      <div className="special-form">
        <Segmented
          label="特辑归属"
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "create", label: "新建特辑" },
            { value: "append", label: "加入已有特辑" },
            ...(canRemove
              ? [{ value: "remove" as const, label: "移出特辑" }]
              : []),
          ]}
        />
        {mode === "remove" ? (
          <>
            <p>
              移出后保留已有分集关系，作为普通作品草稿，重新核对并发布后会出现在「全部影片」。已保存的标题、编号、分类和文件位置保持不变。
            </p>
            <div className="special-members">
              {initial.map((r) => (
                <small key={r.id}>
                  {r.special?.title} · {r.fields.title}
                </small>
              ))}
            </div>
          </>
        ) : (
          <>
            {mode === "create" ? (
              <>
                <div className="special-fields">
                  <Field label="特辑标题" htmlFor={id + "-title"} required>
                    <Input
                      id={id + "-title"}
                      autoFocus
                      placeholder="如 复仇者联盟 · 演员专访"
                      value={title}
                      maxLength={300}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </Field>
                  <Field label="主分类" htmlFor={id + "-category"} required>
                    <Select
                      label="主分类"
                      id={id + "-category"}
                      value={category}
                      onValueChange={setCategory}
                      options={categories.map((c) => ({
                        value: c.id,
                        label: c.name,
                      }))}
                    />
                  </Field>
                </div>
                <Field label="特辑简介" htmlFor={id + "-description"}>
                  <Textarea
                    rows={2}
                    id={id + "-description"}
                    placeholder="选填"
                    value={description}
                    maxLength={2000}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Field>
              </>
            ) : existing.isError ? (
              <>
                <RequestError error={existing.error} />
                <Button onClick={() => void existing.refetch()}>重试</Button>
              </>
            ) : existing.isPending ? (
              <p>正在读取特辑…</p>
            ) : !existing.data.length ? (
              <p>还没有特辑，请先新建。</p>
            ) : (
              <Select
                searchable
                label="选择特辑"
                placeholder="搜索特辑"
                value={target}
                onValueChange={setTarget}
                options={existing.data.map((s) => ({
                  value: s.id,
                  label:
                    s.title +
                    " · " +
                    s.categoryName +
                    " · 已发布 " +
                    s.workCount +
                    " 部",
                }))}
              />
            )}
            <small>
              未分类草稿沿用特辑分类。发布后仅在「特辑」展示，分集容器整组发布。已有成员保留位置，新成员按下方顺序追加。
            </small>
            {transfer > 0 && (
              <Tag tone="warning">将从原特辑转移 {transfer} 条草稿</Tag>
            )}
            <div className="special-options">
              <strong>
                {hasGroups
                  ? works.length + " 部作品 · " + rows.length + " 条视频"
                  : rows.length + " 条短片"}
              </strong>
              {missing > 0 && (
                <Checkbox
                  label={"为 " + missing + " 条缺少编号的短片生成本地编号"}
                  checked={generate}
                  onCheckedChange={setGenerate}
                />
              )}
              {!hasGroups && (
                <Button
                  disabled={preserveOrder || works.length < 2}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setWorks((old) =>
                      [...old].sort((a, b) =>
                        a[0]!.relativePath.localeCompare(
                          b[0]!.relativePath,
                          "zh",
                          {
                            numeric: true,
                          },
                        ),
                      ),
                    )
                  }
                >
                  按文件名排序
                </Button>
              )}
            </div>
            <div className="special-members">
              {works.map((work, i) => {
                const row = work[0]!;
                const title = titles[row.id] ?? row.fields.title;
                const block = issue(row);
                return (
                  <div key={row.id} className="special-member">
                    <IntakeCover row={row} />
                    <div>
                      {row.group ? (
                        <>
                          <strong>
                            {row.group.title} · {work.length} 集
                          </strong>
                          {work.map((r) => (
                            <small key={r.id}>
                              {episodeLabel(r.group!)} · {r.fields.title} ·{" "}
                              {r.fields.identifier ||
                                (generate ? "待生成本地编号" : "缺少编号")}{" "}
                              · {r.relativePath}
                            </small>
                          ))}
                        </>
                      ) : (
                        <>
                          <Input
                            aria-label={"短片标题 " + (i + 1)}
                            value={title}
                            maxLength={1000}
                            required
                            onChange={(e) =>
                              setTitles({ ...titles, [row.id]: e.target.value })
                            }
                          />
                          <small>
                            {[
                              row.fields.identifier ||
                                (generate ? "待生成本地编号" : "缺少编号"),
                              row.special?.title,
                              block && issueLabels[block],
                              row.relativePath,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </>
                      )}
                    </div>
                    <div>
                      {[-1, 1].map((d) => (
                        <Button
                          size="sm"
                          variant="ghost"
                          key={d}
                          disabled={
                            preserveOrder || i + d < 0 || i + d >= works.length
                          }
                          onClick={() => changeOrder(i, d)}
                        >
                          {d < 0 ? "上移" : "下移"}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </FormDialog>
  );
}
