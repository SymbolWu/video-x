import { BindForm, QueueSource, LookupForm, fetching } from "./SourceReview";
import {
  StoragePicker,
  moveActive,
  useStorage,
} from "../storage/StoragePicker";
import { OrganizeTargetDialog } from "../storage/OrganizeTargetDialog";
import { openDraft, returnFromDraft } from "../../app/AdminRoute";
import { EditorSkeleton } from "../film-editor/FilmWorkspace";
import { DraftWorkspace } from "../film-editor/DraftWorkspace";
import { ReviewCard } from "./ReviewCard";
import { issue, issueHint, type Row } from "./queueModel";
import { EpisodeGroupDialog } from "./EpisodeGroupDialog";
import { ReviewPublishDialog } from "./ReviewPublishDialog";
import { QueueSkeleton, QueueTable } from "./QueueTable";
import { useIntakeQueue, tabs, stageTabs } from "./useIntakeQueue";
import "./intake-theme.css";

import { useEffect, useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Card,
  Divider,
  Field,
  Icon,
  PageHeader,
  PageLayout,
  Pagination,
  SearchField,
  Segmented,
  Select,
  Skeleton,
} from "@video-x/glass-ui";
import { QueueContext } from "./QueueContext";
import { queueControls, QueueDialog, QueueError } from "./QueueControls";

