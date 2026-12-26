import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useState, type MouseEvent } from "react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Icon,
  SectionHeader,
  Tag,
  MediaArtwork,
} from "@video-x/glass-ui";
import { useRelationLabels } from "../film-editor/relationChoices";
import { ReviewIssues, reviewIssues } from "./ReviewIssues";
import type { QuickEdit } from "./QuickEditDialog";
import { FileLocations } from "./FileLocations";
import { moveDestination, moveStateLabel } from "../storage/StoragePicker";
import { DraftCoverage, draftNames } from "./SourceReview";
import {
  batchBlocker,
  episodeLabel,
  issue,
  issueLabels,
  type Row,
} from "./queueModel";
import "./draft-review.css";

export function IntakeCover({
  row,
  large = false,
}: {
  row: Row;
  large?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const draft = row.fields.posterId,
    source = row.publishedMediaId ? undefined : row.lookup?.candidate?.posterId;
  const ids = [...new Set([draft, source].filter((id): id is string => !!id))];
  if (!ids.length)
    return (
      <span className="queue-no-cover">
        <Icon size={16} name="film" />
        <small>缺封面</small>
      </span>
    );
  return (
    <>
      <Button
        variant="link"
        size="sm"
        className="queue-cover-trigger"
        tooltip="放大封面"
        onClick={() => setOpen(true)}
        aria-label={"放大" + row.fields.title + "的封面"}
        icon={
          <span className="queue-cover">
            {large ? (
              <MediaArtwork src={"/api/art/" + ids[0]} alt="" fit="contain" />
            ) : (
              <img src={"/api/art/" + ids[0]} alt="" />
            )}
            {!row.publishedMediaId && <small>{draft ? "草稿" : "候选"}</small>}
          </span>
        }
      />
      {open && (
        <FormDialog
          title={"封面预览 · " + row.fields.title}
          close={() => setOpen(false)}
        >
          <div className="cover-compare">
            {ids.map((id) => (
              <figure key={id}>
                <figcaption>
                  {row.publishedMediaId
                    ? "录入时的封面"
                    : id === draft
                      ? id === source
                        ? "草稿与来源封面"
                        : "当前草稿"
                      : "来源候选"}
                </figcaption>
                <img src={"/api/art/" + id} alt={row.fields.title + "封面"} />
              </figure>
            ))}
          </div>
        </FormDialog>
      )}
    </>
  );
}

function ReviewFiles({ row }: { row: Row }) {
  const { move, availability, relativePath, needsTarget } = row;
  const online = availability === "present";
  return (
    <Card ariaLabel="文件与整理目标">
      <FileLocations
        source={
          <>
            <span>{relativePath || "未绑定视频"}</span>
            <Tag variant="status" dot tone={online ? "success" : "warning"}>
              {online ? "在线" : availability === "unbound" ? "未绑定" : "离线"}
            </Tag>
          </>
        }
        target={
          move ? (
            <>
              <span>{moveDestination(move)}</span>
              <Tag
                variant="status"
                dot
                tone={move.state === "failed" ? "danger" : "neutral"}
              >
                {moveStateLabel(move)}
              </Tag>
            </>
          ) : (
            <span>{needsTarget ? "待设置" : "原文件位置"}</span>
          )
        }
      />
      {move?.error && <Alert tone="danger">{move.error}</Alert>}
    </Card>
  );
}

export function ReviewCard({
  row,
  edit,
  quickEdit,
  compare,
  studios,
  busy,
}: {
  row: Row;
  edit?: () => void;
  quickEdit?: QuickEdit;
  compare?: () => void;
  studios?: Record<string, string>;
  busy: boolean;
}) {
  const { fields, lookup } = row;
  const directors = draftNames(row, "directors");
  const problem = issue(row);
  return (
    <article className="draft-review" id={"review-" + row.id} tabIndex={-1}>
      <div className="draft-review-overview">
        <IntakeCover row={row} large />
        <div className="draft-review-heading">
          <SectionHeader
            title={fields.title}
            actions={
              edit && (
                <div className="glass-actions">
                  {quickEdit && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      disabledReason={batchBlocker(row)}
                      onClick={() => quickEdit(row)}
                    >
                      快捷编辑
                    </Button>
                  )}
                  <Button
                    size="sm"
                    icon={<Icon name="edit" size={14} />}
                    href={"#draft/" + row.id}
                    disabled={busy}
                    onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                      e.preventDefault();
                      edit();
                    }}
                  >
                    完整编辑
                  </Button>
                </div>
              )
            }
          />
          <div className="draft-review-meta">
            <Tag>{row.categoryName || "未分类"}</Tag>
            {row.special && <Tag>特辑 · {row.special.title}</Tag>}
            {fields.identifier !== fields.title && (
              <span>{fields.identifier || "编号未填写"}</span>
            )}
            <span>
              <Icon name="calendar" size={14} />
              {fields.releaseDate ?? fields.releaseYear ?? "发行日期未知"}
            </span>
          </div>
        </div>
        <Descriptions
          items={[
            {
              key: "actors",
              label: "演员",
              value: draftNames(row, "actors").join("、") || "无演员",
            },
            ...(directors.length
              ? [
                  {
                    key: "directors",
                    label: "导演",
                    value: directors.join("、"),
                  },
                ]
              : []),
            {
              key: "series",
              label: "系列",
              value: draftNames(row, "series").join("、") || "未关联系列",
            },
            {
              key: "studios",
              label: "片商",
              value: fields.studioIds?.length
                ? fields.studioIds
                    .map((id) => studios?.[id] || "已关联片商")
                    .join("、")
                : fields.sourceNames?.studios?.join("、") || "未关联片商",
            },
            {
              key: "summary",
              label: "简介",
              value: fields.summary || "暂无简介",
            },
          ]}
        />
      </div>
      <ReviewFiles row={row} />
      <section className="draft-review-fields" aria-label="资料核对">
        <SectionHeader
          title="资料核对"
          actions={
            lookup?.candidate &&
            compare && (
              <Button
                variant="link"
                size="sm"
                onClick={compare}
                disabled={busy}
              >
                核对来源字段
              </Button>
            )
          }
        />
        <DraftCoverage row={row} />
      </section>
      {problem && <Alert tone="warning">{issueLabels[problem]}</Alert>}
    </article>
  );
}

