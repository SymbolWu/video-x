import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { BindForm, QueueSource, LookupForm, fetching } from "./SourceReview";
import {
  StoragePicker,
  moveActive,
  useStorage,
} from "../storage/StoragePicker";
import { OrganizeTargetDialog } from "../storage/OrganizeTargetDialog";
import {
  BatchDirectory,
  BatchNavigation,
  IntakeStart,
  intakeView,
} from "./BatchViews";
import { goToIntake, openDraft, returnFromDraft } from "../../app/AdminRoute";
import { EditorSkeleton } from "../film-editor/FilmWorkspace";
import { DraftWorkspace } from "../film-editor/DraftWorkspace";
import {
  QuickEditDialog,
  type QuickEdit,
  type QueueEdit,
} from "./QuickEditDialog";
import { DraftReviewDialog } from "./ReviewCard";
import { DeleteDraftDialog } from "./DeleteDraftDialog";
import { deleteBlocker, issue, issueHint, type Row } from "./queueModel";
import { SpecialDialog } from "./SpecialDialog";
import { DraftBatchDialog, type DraftBatch } from "./DraftBatchDialog";
import { EpisodeGroupDialog } from "./EpisodeGroupDialog";
import { ReviewPublishDialog } from "./ReviewPublishDialog";
import { QueueSkeleton, QueueTable } from "./QueueTable";
import {
  useImportSummary,
  useIntakeQueue,
  tabs,
  stageTabs,
} from "./useIntakeQueue";
import "./intake-theme.css";

import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Card,
  Divider,
  Field,
  GlassSurface,
  Icon,
  Modal,
  PageHeader,
  PageLayout,
  Pagination,
  Popover,
  SearchField,
  Segmented,
  Select,
  Skeleton,
} from "@video-x/glass-ui";
import { BatchRecords } from "./BatchRecords";

type IntakeProps = {
  path: string;
  editorId: string;
  overview: ReturnType<typeof useImportSummary>;
  categories: Schemas["Category"][];
  toMedia: (id: string) => void;
};

type ScopeActions = { pickFiles: () => void };

