import {
  type ReactNode,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Tag,
  Button,
  Checkbox,
  Table,
  Tooltip,
  Icon,
  Select,
  Skeleton,
} from "@video-x/glass-ui";
import type { QuickEdit } from "./QuickEditDialog";
import { corrections, correctionLabels, reviewIssues } from "./ReviewIssues";
import { DraftTitle } from "./DraftTitle";
import { IntakeCover } from "./ReviewCard";
import { moveActive } from "../storage/StoragePicker";
import {
  DraftCoverage,
  FieldPreview,
  draftNames,
  saveJavdbUrl,
} from "./SourceReview";
import {
  batchBlocker,
  episodeLabel,
  issue,
  issueLabels,
  poster,
  type Row,
  type Perform,
} from "./queueModel";
import { QueueActions } from "./QueueActions";
import { QueueTarget } from "./QueueTarget";
import { QueueSourceCell } from "./QueueSourceCell";
import "./queue-table.css";

const columns = [
  { key: "selection", width: 34, fixed: "left", align: "center" },
  { key: "identity", title: "作品与文件", width: 195, fixed: "left" },
  { key: "draft", title: "基本资料", width: 147 },
  { key: "source", title: "资料来源", width: 82 },
  { key: "review", title: "资料核对", width: 165 },
  { key: "target", title: "整理目标", width: 148 },
  { key: "status", title: "状态", width: 93, align: "center" },
  {
    key: "actions",
    title: "草稿操作",
    width: 140,
    fixed: "right",
    align: "center",
  },
] as const;
type QueueRecord = {
  key: string;
  kind: "group" | "draft" | "child" | "detail";
  selected?: boolean;
  cells: Partial<Record<(typeof columns)[number]["key"], ReactNode>>;
};
const tableWidth = columns.reduce((total, column) => total + column.width, 0);

const skeletonCells = {
  selection: (
    <div className="queue-skeleton-check">
      <Skeleton rows={1} />
    </div>
  ),
  identity: (
    <div className="queue-skeleton-title">
      <Skeleton rows={1} />
      <Skeleton rows={2} />
    </div>
  ),
  draft: <Skeleton rows={2} />,
  source: <Skeleton rows={2} />,
  review: <Skeleton rows={2} />,
  status: (
    <div className="queue-skeleton-status">
      <Skeleton rows={1} />
    </div>
  ),
  target: <Skeleton rows={2} />,
  actions: (
    <div className="queue-skeleton-actions">
      <Skeleton rows={4} />
    </div>
  ),
};

export function QueueSkeleton({ rows }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="正在加载录入队列"
      className="queue-list queue-skeleton"
    >
      <div aria-hidden="true" inert>
        <Table
          label="录入草稿表格"
          rowClassName={() => "queue-row"}
          minWidth={tableWidth}
          rows={Array.from({ length: rows || 5 }, (_, key) => ({ key }))}
          rowKey={(row) => String(row.key)}
          columns={columns.map((column) => ({
            align: "left" as const,
            ...column,
            title:
              column.key === "selection"
                ? skeletonCells.selection
                : column.title,
            render: () => skeletonCells[column.key],
          }))}
        />
      </div>
    </div>
  );
}