export function DraftReviewDialog({
  row,
  busy,
  blocked,
  dirty,
  error,
  close,
  confirm,
  edit,
  quickEdit,
}: {
  row: Row;
  busy: boolean;
  blocked?: string;
  dirty?: boolean;
  error?: string;
  close: () => void;
  confirm: () => void;
  edit?: () => void;
  quickEdit?: QuickEdit;
}) {
  const issues = reviewIssues(row);
  const studios = useRelationLabels("studios", row.fields.studioIds ?? []);
  return (
    <FormDialog
      title="核对当前草稿"
      close={close}
      footer={
        <div className="glass-actions">
          <Button variant="ghost" onClick={close} disabled={busy}>
            {edit ? "返回" : "返回编辑"}
          </Button>
          <Button
            variant="primary"
            icon={<Icon name="check" />}
            loading={busy}
            disabledReason={
              blocked ?? (issues.length ? "请先修正草稿资料。" : undefined)
            }
            onClick={confirm}
          >
            确认这份资料
          </Button>
        </div>
      }
    >
      {quickEdit && !!issues.length && (
        <ReviewIssues
          rows={[{ row, issues }]}
          correct={quickEdit}
          busy={busy}
        />
      )}
      <ReviewCard
        studios={studios.data}
        row={row}
        edit={edit}
        quickEdit={quickEdit}
        busy={busy}
      />
      <p className="draft-review-note">
        {dirty && "确认时会先保存当前修改。"}
        {row.group
          ? `${row.group.title} · ${episodeLabel(row.group)}。发布将提交整个已核对容器。`
          : "确认后仍需在录入队列中单独发布。"}
      </p>
      <RequestError error={error} />
    </FormDialog>
  );
}