export function Intake({ path, editorId, overview, ...props }: IntakeProps) {
  const view = intakeView(path);
  const storage = useStorage();
  const counts = useImportSummary(view.batchId);
  const scope = useRef<ScopeActions>(null);
  const inbox = storage.data?.inbox;
  const inboxLocation = [storage.data?.volume, inbox]
    .filter(Boolean)
    .join(" / ");
  const fileAction = view.batchId
    ? "继续添加文件"
    : inbox
      ? `从 ${inbox.split("/").at(-1)} 选择文件`
      : "";
  const allowPicker =
    view.start ||
    (!!view.batchId && !view.historyView && counts.data?.canAppend);
  const fileActionVariant = view.start ? "secondary" : "primary";
  return (
    <section className={editorId ? undefined : "ig-page glass-ui-controls"}>
      <PageLayout
        header={
          !editorId && (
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
                !allowPicker ? undefined : storage.isPending ? (
                  <div className="queue-file-placeholder" aria-hidden="true">
                    <Skeleton rows={1} />
                  </div>
                ) : inbox ? (
                  <Button
                    variant={fileActionVariant}
                    icon={<Icon name="folder" size={16} />}
                    title={fileAction}
                    onClick={() => scope.current?.pickFiles()}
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
          )
        }
        filters={
          !editorId && (
            <BatchNavigation
              view={view}
              counts={counts.data}
              remaining={overview.data?.remaining}
              notice={
                view.start && history.state?.ended ? "未完成的录入已保留。" : ""
              }
            />
          )
        }
      >
        {/* Keep the range control mounted. Filters, selection and dialogs belong to one route. */}
        <IntakeScope
          {...props}
          key={path}
          ref={scope}
          view={view}
          editorId={editorId}
          overview={overview}
          storage={storage}
          counts={counts}
        />
      </PageLayout>
    </section>
  );
}

function IntakeScope({
  ref,
  view,
  editorId,
  overview,
  storage,
  counts,
  categories,
  toMedia,
}: Omit<IntakeProps, "path"> & {
  ref: Ref<ScopeActions>;
  view: ReturnType<typeof intakeView>;
  storage: ReturnType<typeof useStorage>;
  counts: ReturnType<typeof useImportSummary>;
}) {
  const inbox = storage.data?.inbox;
  const saved = history.state?.intakeFilters;
  const cache = useQueryClient(),
    [status, filter] = useState<keyof typeof tabs>(saved?.status ?? "all"),
    [stage, setStage] = useState<keyof typeof stageTabs>(saved?.stage ?? "all"),
    [page, setPage] = useState<number>(saved?.page ?? 1),
    [q, setQ] = useState<string>(saved?.q ?? ""),
    [searchInput, setSearchInput] = useState<string>(saved?.q ?? "");
  const [quick, setQuick] = useState<QueueEdit | null>(null);
  const quickEdit: QuickEdit = (row, target) => setQuick({ row, target });
  const [reviewRow, setReviewRow] = useState<Row | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState<string>(
      history.state?.added ? "所选文件已加入录入队列。" : "",
    );
  const editor = useQuery({
    queryKey: ["intake", "draft", editorId],
    enabled: !!editorId,
    refetchInterval: (q) => (fetching(q.state.data?.lookup) ? 900 : false),
    queryFn: () =>
      unwrap(
        api.GET("/api/imports/{id}", { params: { path: { id: editorId } } }),
      ),
  });

  const [picker, setPicker] = useState<"inbox" | Row[] | null>(null);

  useImperativeHandle(ref, () => ({ pickFiles: () => setPicker("inbox") }), []);
  const categoryFieldId = useId();
  const [categoryRows, setCategoryRows] = useState<Row[] | null>(null),
    [bulkCategory, setBulkCategory] = useState("");
  const [binding, bindRow] = useState<Row | null>(null),
    [lookupId, showLookup] = useState(""),
    [batchLookup, setBatchLookup] = useState<Row[] | null>(null);
  const [selection, select] = useState<Row[]>([]);
  const [linkEdits, setLinkEdits] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<Row[] | null>(null);
  function askDelete(rows: Row[]) {
    setError("");
    setNotice("");
    setDeleting(rows);
  }
  function confirmDelete(rows: Row[]) {
    void perform(
      async () => {
        const members = rows.map(({ id, revision }) => ({ id, revision }));
        await unwrap(api.POST("/api/imports/delete", { body: { members } }));
        if (rows.some((row) => row.editionTarget))
          void cache.invalidateQueries({ queryKey: ["editor"] });
        const removed = new Set(rows.map((row) => row.id));
        select((old) => old.filter((row) => !removed.has(row.id)));
        setLinkEdits((old) =>
          Object.fromEntries(
            Object.entries(old).filter(([id]) => !removed.has(id)),
          ),
        );
        setDeleting(null);
        void cache.invalidateQueries({ queryKey: ["storage"] });
      },
      "已删除 " + rows.length + " 条草稿，原视频已保留。",
    );
  }
  const [special, setSpecial] = useState<Row[] | null>(null);
  const [draftBatch, setDraftBatch] = useState<DraftBatch | null>(null);
  function openBatchAction(kind: DraftBatch["kind"]) {
    setNotice("");
    setError("");
    setDraftBatch({ kind, rows: [...selection] });
  }
  const [group, setGroup] = useState<Row[] | null>(null);
  const [batch, setBatch] = useState<"review" | "publish" | null>(null);
  const [batchRows, setBatchRows] = useState<Row[]>([]);
  const [publishLookup, setPublishLookup] = useState<AbortController | null>(
    null,
  );
  const { queue, data, placeholderRows } = useIntakeQueue(
    view.scope,
    !!counts.data?.active,
    page,
    stage,
    status,
    q,
  );
  useEffect(() => {
    if (!view.scope || editorId || location.hash.startsWith("#draft/")) return;
    history.replaceState(
      {
        ...history.state,
        added: undefined,
        ended: undefined,
        intakeFilters: { page, q, stage, status },
      },
      "",
    );
    const rememberScroll = () =>
      history.replaceState(
        { ...history.state, queueScroll: window.scrollY },
        "",
      );
    window.addEventListener("pagehide", rememberScroll);
    return () => window.removeEventListener("pagehide", rememberScroll);
  }, [view.scope, editorId, page, q, stage, status]);
  useEffect(() => {
    if (!data || editorId || location.hash.startsWith("#draft/")) return;
    if (!data.items.length && page > 1 && !data.scanning)
      setPage(Math.max(1, Math.ceil(data.total / data.pageSize)));
    const { queueScroll, queueFocus } = history.state ?? {};
    if (queueScroll != null) {
      const button = document.querySelector<HTMLElement>(
        '[data-draft-edit="' + CSS.escape(queueFocus) + '"]',
      );
      button?.focus({ preventScroll: true });
      window.scrollTo(0, queueScroll);
      history.replaceState(
        { ...history.state, queueScroll: undefined, queueFocus: undefined },
        "",
      );
    }
  }, [data, editorId, page]);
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
      setReviewRow(null);
    } else if (kind === "publish") {
      void preparePublish([row]);
    } else setReviewRow(row);
  }
  async function perform(call: () => Promise<unknown>, message: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await call();
      setReviewRow(null);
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
      setReviewRow(null);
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
  async function groupMembers(id: string, signal?: AbortSignal) {
    const { items } = await unwrap(
      api.GET("/api/imports", {
        signal,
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
    setError("");
    setBatch("publish");
    const ids = [
      ...new Set(rows.flatMap((r) => (r.group ? [r.group.id] : []))),
    ];
    if (!ids.length) {
      setBatchRows(rows);
      return;
    }
    // Keep the queue trigger mounted while the dialog loads the complete groups.
    const request = new AbortController();
    setPublishLookup(request);
    setBatchRows([]);
    try {
      const groups = await Promise.all(
        ids.map((id) => groupMembers(id, request.signal)),
      );
      if (request.signal.aborted) return;
      setBatchRows([
        ...rows.filter((r) => !r.group),
        ...groups.flat().filter((r) => !r.publishedMediaId),
      ]);
    } catch (e) {
      if (request.signal.aborted) return;
      setError((e as Error).message);
      setBatch(null);
    } finally {
      if (!request.signal.aborted) setPublishLookup(null);
    }
  }
  function closeBatch() {
    publishLookup?.abort();
    setPublishLookup(null);
    setBatch(null);
    setError("");
  }
  function ungroup(id: string) {
    Modal.confirm({
      title: "解除分集容器？",
      content: "将解除整个未发布的分集容器，各集草稿和文件都会保留。",
      cancelText: "取消",
      okText: "解除分组",
      danger: true,
      onOk: () =>
        perform(async () => {
          await unwrap(
            api.DELETE("/api/imports/groups/{id}", {
              params: { path: { id } },
            }),
          );
          select((old) => old.filter((x) => x.group?.id !== id));
        }, "已解除容器。"),
    });
  }
  function updateDraft(next: Row) {
    cache.setQueryData(["intake", "draft", next.id], next);
    select((old) =>
      old
        .map((r) => (r.id === next.id ? next : r))
        .filter((r) => !r.publishedMediaId),
    );
  }
  function updateQueueRow(next: Row) {
    updateDraft(next);
    setError("");
    if (batch === "review") {
      setBatchRows((old) => old.map((r) => (r.id === next.id ? next : r)));
    }
    setReviewRow((old) => (old?.id === next.id ? next : old));
    cache.setQueriesData<Schemas["ImportQueue"]>(
      { queryKey: ["intake", "queue"] },
      (previous) =>
        previous && {
          ...previous,
          items: previous.items.map((r) => (r.id === next.id ? next : r)),
        },
    );
    void cache.invalidateQueries({ queryKey: ["intake"] });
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
          <RequestError error={editor.error} />
          <div className="glass-actions">
            <Button variant="ghost" onClick={() => returnFromDraft()}>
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
        hasInbox={!!storage.data?.inbox}
        categories={categories}
        back={() => returnFromDraft(editor.data?.batchId)}
      />
    ) : (
      <EditorSkeleton label="正在读取草稿" previewTitle="草稿概览" />
    );
  }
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
  const partialGroup = selection.some(
    ({ group }) =>
      group &&
      selection.filter((r) => r.group?.id === group.id).length <
        (group.total ?? 2),
  );
  const groupReason =
    busyReason ??
    ((selection.length < 2 && "请至少选择两条草稿。") ||
      (hasUnbound && "请先绑定所选草稿的文件。") ||
      (selection.length > 100 && "一个分集容器最多选择 100 条。") ||
      (selection.some((row) => row.special?.id !== selection[0]?.special?.id) &&
        "请选择同一特辑中的草稿，或全部选择普通草稿。") ||
      (selection.some((row) => row.editionTarget) &&
        "追加版本草稿不能创建分集容器。") ||
      (selection.some((row) => fetching(row.lookup) || moveActive(row)) &&
        "请等待抓取或整理完成。") ||
      (selection.some((row) => row.group) && "有草稿已在分集容器中。") ||
      undefined);
  const specialReason =
    busyReason ??
    (selection.length > 200
      ? "一次最多选择 200 条草稿。"
      : partialGroup
        ? "请在容器行选择整组分集。"
        : selection.some((r) => r.editionTarget)
          ? "请移除追加版本草稿。"
          : selection.some(moveActive)
            ? "请等待整理完成。"
            : selection.some((r) => fetching(r.lookup))
              ? "请等待抓取完成。"
              : undefined);
  const moreActions = [
    {
      label: "创建分集容器",
      icon: "layers",
      reason: groupReason,
      run: () => setGroup([...selection]),
    },
    {
      label: "加入特辑",
      icon: "bookmark",
      reason: specialReason,
      run: () => setSpecial([...selection]),
    },
    {
      label: "批量生成编号",
      icon: "tag",
      reason: undefined,
      run: () => openBatchAction("identifier"),
    },
    {
      label: "批量补发行日期",
      icon: "calendar",
      reason: undefined,
      run: () => openBatchAction("date"),
    },
    {
      label: "批量添加演员",
      icon: "users",
      reason: undefined,
      run: () => openBatchAction("actors"),
    },
    {
      label: "批量设置中文支持",
      icon: "globe",
      reason: undefined,
      run: () => openBatchAction("chinese"),
    },
    {
      label: "批量生成剧照",
      icon: "filmGrid",
      reason: undefined,
      run: () => openBatchAction("stills"),
    },
    {
      label: "批量设置封面",
      icon: "landscape",
      reason: undefined,
      run: () => openBatchAction("covers"),
    },
  ] as const;
  const lookupReason =
    busyReason ??
    (selection.some((row) => linkEdits[row.id] !== undefined)
      ? "请先保存或取消所选草稿的链接修改。"
      : selection.some((row) => fetching(row.lookup))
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
  const emptyPrompt = !q && status === "all" && stage === "all";
  const waitingForRows = !data || data.scanning;
  function added(id: string) {
    setPicker(null);
    if (id !== view.batchId) {
      goToIntake("batch/" + id, { added: true });
      return;
    }
    setNotice("所选文件已加入录入队列。");
    setError("");
    filter("all");
    setStage("all");
    setQ("");
    setSearchInput("");
    setPage(1);
  }
  return (
    <>
      {view.scope && (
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
          {!view.historyView && (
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
          )}
        </div>
      )}
      {(counts.error || overview.error) && (
        <div>
          <RequestError error={counts.error || overview.error} />
          <Button
            onClick={() =>
              void cache.invalidateQueries({
                queryKey: ["intake", "counts"],
              })
            }
          >
            重试统计
          </Button>
        </div>
      )}
      {view.start ? (
        <>
          <RequestError error={storage.error} />
          <IntakeStart
            summary={overview.data}
            pick={() => setPicker("inbox")}
            inbox={inbox}
            loading={storage.isPending}
          />
        </>
      ) : !view.scope ? (
        <BatchDirectory view={view} />
      ) : (
        <div className="queue-content">
          {selection.length > 0 && (
            <GlassSurface
              className="queue-batch"
              material="mist"
              tintOpacity={42}
              role="group"
              aria-label="批量操作"
            >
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
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Icon name="trash" size={16} />}
                  disabledReason={
                    busyReason ?? deleteBlocker(selection, partialGroup)
                  }
                  onClick={() => askDelete([...selection])}
                >
                  删除所选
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
                <Popover
                  label="更多批量操作"
                  shiftY
                  trigger={
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Icon name="dots" size={16} />}
                      disabled={busy}
                    >
                      更多
                    </Button>
                  }
                >
                  {(dismiss) => (
                    <div className="queue-more">
                      {moreActions.map(({ label, icon, reason, run }) => (
                        <Button
                          key={label}
                          variant="ghost"
                          icon={<Icon name={icon} size={16} />}
                          disabledReason={reason}
                          onClick={() => {
                            dismiss();
                            setError("");
                            run();
                          }}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  )}
                </Popover>
              </div>
              <div role="group" aria-label="核对与发布">
                <Button
                  variant="ghost"
                  size="sm"
                  disabledReason={reviewReason}
                  onClick={() => {
                    setError("");
                    setBatchRows(selection.filter((row) => !row.reviewed));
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
            </GlassSurface>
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
          <RequestError
            error={
              queue.error ||
              storage.error ||
              (!reviewRow && !batch && !deleting && error)
            }
          />
          {queue.isError && (
            <Button onClick={() => void queue.refetch()}>重新加载</Button>
          )}
          {notice && <Alert tone="success">{notice}</Alert>}
          {data?.items.length ? (
            view.historyView ? (
              <BatchRecords rows={data.items} toMedia={toMedia} />
            ) : (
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
                askDelete={askDelete}
                perform={perform}
                bindRow={bindRow}
                showLookup={showLookup}
                setPicker={setPicker}
                quickEdit={quickEdit}
                updateTitle={updateQueueRow}
                updateCategory={updateCategory}
                linkEdits={linkEdits}
                setLinkEdits={setLinkEdits}
              />
            )
          ) : queue.isError ? null : waitingForRows ? (
            view.historyView ? (
              <Card>
                <Skeleton rows={5} />
              </Card>
            ) : (
              <QueueSkeleton rows={placeholderRows} />
            )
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
                  {emptyPrompt
                    ? view.drafts
                      ? "没有未完成的录入"
                      : "此批次没有可显示的记录"
                    : "没有符合条件的记录"}
                </h2>
                {emptyPrompt ? (
                  <Button onClick={() => goToIntake("")}>开始新录入</Button>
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
      )}
      {deleting && (
        <DeleteDraftDialog
          rows={deleting}
          busy={busy}
          error={error}
          close={() => {
            setDeleting(null);
            setError("");
          }}
          confirm={() => confirmDelete(deleting)}
        />
      )}
      {draftBatch && (
        <DraftBatchDialog
          {...draftBatch}
          categories={categories}
          update={updateDraft}
          close={() => setDraftBatch(null)}
        />
      )}
      {special && (
        <SpecialDialog
          initial={special}
          categories={categories}
          busy={busy}
          error={error}
          perform={perform}
          saved={() => select([])}
          close={() => setSpecial(null)}
        />
      )}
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
        <FormDialog
          width={480}
          className="intake-action-dialog"
          title={"设置主分类 · " + categoryRows.length + " 条草稿"}
          description="修改主分类后，涉及的草稿需要重新核对。"
          footer={
            <div className="glass-actions">
              <Button onClick={() => setCategoryRows(null)} disabled={busy}>
                取消
              </Button>
              <Button
                type="submit"
                form={categoryFieldId + "-form"}
                variant="primary"
                loading={busy}
                disabled={!bulkCategory}
              >
                应用分类
              </Button>
            </div>
          }
          close={() => !busy && setCategoryRows(null)}
        >
          <form
            id={categoryFieldId + "-form"}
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
                    (old) => old?.filter((item) => item.id !== row.id) ?? null,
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
            <RequestError error={error} />
          </form>
        </FormDialog>
      )}
      {binding && (
        <FormDialog
          title={"绑定文件 · " + binding.fields.title}
          close={() => bindRow(null)}
        >
          <div className="intake-form">
            <BindForm row={binding} changed={() => bindRow(null)} />
          </div>
        </FormDialog>
      )}

      {batchLookup && (
        <LookupForm
          dialog
          rows={batchLookup}
          finish={() => setBatchLookup(null)}
        />
      )}
      {picker === "inbox" && (
        <StoragePicker
          batchId={view.batchId}
          onAdded={added}
          close={() => setPicker(null)}
          finished={() => setPicker(null)}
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
          update={updateQueueRow}
          batchRows={batchRows}
          setBatchRows={setBatchRows}
          select={select}
          busy={busy}
          error={error}
          perform={perform}
          loadingGroups={!!publishLookup}
          close={closeBatch}
          quickEdit={quickEdit}
          edit={(r) => open(r, "edit")}
          showLookup={showLookup}
        />
      )}
      {reviewRow && (
        <DraftReviewDialog
          row={reviewRow}
          busy={busy}
          error={error}
          close={close}
          quickEdit={quickEdit}
          edit={() => open(reviewRow, "edit")}
          confirm={() =>
            void perform(
              () =>
                unwrap(
                  api.POST("/api/imports/{id}/review", {
                    params: { path: { id: reviewRow.id } },
                    body: { expectedRevision: reviewRow.revision },
                  }),
                ),
              "已人工确认，可以手动发布。",
            )
          }
        />
      )}
      {lookupId && (
        <QueueSource
          id={lookupId}
          close={() => showLookup("")}
          changed={updateQueueRow}
        />
      )}
      {quick && (
        <QuickEditDialog
          {...quick}
          categories={categories}
          update={updateQueueRow}
          close={() => {
            setQuick(null);
            // A resolved warning disappears with its button. Return to the next
            // correction, the reviewed card, or the same queue row.
            if (!quick.target) return;
            requestAnimationFrame(() => {
              if (document.activeElement !== document.body) return;
              const id = CSS.escape(quick.row.id);
              const next =
                document.querySelector<HTMLElement>(
                  ".review-issues button:enabled",
                ) ??
                document.getElementById("review-" + quick.row.id) ??
                document.querySelector<HTMLElement>(
                  '[data-draft-quick="' + id + '"]',
                );
              next?.focus({ preventScroll: true });
            });
          }}
        />
      )}
    </>
  );
}