export function Intake({
  categories,
  toMedia,
  returnToEdition,
}: {
  categories: Schemas["Category"][];
  toMedia: (id: string) => void;
  returnToEdition?: () => void;
}) {
  const cache = useQueryClient(),
    [status, filter] = useState<keyof typeof tabs>("all"),
    [stage, setStage] = useState<keyof typeof stageTabs>("all"),
    [page, setPage] = useState(1),
    [q, setQ] = useState(""),
    [searchInput, setSearchInput] = useState("");
  const [dialog, setDialog] = useState<{
      row: Row;
      kind: "edit" | "review" | "publish";
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const readEditor = () =>
    location.hash.match(/^#draft\/([0-9a-f-]{36})$/i)?.[1] ?? "";
  const [editorId, setEditorId] = useState(readEditor);
  useEffect(() => {
    const update = () => setEditorId(readEditor());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const editor = useQuery({
    queryKey: ["intake", "draft", editorId],
    enabled: !!editorId,
    refetchInterval: (q) => (fetching(q.state.data?.lookup) ? 900 : false),
    queryFn: () =>
      unwrap(
        api.GET("/api/imports/{id}", { params: { path: { id: editorId } } }),
      ),
  });

  const storage = useStorage();
  const [picker, setPicker] = useState<"inbox" | Row[] | null>(null);

  const categoryFieldId = useId();
  const [categoryRows, setCategoryRows] = useState<Row[] | null>(null),
    [bulkCategory, setBulkCategory] = useState("");
  const [binding, bindRow] = useState<Row | null>(null),
    [lookupId, showLookup] = useState(""),
    [batchLookup, setBatchLookup] = useState<Row[] | null>(null);
  const [selection, select] = useState<Row[]>([]);
  const [group, setGroup] = useState<Row[] | null>(null);
  const [batch, setBatch] = useState<"review" | "publish" | null>(null);
  const [batchRows, setBatchRows] = useState<Row[]>([]);
  const { counts, queue, data, placeholderRows } = useIntakeQueue(
    page,
    stage,
    status,
    q,
  );
  const selectable = (data?.items ?? []).filter((r) => !r.publishedMediaId);
  useEffect(() => {
    if (!data) return;
    const visible = new Map(data.items.map((r) => [r.id, r]));
    select((old) =>
      old.map((r) => visible.get(r.id) ?? r).filter((r) => !r.publishedMediaId),
    );
  }, [data]);
  function open(row: Row, kind: "edit" | "review" | "publish") {
    setError("");
    setNotice("");
    if (kind === "edit") {
      openDraft(row.id);
      setDialog(null);
    } else if (kind === "publish") {
      void preparePublish([row]);
    } else setDialog({ row, kind });
  }
  async function perform(call: () => Promise<unknown>, message: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await call();
      setDialog(null);
      setNotice(message);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["intake"] }),
        cache.invalidateQueries({ queryKey: ["list"] }),
      ]);
    } catch (err) {
      setError((err as Error).message);
      void queue.refetch();
    } finally {
      setBusy(false);
    }
  }
  const close = () => {
    if (!busy) {
      setDialog(null);
      setError("");
    }
  };
  async function selectGroup(id: string) {
    try {
      const { items } = await unwrap(
        api.GET("/api/imports", {
          params: { query: { groupId: id, pageSize: 100 } },
        }),
      );
      select((prev) => [
        ...prev.filter((x) => x.group?.id !== id),
        ...items
          .filter((x) => !x.publishedMediaId)
          .sort((a, b) => a.group!.position - b.group!.position),
      ]);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function groupMembers(id: string) {
    const { items } = await unwrap(
      api.GET("/api/imports", {
        params: { query: { groupId: id, pageSize: 100 } },
      }),
    );
    return items.sort((a, b) => a.group!.position - b.group!.position);
  }
  async function adjust(id: string) {
    try {
      const items = await groupMembers(id),
        first = items[0];
      if (!first?.group) return;
      setError("");
      setGroup(items);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function preparePublish(rows: Row[]) {
    setBusy(true);
    setError("");
    try {
      const ids = [
        ...new Set(rows.flatMap((r) => (r.group ? [r.group.id] : []))),
      ];
      const groups = await Promise.all(ids.map(groupMembers));
      setBatchRows([
        ...rows.filter((r) => !r.group),
        ...groups.flat().filter((r) => !r.publishedMediaId),
      ]);
      setBatch("publish");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function ungroup(id: string) {
    if (window.confirm("解除整个未发布的分集容器？各集草稿和文件将保留。"))
      void perform(async () => {
        await unwrap(
          api.DELETE("/api/imports/groups/{id}", { params: { path: { id } } }),
        );
        select((old) => old.filter((x) => x.group?.id !== id));
      }, "已解除容器。");
  }
  async function updateCategory(r: Row, categoryId: string) {
    if (categoryId === r.fields.categoryId) return;
    await perform(async () => {
      const params = { path: { id: r.id } };
      await unwrap(
        api.PUT("/api/imports/{id}", {
          params,
          body: {
            expectedRevision: r.revision,
            fields: { ...r.fields, categoryId },
          },
        }),
      );
      const updated = await unwrap(api.GET("/api/imports/{id}", { params }));
      select((old) => old.map((x) => (x.id === r.id ? updated : x)));
    }, "已更新分类，当前版本待核对。");
  }
  if (editorId) {
    if (editor.isError && !editor.data)
      return (
        <div className="editor-stack">
          <QueueError error={editor.error} />
          <div className="glass-actions">
            <Button variant="ghost" onClick={returnFromDraft}>
              返回录入队列
            </Button>
            <Button onClick={() => void editor.refetch()}>重新加载</Button>
          </div>
        </div>
      );
    return editor.data ? (
      <DraftWorkspace
        key={editorId}
        row={editor.data}
        categories={categories}
        back={returnFromDraft}
      />
    ) : (
      <EditorSkeleton label="正在读取草稿" previewTitle="草稿概览" />
    );
  }
  const inbox = storage.data?.inbox;
  const inboxLocation = [storage.data?.volume, inbox]
    .filter(Boolean)
    .join(" / ");
  const busyReason = busy ? "正在处理，请稍候。" : undefined;
  const hasUnbound = selection.some((row) => row.availability === "unbound");
  const organizeReason =
    busyReason ??
    ((!inbox && "请先设置下载目录。") ||
      (hasUnbound && "请先绑定所选草稿的文件。") ||
      (selection.some((row) => row.availability !== "present") &&
        "所选文件有离线项。") ||
      (selection.some(moveActive) && "所选文件正在整理。") ||
      undefined);
  const groupReason =
    busyReason ??
    ((selection.length < 2 && "请至少选择两条草稿。") ||
      (hasUnbound && "请先绑定所选草稿的文件。") ||
      (selection.some((row) => row.group) && "有草稿已在分集容器中。") ||
      undefined);
  const lookupReason =
    busyReason ??
    (selection.some((row) => fetching(row.lookup))
      ? "所选草稿正在抓取资料。"
      : undefined);
  const blockingIssue = selection.map(issue).find(Boolean);
  const blockedReason = blockingIssue ? issueHint(blockingIssue) : undefined;
  const reviewReason =
    busyReason ??
    blockedReason ??
    (selection.every((row) => row.reviewed) ? "所选草稿均已核对。" : undefined);
  const publishReason =
    busyReason ??
    blockedReason ??
    (selection.some((row) => !row.reviewed) ? "请先核对所选草稿。" : undefined);
  const fileAction = inbox ? `从 ${inbox.split("/").at(-1)} 选择文件` : "";
  const emptyPrompt =
    !!data &&
    !data.items.length &&
    !data.scanning &&
    (counts.data?.all === 0 || (!q && status === "all" && stage === "all"));
  const waitingForRows =
    !data || data.scanning || (emptyPrompt && storage.isPending);
  const fileActionVariant = emptyPrompt ? "secondary" : "primary";
  return (
    <QueueContext.Provider value={queueControls}>
      <section className="ig-page glass-ui-controls">
        {returnToEdition && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={returnToEdition}
          >
            ← 返回播放版本
          </Button>
        )}
        <PageLayout
          header={
            <PageHeader
              title="录入工作台"
              description={
                inbox && (
                  <span className="inbox-location">
                    <Icon size={16} name="folder" />
                    <span>{inboxLocation}</span>
                  </span>
                )
              }
              actions={
                storage.isPending ? (
                  <div className="queue-file-placeholder" aria-hidden="true">
                    <Skeleton rows={1} />
                  </div>
                ) : inbox ? (
                  <Button
                    variant={fileActionVariant}
                    icon={<Icon name="folder" size={16} />}
                    title={fileAction}
                    onClick={() => setPicker("inbox")}
                  >
                    {fileAction}
                  </Button>
                ) : (
                  <Button variant={fileActionVariant} href="#settings">
                    设置下载目录
                  </Button>
                )
              }
            />
          }
          filters={
            <div className="queue-filters" role="group" aria-label="搜索与筛选">
              <SearchField
                clearLabel="清除搜索"
                value={searchInput}
                onValueChange={setSearchInput}
                label="搜索录入队列"
                placeholder="搜索影片、演员或文件"
                maxLength={200}
                title="支持片名、主编号、演员、导演和文件路径"
                submitLabel="执行录入搜索"
                onSearch={(value) => {
                  setQ(value);
                  setPage(1);
                }}
              />
              <div
                className="queue-status-filters"
                role="group"
                aria-label="状态筛选"
              >
                <Divider vertical decorative />
                <Segmented
                  label="录入队列状态"
                  value={stage}
                  options={(
                    Object.keys(stageTabs) as (keyof typeof stageTabs)[]
                  ).map((value) => ({
                    value,
                    label: (
                      <>
                        {stageTabs[value]}{" "}
                        <small>{counts.data?.[value] ?? "—"}</small>
                      </>
                    ),
                  }))}
                  onValueChange={(value) => {
                    setStage(value);
                    setPage(1);
                  }}
                />
                <Select
                  label="更多状态"
                  variant="simple"
                  value={status}
                  onValueChange={(v) => {
                    filter(v as keyof typeof tabs);
                    setPage(1);
                  }}
                  options={[
                    { value: "all", label: "更多状态" },
                    ...Object.entries(tabs)
                      .filter(([k]) => !(k in stageTabs))
                      .map(([value, label]) => ({ value, label })),
                  ]}
                />
              </div>
            </div>
          }
        >
          <div className="queue-content">
            {selection.length > 0 && (
              <div className="queue-batch" role="group" aria-label="批量操作">
                <div>
                  <strong>已选 {selection.length} 项</strong>
                  {selection.some(
                    (r) => !selectable.some((x) => x.id === r.id),
                  ) && <small>含其他页草稿</small>}
                  <Button
                    variant="ghost"
                    size="sm"
                    disabledReason={busyReason}
                    onClick={() => select([])}
                  >
                    取消选择
                  </Button>
                </div>
                <div role="group" aria-label="文件整理">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Icon size={16} name="folder" />}
                    disabledReason={organizeReason}
                    onClick={() => setPicker([...selection])}
                  >
                    设置整理目标
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabledReason={groupReason}
                    onClick={() => {
                      setError("");
                      setGroup([...selection]);
                    }}
                  >
                    创建分集容器
                  </Button>
                </div>
                <div role="group" aria-label="资料补充">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabledReason={busyReason}
                    onClick={() => {
                      setBulkCategory(selection[0]!.fields.categoryId);
                      setCategoryRows([...selection]);
                      setError("");
                    }}
                  >
                    设置主分类
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabledReason={lookupReason}
                    onClick={() => setBatchLookup([...selection])}
                  >
                    抓取所选
                  </Button>
                </div>
                <div role="group" aria-label="核对与发布">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabledReason={reviewReason}
                    onClick={() => {
                      setBatchRows(selection);
                      setBatch("review");
                    }}
                  >
                    批量核对
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabledReason={publishReason}
                    onClick={() => void preparePublish(selection)}
                  >
                    {selection.some((r) => r.move) ? "移动并发布" : "发布所选"}
                  </Button>
                </div>
              </div>
            )}
            {data &&
              ["offline", "identity_mismatch"].includes(data.rootStatus) &&
              !data.scanning && (
                <Alert tone="warning">
                  {data.rootStatus === "identity_mismatch"
                    ? "媒体卷身份不匹配"
                    : "上次检查时媒体卷离线"}
                  ，请到 <a href="#settings">系统状态</a> 核实。
                </Alert>
              )}
            <QueueError
              error={queue.error || storage.error || (!dialog && error)}
            />
            {notice && <Alert tone="success">{notice}</Alert>}
            {data?.items.length ? (
              <QueueTable
                hasInbox={!!inbox}
                data={data}
                count={counts.data?.all ?? 0}
                categories={categories}
                busy={busy}
                selection={selection}
                select={select}
                selectGroup={selectGroup}
                adjust={adjust}
                ungroup={ungroup}
                toMedia={toMedia}
                open={open}
                perform={perform}
                bindRow={bindRow}
                showLookup={showLookup}
                setPicker={setPicker}
                updateCategory={updateCategory}
              />
            ) : queue.isError ? null : waitingForRows ? (
              <QueueSkeleton rows={placeholderRows} />
            ) : (
              <Card>
                <div className="queue-empty">
                  <div className="queue-empty-icon" aria-hidden="true">
                    <Icon
                      size={16}
                      name={
                        q || status !== "all" || stage !== "all"
                          ? "search"
                          : "folder"
                      }
                    />
                  </div>
                  <h2 aria-live="polite">
                    {emptyPrompt ? "还没有录入记录" : "没有符合条件的草稿"}
                  </h2>
                  {emptyPrompt ? (
                    <>
                      <p>从下载目录选择 MP4 或 MKV 文件，开始核对与入库。</p>
                      {storage.data?.inbox ? (
                        <Button
                          variant="primary"
                          onClick={() => setPicker("inbox")}
                        >
                          选择下载文件
                        </Button>
                      ) : (
                        <Button variant="primary" href="#settings">
                          设置下载目录
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button
                      onClick={() => {
                        setQ("");
                        filter("all");
                        setStage("all");
                        setPage(1);
                        setSearchInput("");
                      }}
                    >
                      清除搜索与状态筛选
                    </Button>
                  )}
                </div>
              </Card>
            )}
            {data && data.total > 20 && (
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                onPageChange={setPage}
              />
            )}
          </div>
        </PageLayout>
        {group && (
          <EpisodeGroupDialog
            initial={group}
            busy={busy}
            error={error}
            perform={perform}
            saved={() => select([])}
            close={() => setGroup(null)}
          />
        )}
        {categoryRows && (
          <QueueDialog
            width={480}
            className="intake-action-dialog"
            title={"设置主分类 · " + categoryRows.length + " 条草稿"}
            description="修改主分类后，涉及的草稿需要重新核对。"
            close={() => !busy && setCategoryRows(null)}
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!bulkCategory) return;
                void perform(async () => {
                  for (const row of categoryRows) {
                    if (row.fields.categoryId !== bulkCategory) {
                      const next = await unwrap(
                        api.PUT("/api/imports/{id}", {
                          params: { path: { id: row.id } },
                          body: {
                            expectedRevision: row.revision,
                            fields: { ...row.fields, categoryId: bulkCategory },
                          },
                        }),
                      );
                      select((old) =>
                        old.map((item) => (item.id === row.id ? next : item)),
                      );
                    }
                    setCategoryRows(
                      (old) =>
                        old?.filter((item) => item.id !== row.id) ?? null,
                    );
                  }
                  setCategoryRows(null);
                }, "已更新所选草稿的分类。");
              }}
            >
              <Field label="将所选草稿归入" htmlFor={categoryFieldId}>
                <Select
                  id={categoryFieldId}
                  label="将所选草稿归入"
                  value={bulkCategory}
                  disabled={busy}
                  options={categories.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                  onValueChange={setBulkCategory}
                />
              </Field>
              <QueueError error={error} />
              <div className="intake-action-footer">
                <Button onClick={() => setCategoryRows(null)} disabled={busy}>
                  取消
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  loading={busy}
                  disabled={!bulkCategory}
                >
                  应用分类
                </Button>
              </div>
            </form>
          </QueueDialog>
        )}
        {binding && (
          <QueueDialog
            title={"绑定文件 · " + binding.fields.title}
            close={() => bindRow(null)}
          >
            <div className="intake-form">
              <BindForm row={binding} changed={() => bindRow(null)} />
            </div>
          </QueueDialog>
        )}

        {batchLookup && (
          <QueueDialog
            width={480}
            className="intake-action-dialog"
            title={"抓取所选 " + batchLookup.length + " 条草稿"}
            close={() => setBatchLookup(null)}
          >
            <LookupForm
              rows={batchLookup}
              finish={() => setBatchLookup(null)}
            />
          </QueueDialog>
        )}
        {picker === "inbox" && (
          <StoragePicker
            close={() => setPicker(null)}
            finished={(message) => {
              setPicker(null);
              setNotice(message);
              setError("");
              filter("all");
              setStage("all");
              setQ("");
              setSearchInput("");
              setPage(1);
            }}
          />
        )}
        {picker && picker !== "inbox" && (
          <OrganizeTargetDialog
            rows={picker}
            close={() => setPicker(null)}
            finished={(message) => {
              setPicker(null);
              setNotice(message);
              setError("");
            }}
          />
        )}
        {batch && (
          <ReviewPublishDialog
            batch={batch}
            batchRows={batchRows}
            setBatchRows={setBatchRows}
            select={select}
            busy={busy}
            error={error}
            perform={perform}
            close={() => setBatch(null)}
            edit={(r) => open(r, "edit")}
            showLookup={showLookup}
          />
        )}
        {dialog && dialog.kind !== "edit" && (
          <QueueDialog
            title={dialog.kind === "review" ? "核对当前草稿" : "发布到片库"}
            close={close}
          >
            <div className="ig-review-list">
              <ReviewCard
                row={dialog.row}
                edit={() => open(dialog.row, "edit")}
              />
            </div>
            {dialog.row.group && (
              <p className="ig-dialog-note">
                {dialog.row.group.title} · 第 {dialog.row.group.position}{" "}
                集。发布将提交整个已核对容器。
              </p>
            )}
            <QueueError error={error} />
            <div className="actions">
              <Button onClick={close} disabled={busy}>
                返回
              </Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  const opt = {
                    params: { path: { id: dialog.row.id } },
                    body: { expectedRevision: dialog.row.revision },
                  };
                  void perform(
                    () =>
                      dialog.kind === "review"
                        ? unwrap(api.POST("/api/imports/{id}/review", opt))
                        : unwrap(api.POST("/api/imports/{id}/publish", opt)),
                    dialog.kind === "review"
                      ? "已人工确认，可以手动发布。"
                      : "已发布到片库。",
                  );
                }}
              >
                {dialog.kind === "review" ? "确认这份资料" : "确认发布"}
              </Button>
            </div>
          </QueueDialog>
        )}
        {lookupId && (
          <QueueSource
            id={lookupId}
            close={() => showLookup("")}
            changed={(next) => {
              setBatchRows((old) =>
                old.map((r) => (r.id === next.id ? next : r)),
              );
              setDialog((old) =>
                old?.row.id === next.id ? { ...old, row: next } : old,
              );
            }}
          />
        )}
      </section>
    </QueueContext.Provider>
  );
}
