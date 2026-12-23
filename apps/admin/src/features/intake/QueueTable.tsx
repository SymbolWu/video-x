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
  Input,
} from "@video-x/glass-ui";
import { IntakeCover } from "./ReviewCard";
import { MoveStatus, moveActive } from "../storage/StoragePicker";
import {
  DraftCoverage,
  FieldPreview,
  lookupLabel,
  fetching,
  saveJavdbUrl,
} from "./SourceReview";
import {
  deleteBlocker,
  episodeLabel,
  issue,
  issueHint,
  issueLabels,
  poster,
  type Row,
  type Perform,
} from "./queueModel";

const columns = [
  { key: "selection", width: 40, fixed: "left", align: "center" },
  { key: "identity", title: "封面 / 作品 / 文件", width: 254, fixed: "left" },
  { key: "draft", title: "当前草稿", width: 142 },
  { key: "review", title: "资料核对", width: 286 },
  { key: "status", title: "状态", width: 100, align: "center" },
  { key: "target", title: "整理目标", width: 210 },
  {
    key: "actions",
    title: "草稿操作",
    width: 154,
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
      <Skeleton rows={3} />
    </div>
  ),
  draft: <Skeleton rows={3} />,
  review: <Skeleton rows={3} />,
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
    <div role="status" aria-label="正在加载录入队列" className="queue-skeleton">
      <div aria-hidden="true" inert>
        <Table
          label="录入草稿表格"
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
  function saveLink(row: Row) {
    const value = linkEdits[row.id];
    if (value === undefined || busy) return;
    void perform(
      async () => {
        const saved = await saveJavdbUrl(row, value);
        select((current) =>
          current.map((item) => (item.id === row.id ? saved : item)),
        );
        editLink(row);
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
    const stage = published ? "已发布" : r.reviewed ? "已确认" : "待核对";
    const hasTargetAction =
      hasInbox && !published && r.availability === "present" && !moveActive(r);
    const identifier =
      r.fields.identifier !== r.fields.title ? r.fields.identifier : null;
    const actors = [...r.actors, ...(r.fields.sourceNames?.actors ?? [])].join(
      "、",
    );
    const targetAction = hasTargetAction && (
      <Button
        variant="link"
        size="sm"
        icon={<Icon name="folder" size={14} />}
        onClick={() => setPicker([r])}
      >
        {r.move ? "更改目标" : "设整理目标"}
      </Button>
    );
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
                <div className="queue-draft-actions">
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
          <div className="ig-identity">
            <IntakeCover row={r} />
            <div className="ig-identity-copy">
              <Button
                variant="link"
                size="sm"
                onClick={edit}
                tooltip={
                  (published ? "打开作品 · " : "编辑草稿 · ") + r.fields.title
                }
              >
                <strong>{r.fields.title}</strong>
              </Button>
              {(g || identifier || r.special) && (
                <div className="ig-sub">
                  {g && <Tag>{episodeLabel(g)}</Tag>}
                  {r.special && <Tag>特辑 · {r.special.title}</Tag>}
                  {r.localIdentifier && "本地编号 "}
                  {identifier}
                </div>
              )}
              {r.relativePath ? (
                <Tooltip label={r.relativePath}>
                  <span tabIndex={0} className="ig-file">
                    {r.relativePath.split("/").at(-1)}
                  </span>
                </Tooltip>
              ) : (
                <span className="ig-file">待绑定文件</span>
              )}
            </div>
          </div>
        ),
        draft: (
          <div className="draft-glance">
            <Select
              size="xs"
              variant="simple"
              borderless
              label={r.fields.title + "的分类"}
              value={r.fields.categoryId}
              disabled={published || busy}
              options={categories.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
              onValueChange={(id) => void updateCategory(r, id)}
            />
            <small>
              <Icon name="calendar" size={14} />
              {r.fields.releaseDate || r.fields.releaseYear || "日期未填"}
            </small>
            <small>
              <Icon name="users" size={14} />
              {actors ? (
                <Tooltip label={actors}>
                  <span tabIndex={0}>{actors}</span>
                </Tooltip>
              ) : (
                "演员未填"
              )}
            </small>
          </div>
        ),
        review: (
          <div className="queue-cell queue-review">
            <div className="queue-review-head">
              <Tag tone={r.lookup?.state === "failed" ? "danger" : "neutral"}>
                {lookupLabel(r.lookup)}
              </Tag>
              {!published && (
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => showLookup(r.id)}
                  disabled={busy || linkEdits[r.id] !== undefined}
                >
                  {r.lookup?.candidate
                    ? "核对字段"
                    : r.lookup?.state === "choices"
                      ? "选择匹配影片"
                      : r.lookup?.state === "failed"
                        ? "查看失败原因"
                        : fetching(r.lookup)
                          ? "查看抓取进度"
                          : "抓取资料"}
                </Button>
              )}
            </div>
            {!published && !moveActive(r) && !fetching(r.lookup) && (
              <div className="queue-javdb-url">
                <Input
                  aria-label={r.fields.title + " 的 JavDB 链接"}
                  placeholder="粘贴 JavDB 详情页链接"
                  value={linkEdits[r.id] ?? r.javdbUrl ?? ""}
                  maxLength={420}
                  disabled={busy}
                  onChange={(event) => editLink(r, event.target.value)}
                  onPressEnter={(e) => {
                    e.preventDefault();
                    saveLink(r);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") editLink(r);
                  }}
                />
                {linkEdits[r.id] !== undefined && (
                  <>
                    <Button
                      size="sm"
                      variant="link"
                      disabled={busy}
                      onClick={() => saveLink(r)}
                    >
                      {linkEdits[r.id]?.trim() ? "保存" : "清除"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="取消修改链接"
                      disabled={busy}
                      icon={<Icon name="close" size={14} />}
                      onClick={() => editLink(r)}
                    />
                  </>
                )}
              </div>
            )}
            <DraftCoverage row={r} compact />
          </div>
        ),
        status: (
          <div className="queue-cell">
            <div className="queue-destination-meta">
              <Tag
                tone={published || r.reviewed ? "success" : "warning"}
                variant="status"
                dot
              >
                {stage}
              </Tag>
              {problem && !r.needsTarget && !published && (
                <small className="queue-issue">{issueLabels[problem]}</small>
              )}
            </div>
            <div className="queue-row-actions">
              {r.probeStatus === "failed" && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabledReason={busyReason}
                  onClick={() =>
                    void perform(
                      () =>
                        unwrap(
                          api.POST("/api/imports/manual", {
                            body: {
                              relativePath: r.relativePath,
                            },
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
                <Button variant="ghost" size="sm" onClick={() => bindRow(r)}>
                  绑定文件
                </Button>
              )}
            </div>
          </div>
        ),
        target: (
          <div className="queue-cell queue-target">
            {r.move ? (
              <MoveStatus row={r} action={targetAction} />
            ) : (
              <small className={r.needsTarget ? "queue-issue" : undefined}>
                {r.needsTarget
                  ? "待设整理目标"
                  : r.availability === "present"
                    ? "原文件位置"
                    : "—"}
              </small>
            )}
            <div className="queue-row-actions">
              {!r.move && targetAction}
              {r.move?.error && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabledReason={busyReason}
                  onClick={() =>
                    void perform(
                      () =>
                        unwrap(
                          api.POST("/api/imports/{id}/publish", {
                            params: { path: { id: r.id } },
                            body: {
                              expectedRevision: r.revision,
                            },
                          }),
                        ),
                      "已提交重试。",
                    )
                  }
                >
                  重试整理
                </Button>
              )}
            </div>
          </div>
        ),
        actions: (
          <div className="queue-draft-actions">
            <Button
              aria-label={peek ? "收起预览" : "行内预览"}
              icon={<Icon name={peek ? "eyeOff" : "eye"} size={16} />}
              size="sm"
              tooltipSide="left"
              aria-expanded={peek}
              onClick={() =>
                expand((old) =>
                  old.includes(r.id)
                    ? old.filter((x) => x !== r.id)
                    : [...old, r.id],
                )
              }
            />
            {published ? (
              <Button
                aria-label="打开作品"
                icon={<Icon name="upRight" size={16} />}
                size="sm"
                tooltipSide="left"
                onClick={edit}
              />
            ) : (
              <>
                <Button
                  aria-label={
                    r.reviewed ? (g ? "发布整个容器" : "手动发布") : "核对确认"
                  }
                  icon={
                    <Icon name={r.reviewed ? "upload" : "check"} size={16} />
                  }
                  size="sm"
                  disabledReason={
                    busyReason ?? (problem ? issueHint(problem) : undefined)
                  }
                  tooltipSide="left"
                  onClick={() => open(r, r.reviewed ? "publish" : "review")}
                />
                <Button
                  data-draft-edit={r.id}
                  aria-label="完整编辑"
                  icon={<Icon name="edit" size={16} />}
                  size="sm"
                  disabledReason={busyReason}
                  tooltipSide="left"
                  onClick={() => open(r, "edit")}
                />
                <Button
                  aria-label="删除草稿"
                  icon={<Icon name="trash" size={16} />}
                  size="sm"
                  disabledReason={busyReason ?? deleteBlocker([r], !!g)}
                  tooltipSide="left"
                  onClick={() => askDelete([r])}
                />
              </>
            )}
          </div>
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
    <>
      <Table<QueueRecord>
        label="录入草稿表格"
        minWidth={tableWidth}
        rows={rows}
        rowKey={(row) => row.key}
        rowClassName={(row) =>
          row.kind === "draft" ? undefined : "ig-" + row.kind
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
    </>
  );
}