type TableProps = {
  linkEdits: Record<string, string>;
  setLinkEdits: Dispatch<SetStateAction<Record<string, string>>>;
  hasInbox: boolean;
  data: Schemas["ImportQueue"];
  count: number;
  categories: Schemas["Category"][];
  busy: boolean;
  selection: Row[];
  select: Dispatch<SetStateAction<Row[]>>;
  selectGroup: (id: string) => Promise<void>;
  adjust: (id: string) => Promise<void>;
  ungroup: (id: string) => void;
  toMedia: (id: string) => void;
  askDelete: (rows: Row[]) => void;
  open: (r: Row, k: "edit" | "review" | "publish") => void;
  perform: Perform;
  bindRow: (r: Row) => void;
  showLookup: (id: string) => void;
  setPicker: (r: Row[]) => void;
  quickEdit: QuickEdit;
  updateTitle: (next: Row) => void;
  updateCategory: (r: Row, id: string) => Promise<void>;
};
export function QueueTable({
  linkEdits,
  setLinkEdits,
  hasInbox,
  data,
  count,
  categories,
  busy,
  selection,
  select,
  selectGroup,
  adjust,
  ungroup,
  toMedia,
  open,
  askDelete,
  perform,
  bindRow,
  showLookup,
  setPicker,
  quickEdit,
  updateTitle,
  updateCategory,
}: TableProps) {
  const selectable = data.items.filter((r) => !r.publishedMediaId);
  const [hiddenGroups, hideGroups] = useState<string[]>([]);
  const [expanded, expand] = useState<string[]>([]),
    [previewAll, setPreviewAll] = useState(false);
  const ordered: { r: Row; groupHeader: boolean }[] = [];
  const busyReason = busy ? "正在处理，请稍候。" : undefined;
  function editLink(row: Row, value?: string) {
    setLinkEdits((previous) => {
      const next = { ...previous };
      if (value === undefined || value === (row.javdbUrl ?? ""))
        delete next[row.id];
      else next[row.id] = value;
      return next;
    });
  }
  function saveLink(row: Row, close: () => void) {
    const value = linkEdits[row.id];
    if (value === undefined || busy) return;
    void perform(
      async () => {
        const saved = await saveJavdbUrl(row, value);
        select((current) =>
          current.map((item) => (item.id === row.id ? saved : item)),
        );
        editLink(row);
        close();
      },
      value.trim()
        ? "JavDB 链接已保存，抓取时会优先使用。"
        : "已清除 JavDB 链接。",
    );
  }
  const grouped = new Set<string>();
  for (const r of data.items) {
    if (!r.group) {
      ordered.push({ r, groupHeader: false });
      continue;
    }
    const id = r.group.id;
    if (grouped.has(id)) continue;
    grouped.add(id);
    const members = data.items
      .filter((x) => x.group?.id === id)
      .sort((a, b) => a.group!.position - b.group!.position);
    members.forEach((member, i) =>
      ordered.push({ r: member, groupHeader: i === 0 }),
    );
  }
  const selectPage = (
    <Checkbox
      label={null}
      aria-label="选择当前页可操作草稿"
      checked={
        !!selectable.length &&
        selectable.every((r) => selection.some((x) => x.id === r.id))
      }
      disabled={!selectable.length || busy}
      onCheckedChange={(checked) => {
        select((old) => [
          ...old.filter((x) => !selectable.some((y) => y.id === x.id)),
          ...(checked ? selectable : []),
        ]);
      }}
    />
  );
  const rows: QueueRecord[] = [];
  for (const { r, groupHeader } of ordered) {
    const chosen = selection.some((x) => x.id === r.id),
      peek = previewAll !== expanded.includes(r.id);
    const problem = issue(r),
      g = r.group,
      published = !!r.publishedMediaId;
    const correction = batchBlocker(r) ? undefined : reviewIssues(r)[0];
    const stage = published ? "已发布" : r.reviewed ? "已确认" : "待核对";
    const hasTargetAction =
      hasInbox && !published && r.availability === "present" && !moveActive(r);
    const identifier =
      r.fields.identifier !== r.fields.title ? r.fields.identifier : null;
    const actors = draftNames(r, "actors").join("、");
    const filename = r.relativePath?.split("/").at(-1) || "待绑定文件";
    const chooseTarget = hasTargetAction ? () => setPicker([r]) : undefined;
    const context = [
      g && episodeLabel(g),
      r.special && "特辑 · " + r.special.title,
    ]
      .filter(Boolean)
      .join(" · ");
    const edit = () =>
      published ? toMedia(r.publishedMediaId!) : open(r, "edit");
    if (groupHeader && g) {
      rows.push({
        key: "group-" + g.id,
        kind: "group",
        cells: {
          identity: (
            <div className="ig-group-line">
              <Button
                size="sm"
                aria-label={
                  (hiddenGroups.includes(g.id) ? "展开" : "收起") + g.title
                }
                aria-expanded={!hiddenGroups.includes(g.id)}
                icon={
                  <span aria-hidden="true">
                    {hiddenGroups.includes(g.id) ? "▸" : "▾"}
                  </span>
                }
                onClick={() =>
                  hideGroups((prev) =>
                    prev.includes(g.id)
                      ? prev.filter((x) => x !== g.id)
                      : [...prev, g.id],
                  )
                }
              />
              <div>
                <strong>{g.title}</strong> <Tag>分集容器</Tag>
              </div>
            </div>
          ),
          actions: (
            <>
              {!published && (
                <div className="queue-actions queue-group-actions">
                  <Button
                    aria-label="选择整组"
                    icon={<Icon name="check" size={16} />}
                    size="sm"
                    tooltipSide="left"
                    disabledReason={busyReason}
                    onClick={() => void selectGroup(g.id)}
                  />
                  <Button
                    aria-label="调整分集"
                    icon={<Icon name="layers" size={16} />}
                    size="sm"
                    tooltipSide="left"
                    disabledReason={busyReason}
                    onClick={() => void adjust(g.id)}
                  />
                  <Button
                    aria-label="解除分组"
                    icon={<Icon name="close" size={16} />}
                    size="sm"
                    tooltipSide="left"
                    disabledReason={busyReason}
                    onClick={() => ungroup(g.id)}
                  />
                </div>
              )}
            </>
          ),
        },
      });
    }
    if (g && hiddenGroups.includes(g.id)) continue;
    rows.push({
      key: r.id,
      kind: g ? "child" : "draft",
      selected: chosen,
      cells: {
        selection: (
          <Checkbox
            label={null}
            aria-label={"选择" + r.fields.title}
            checked={chosen}
            disabled={published || busy}
            onCheckedChange={(checked) => {
              select((old) =>
                checked
                  ? [...old.filter((x) => x.id !== r.id), r]
                  : old.filter((x) => x.id !== r.id),
              );
            }}
          />
        ),
        identity: (
          <div className="queue-identity">
            <IntakeCover row={r} />
            <div className="queue-pair">
              <DraftTitle
                row={r}
                edit={edit}
                busy={busy}
                update={updateTitle}
              />
              <Tooltip
                label={[identifier, r.relativePath || filename]
                  .filter(Boolean)
                  .join(" · ")}
              >
                <span tabIndex={0} className="queue-sub queue-file">
                  {identifier && (
                    <>
                      <span>
                        {r.localIdentifier && "本地编号 "}
                        {identifier}
                      </span>
                      <i>·</i>
                    </>
                  )}
                  <span className="queue-clip">{filename}</span>
                </span>
              </Tooltip>
              {context && (
                <Tooltip label={context}>
                  <span className="queue-context queue-clip" tabIndex={0}>
                    {context}
                  </span>
                </Tooltip>
              )}
            </div>
          </div>
        ),
        draft: (
          <div className="queue-pair queue-basic">
            <Select
              size="xs"
              variant="simple"
              borderless
              label={r.fields.title + "的分类"}
              value={r.fields.categoryId}
              disabled={published || busy}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              onValueChange={(id) => void updateCategory(r, id)}
            />
            <div className="queue-sub queue-file">
              <span>
                {r.fields.releaseDate || r.fields.releaseYear || "日期未填"}
              </span>
              <i>·</i>
              {actors ? (
                <Tooltip label={actors}>
                  <span tabIndex={0} className="queue-clip">
                    {actors}
                  </span>
                </Tooltip>
              ) : (
                <span className="queue-clip">演员未填</span>
              )}
            </div>
          </div>
        ),
        source: (
          <QueueSourceCell
            row={r}
            busy={busy}
            edit={linkEdits[r.id]}
            change={(value) => editLink(r, value)}
            save={(close) => saveLink(r, close)}
            open={() => showLookup(r.id)}
          />
        ),
        review: <DraftCoverage row={r} compact />,
        target: (
          <QueueTarget
            row={r}
            choose={chooseTarget}
            busyReason={busyReason}
            retry={() =>
              void perform(
                () =>
                  unwrap(
                    api.POST("/api/imports/{id}/publish", {
                      params: { path: { id: r.id } },
                      body: { expectedRevision: r.revision },
                    }),
                  ),
                "已提交重试。",
              )
            }
          />
        ),
        status: (
          <div className="queue-stage">
            {correction ? (
              <Button
                variant="link"
                size="xs"
                className="queue-fix"
                disabled={busy}
                aria-label={correctionLabels[correction.field]}
                tooltip={stage + " · " + corrections[correction.field]}
                onClick={() => quickEdit(r, correction)}
              >
                <Tag variant="status" tone="danger">
                  <Icon name="alert" size={13} />
                  {correctionLabels[correction.field]}
                </Tag>
              </Button>
            ) : (
              <Tag
                tone={published ? "accent" : r.reviewed ? "success" : "warning"}
                variant="status"
                dot
              >
                {stage}
              </Tag>
            )}
            {problem && !r.needsTarget && !published && (
              <small>{issueLabels[problem]}</small>
            )}
            {r.probeStatus === "failed" && (
              <Button
                variant="link"
                size="xs"
                disabledReason={busyReason}
                onClick={() =>
                  void perform(
                    () =>
                      unwrap(
                        api.POST("/api/imports/manual", {
                          body: { relativePath: r.relativePath },
                        }),
                      ),
                    "已重新检查文件，请核对探测结果。",
                  )
                }
              >
                重试探测
              </Button>
            )}
            {!published && r.availability === "unbound" && (
              <Button
                variant="link"
                size="xs"
                disabledReason={busyReason}
                onClick={() => bindRow(r)}
              >
                绑定文件
              </Button>
            )}
          </div>
        ),
        actions: (
          <QueueActions
            row={r}
            busyReason={busyReason}
            peek={peek}
            quickEdit={quickEdit}
            edit={edit}
            confirm={() => open(r, r.reviewed ? "publish" : "review")}
            remove={() => askDelete([r])}
            setTarget={chooseTarget}
            togglePreview={() =>
              expand((old) =>
                old.includes(r.id)
                  ? old.filter((x) => x !== r.id)
                  : [...old, r.id],
              )
            }
          />
        ),
      },
    });
    if (peek)
      rows.push({
        key: "detail-" + r.id,
        kind: "detail",
        cells: {
          selection: (
            <div className="ig-preview">
              <img src={poster(r)} alt={r.fields.title + "封面"} />
              <div>
                <FieldPreview row={r} />
                <div className="ig-meta">
                  <span>
                    演员：
                    {actors || "未填写"}
                  </span>
                  <span>分类：{r.categoryName}</span>
                  <span>
                    系列：
                    {[
                      ...r.series,
                      ...(r.fields.sourceNames?.series ?? []),
                    ].join("、") || "未关联"}
                  </span>
                </div>
                <p className="ig-muted">
                  {[
                    r.relativePath,
                    r.format?.toUpperCase(),
                    r.videoCodec,
                    r.availability === "unbound"
                      ? "待绑定文件"
                      : (Number(r.sizeBytes) / 1048576).toFixed(1) + " MiB",
                    r.durationMs != null
                      ? (r.durationMs / 1000).toFixed(1) + " 秒"
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {r.move?.source && r.move.source !== r.relativePath && (
                  <p className="ig-muted">原文件路径 · {r.move.source}</p>
                )}
                {r.fields.notes && <p>{r.fields.notes}</p>}
                {problem && <p className="ig-error">{issueLabels[problem]}</p>}
              </div>
              <Button variant="ghost" size="sm" onClick={edit}>
                {published ? "打开作品" : "完整编辑"}
              </Button>
            </div>
          ),
        },
      });
  }
  return (
    <div className="queue-list">
      <Table<QueueRecord>
        label="录入草稿表格"
        minWidth={tableWidth}
        rows={rows}
        rowKey={(row) => row.key}
        rowClassName={(row) =>
          row.kind === "draft"
            ? "queue-row"
            : row.kind === "child"
              ? "queue-row ig-child"
              : "ig-" + row.kind
        }
        isRowSelected={(row) => !!row.selected}
        columns={columns.map((column) => ({
          align: "left" as const,
          ...column,
          title: column.key === "selection" ? selectPage : column.title,
          colSpan: (row) =>
            row.kind === "detail"
              ? column.key === "selection"
                ? columns.length
                : 0
              : 1,
          render: (row) => row.cells[column.key],
        }))}
      />
      <div className="ig-bottom">
        <span>
          {data.total} 条符合条件 · 共 {count} 条记录
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setPreviewAll(!previewAll);
            expand([]);
          }}
        >
          {previewAll ? "收起所有行内预览" : "展开所有行内预览"}
        </Button>
      </div>
    </div>
  );
}
