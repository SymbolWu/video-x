import { Fragment, useState, type Dispatch, type SetStateAction } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Badge,
  Button,
  Checkbox,
  Icon,
  IconButton,
  Select,
  useFixedColumns,
  type FixedColumnSide,
} from "@video-x/ui";
import { IntakeCover } from "./ReviewCard";
import { MoveStatus, moveActive } from "../storage/StoragePicker";
import {
  DraftCoverage,
  FieldPreview,
  lookupLabel,
  fetching,
} from "./SourceReview";
import {
  issue,
  issueHint,
  issueLabels,
  poster,
  type Row,
  type Perform,
} from "./queueModel";

const columns: readonly {
  label: string;
  width: number;
  fixed?: FixedColumnSide;
}[] = [
  { label: "", width: 40, fixed: "left" },
  { label: "封面 / 作品 / 文件", width: 232, fixed: "left" },
  { label: "当前草稿", width: 136 },
  { label: "资料核对", width: 315 },
  { label: "状态", width: 144 },
  { label: "整理目标", width: 265 },
  { label: "草稿操作", width: 104, fixed: "right" },
];
const tableWidth = columns.reduce((total, column) => total + column.width, 0);

type TableProps = {
  hasInbox: boolean;
  data?: Schemas["ImportQueue"];
  count: number;
  categories: Schemas["Category"][];
  busy: boolean;
  selection: Row[];
  select: Dispatch<SetStateAction<Row[]>>;
  selectGroup: (id: string) => Promise<void>;
  adjust: (id: string) => Promise<void>;
  ungroup: (id: string) => void;
  toMedia: (id: string) => void;
  open: (r: Row, k: "edit" | "review" | "publish") => void;
  perform: Perform;
  bindRow: (r: Row) => void;
  showLookup: (id: string) => void;
  setPicker: (r: Row[]) => void;
  updateCategory: (r: Row, id: string) => Promise<void>;
};
export function QueueTable({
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
  perform,
  bindRow,
  showLookup,
  setPicker,
  updateCategory,
}: TableProps) {
  const { tableRef, fixedCells } = useFixedColumns(columns);
  const selectable = (data?.items ?? []).filter((r) => !r.publishedMediaId);
  const [hiddenGroups, hideGroups] = useState<string[]>([]);
  const [expanded, expand] = useState<string[]>([]),
    [previewAll, setPreviewAll] = useState(false);
  const ordered: { r: Row; groupHeader: boolean }[] = [];
  const busyReason = busy ? "正在处理，请稍候。" : undefined;
  const grouped = new Set<string>();
  for (const r of data?.items ?? []) {
    if (!r.group) {
      ordered.push({ r, groupHeader: false });
      continue;
    }
    const id = r.group.id;
    if (grouped.has(id)) continue;
    grouped.add(id);
    const members = data!.items
      .filter((x) => x.group?.id === id)
      .sort((a, b) => a.group!.position - b.group!.position);
    members.forEach((member, i) =>
      ordered.push({ r: member, groupHeader: i === 0 }),
    );
  }
  return (
    <>
      <div
        className="ig-table-scroll vx-table-scroll"
        role="region"
        aria-label="录入草稿表格"
        tabIndex={0}
      >
        <table
          className="ig-table"
          ref={tableRef}
          style={{ minWidth: tableWidth }}
        >
          <colgroup>
            {columns.map(({ label, width }) => (
              <col key={label} style={{ width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" {...fixedCells[0]}>
                <Checkbox
                  aria-label="选择当前页可操作草稿"
                  checked={
                    !!selectable.length &&
                    selectable.every((r) =>
                      selection.some((x) => x.id === r.id),
                    )
                  }
                  disabled={!selectable.length || busy}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    select((old) => [
                      ...old.filter(
                        (x) => !selectable.some((y) => y.id === x.id),
                      ),
                      ...(checked ? selectable : []),
                    ]);
                  }}
                />
              </th>
              {columns.slice(1).map(({ label }, index) => (
                <th key={label} scope="col" {...fixedCells[index + 1]}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ordered.map(({ r, groupHeader }) => {
              const chosen = selection.some((x) => x.id === r.id),
                peek = previewAll !== expanded.includes(r.id);
              const problem = issue(r),
                g = r.group,
                published = !!r.publishedMediaId;
              const stage = published
                ? "已发布"
                : r.reviewed
                  ? "已确认"
                  : "待核对";
              const hasTargetAction =
                hasInbox &&
                !published &&
                r.availability === "present" &&
                !moveActive(r);
              const targetAction = hasTargetAction && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPicker([r])}
                >
                  {r.move ? "更改目标" : "设整理目标"}
                </Button>
              );
              const edit = () =>
                published ? toMedia(r.publishedMediaId!) : open(r, "edit");
              return (
                <Fragment key={r.id}>
                  {groupHeader && g && (
                    <tr className="ig-group">
                      <td {...fixedCells[0]} />
                      <td {...fixedCells[1]}>
                        <div className="ig-group-line">
                          <IconButton
                            size="sm"
                            label={
                              (hiddenGroups.includes(g.id) ? "展开" : "收起") +
                              g.title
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
                            <strong>{g.title}</strong> <Badge>分集容器</Badge>
                          </div>
                        </div>
                      </td>
                      <td colSpan={4} />
                      <td {...fixedCells[6]}>
                        {!published && (
                          <div className="queue-draft-actions">
                            <IconButton
                              label="选择整组"
                              icon={<Icon name="check" size={16} />}
                              size="sm"
                              tooltipSide="left"
                              disabledReason={busyReason}
                              onClick={() => void selectGroup(g.id)}
                            />
                            <IconButton
                              label="调整分集"
                              icon={<Icon name="layers" size={16} />}
                              size="sm"
                              tooltipSide="left"
                              disabledReason={busyReason}
                              onClick={() => void adjust(g.id)}
                            />
                            <IconButton
                              label="解除分组"
                              icon={<Icon name="close" size={16} />}
                              size="sm"
                              tooltipSide="left"
                              disabledReason={busyReason}
                              onClick={() => ungroup(g.id)}
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                  {(!g || !hiddenGroups.includes(g.id)) && (
                    <>
                      <tr
                        className={[
                          chosen ? "ig-selected" : "",
                          g ? "ig-child" : "",
                        ].join(" ")}
                      >
                        <td {...fixedCells[0]}>
                          <Checkbox
                            aria-label={"选择" + r.fields.title}
                            checked={chosen}
                            disabled={published || busy}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              select((old) =>
                                checked
                                  ? [...old.filter((x) => x.id !== r.id), r]
                                  : old.filter((x) => x.id !== r.id),
                              );
                            }}
                          />
                        </td>
                        <td {...fixedCells[1]}>
                          <div className="ig-identity">
                            <IntakeCover row={r} />
                            <div className="ig-identity-copy">
                              <Button
                                variant="link"
                                size="sm"
                                wrap
                                onClick={edit}
                              >
                                <strong>{r.fields.title}</strong>
                              </Button>
                              {g && (
                                <div className="ig-sub">
                                  <Badge>第 {g.position} 集</Badge>
                                </div>
                              )}
                              {r.fields.identifier && (
                                <div className="ig-sub">
                                  {r.fields.identifier}
                                </div>
                              )}
                              <div className="ig-file" title={r.relativePath}>
                                {r.relativePath.split("/").at(-1) ||
                                  "待绑定文件"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="draft-glance">
                          <Select
                            size="xs"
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
                            {r.fields.releaseDate ||
                              r.fields.releaseYear ||
                              "日期未填"}
                          </small>
                          <small>
                            {[
                              ...r.actors,
                              ...(r.fields.sourceNames?.actors ?? []),
                            ].join("、") || "演员未填"}
                          </small>
                        </td>
                        <td>
                          <div className="queue-cell">
                            <div className="queue-review-head">
                              <Badge
                                tone={
                                  r.lookup?.state === "failed"
                                    ? "danger"
                                    : "neutral"
                                }
                              >
                                {lookupLabel(r.lookup)}
                              </Badge>
                              {!published && (
                                <Button
                                  variant="link"
                                  size="sm"
                                  onClick={() => showLookup(r.id)}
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
                            <DraftCoverage row={r} />
                          </div>
                        </td>
                        <td>
                          <div className="queue-cell">
                            <div className="queue-destination-meta">
                              <Badge
                                tone={
                                  published || r.reviewed
                                    ? "success"
                                    : "warning"
                                }
                                dot
                              >
                                {stage}
                              </Badge>
                              {problem && !r.needsTarget && !published && (
                                <small className="queue-issue">
                                  {issueLabels[problem]}
                                </small>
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
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => bindRow(r)}
                                >
                                  绑定文件
                                </Button>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="queue-cell queue-target">
                            {r.move ? (
                              <MoveStatus row={r} action={targetAction} />
                            ) : (
                              <small
                                className={
                                  r.needsTarget ? "queue-issue" : undefined
                                }
                              >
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
                                          api.POST(
                                            "/api/imports/{id}/publish",
                                            {
                                              params: { path: { id: r.id } },
                                              body: {
                                                expectedRevision: r.revision,
                                              },
                                            },
                                          ),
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
                        </td>
                        <td {...fixedCells[6]}>
                          <div className="queue-draft-actions">
                            <IconButton
                              label={peek ? "收起预览" : "行内预览"}
                              icon={
                                <Icon
                                  name={peek ? "eyeOff" : "eye"}
                                  size={16}
                                />
                              }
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
                              <IconButton
                                label="打开作品"
                                icon={<Icon name="upRight" size={16} />}
                                size="sm"
                                tooltipSide="left"
                                onClick={edit}
                              />
                            ) : (
                              <>
                                <IconButton
                                  label={
                                    r.reviewed
                                      ? g
                                        ? "发布整个容器"
                                        : "手动发布"
                                      : "核对确认"
                                  }
                                  icon={
                                    <Icon
                                      name={r.reviewed ? "upload" : "check"}
                                      size={16}
                                    />
                                  }
                                  size="sm"
                                  disabledReason={
                                    busyReason ??
                                    (problem ? issueHint(problem) : undefined)
                                  }
                                  tooltipSide="left"
                                  onClick={() =>
                                    open(r, r.reviewed ? "publish" : "review")
                                  }
                                />
                                <IconButton
                                  label="完整编辑"
                                  icon={<Icon name="edit" size={16} />}
                                  size="sm"
                                  disabledReason={busyReason}
                                  tooltipSide="left"
                                  onClick={() => open(r, "edit")}
                                />
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {peek && (
                        <tr className="ig-detail">
                          <td colSpan={columns.length}>
                            <div className="ig-preview">
                              <img
                                src={poster(r)}
                                alt={r.fields.title + "封面"}
                              />
                              <div>
                                <FieldPreview row={r} />
                                <div className="ig-meta">
                                  <span>
                                    演员：
                                    {[
                                      ...r.actors,
                                      ...(r.fields.sourceNames?.actors ?? []),
                                    ].join("、") || "未填写"}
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
                                      : (Number(r.sizeBytes) / 1048576).toFixed(
                                          1,
                                        ) + " MiB",
                                    r.durationMs != null
                                      ? (r.durationMs / 1000).toFixed(1) + " 秒"
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                                {r.fields.notes && <p>{r.fields.notes}</p>}
                                {problem && (
                                  <p className="ig-error">
                                    {issueLabels[problem]}
                                  </p>
                                )}
                              </div>
                              <Button variant="ghost" size="sm" onClick={edit}>
                                {published ? "打开作品" : "完整编辑"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="ig-bottom">
        <span>
          {data?.total ?? 0} 条符合条件 · {count} 条草稿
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
