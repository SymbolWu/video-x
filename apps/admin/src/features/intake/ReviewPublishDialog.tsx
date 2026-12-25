import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useState, type Dispatch, type SetStateAction } from "react";
import { Button, Icon, Skeleton } from "@video-x/glass-ui";
import { api, ApiError, unwrap } from "@video-x/sdk-ts";
import { PublishPreview, publishBlock } from "./PublishPreview";
import { useRelationLabels } from "../film-editor/relationChoices";
import { ReviewIssues, reviewIssues } from "./ReviewIssues";
import type { QuickEdit } from "./QuickEditDialog";
import { ReviewCard } from "./ReviewCard";
import { missing, type Row, type Perform } from "./queueModel";
type ChangeRows = Dispatch<SetStateAction<Row[]>>;
export function ReviewPublishDialog({
  batch,
  batchRows,
  loadingGroups,
  setBatchRows,
  select,
  busy,
  error,
  perform,
  close,
  edit,
  quickEdit,
  update,
  showLookup,
}: {
  batch: "review" | "publish";
  batchRows: Row[];
  loadingGroups: boolean;
  setBatchRows: ChangeRows;
  select: ChangeRows;
  busy: boolean;
  error: string;
  perform: Perform;
  close: () => void;
  edit: (r: Row) => void;
  quickEdit: QuickEdit;
  update: (row: Row) => void;
  showLookup: (id: string) => void;
}) {
  const [failed, setFailed] = useState<Row>();
  function locate(row: Row) {
    const card = document.getElementById("review-" + row.id);
    card?.scrollIntoView({ block: "start" });
    card?.focus({ preventScroll: true });
  }
  const reviewing = batch === "review";
  const studios = useRelationLabels(
    "studios",
    reviewing ? batchRows.flatMap((r) => r.fields.studioIds ?? []) : [],
  );
  const problems = reviewing
    ? batchRows
        .map((row) => ({ row, issues: reviewIssues(row) }))
        .filter((entry) => entry.issues.length)
    : [];
  const optionalCount = reviewing ? batchRows.filter(missing).length : 0;
  const moving = batchRows.filter((row) => row.move);
  const blockedCount = reviewing
    ? problems.length
    : batchRows.filter(publishBlock).length;
  async function submit() {
    if (blockedCount) return;
    setFailed(undefined);
    const done = new Set<string>();
    for (const r of batchRows) {
      if (batch === "review" && r.reviewed) continue;
      const groupKey = r.group?.id ?? r.id;
      if (batch === "publish" && done.has(groupKey)) continue;
      const opt = {
        params: { path: { id: r.id } },
        body: { expectedRevision: r.revision },
      };
      try {
        if (batch === "review") {
          const reviewed = await unwrap(
            api.POST("/api/imports/{id}/review", opt),
          );
          // The queue refetch only refreshes selections on the visible page.
          select((prev) =>
            prev.map((row) => (row.id === reviewed.id ? reviewed : row)),
          );
        } else await unwrap(api.POST("/api/imports/{id}/publish", opt));
      } catch (err) {
        setFailed(r);
        if (
          reviewing &&
          err instanceof ApiError &&
          err.code === "REVISION_CONFLICT"
        ) {
          const latest = await unwrap(
            api.GET("/api/imports/{id}", { params: opt.params }),
          );
          update(latest);
          setFailed(latest);
          throw new Error("草稿已更新，请核对重新读取的资料后再确认。");
        }
        throw err;
      }
      done.add(groupKey);
      setBatchRows((prev) =>
        prev.filter(
          (x) =>
            x.id !== r.id && !(batch === "publish" && x.group?.id === groupKey),
        ),
      );
      if (batch === "publish")
        select((prev) =>
          prev.filter(
            (x) =>
              x.id !== r.id &&
              !(batch === "publish" && x.group && x.group.id === groupKey),
          ),
        );
    }
    close();
  }
  return (
    <FormDialog
      width={780}
      title={
        batch === "review"
          ? "核对所选 " + batchRows.length + " 条草稿"
          : "手动发布所选资料"
      }
      footer={
        <>
          {error && failed ? (
            <div className="review-failure">
              <RequestError
                error={[
                  "「" + failed.fields.title + "」",
                  failed.fields.identifier,
                  failed.relativePath,
                  error,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
              {reviewing && (
                <Button size="sm" onClick={() => locate(failed)}>
                  定位草稿
                </Button>
              )}
            </div>
          ) : (
            <RequestError error={error} />
          )}
          <div className="glass-actions">
            <Button variant="ghost" onClick={close} disabled={busy}>
              取消
            </Button>
            {!loadingGroups && (
              <Button
                variant="primary"
                loading={busy}
                icon={
                  batch === "publish" ? (
                    <Icon name="upload" size={16} />
                  ) : undefined
                }
                disabled={!batchRows.length || blockedCount > 0}
                onClick={() =>
                  void perform(
                    submit,
                    batch === "review"
                      ? "所选草稿已人工确认。"
                      : moving.length > 0
                        ? "已提交移动发布，请查看列表中的处理结果。"
                        : "所选资料已发布。",
                  )
                }
              >
                {batch === "review"
                  ? "确认所选草稿"
                  : moving.length > 0
                    ? "移动并发布"
                    : "确认发布"}
              </Button>
            )}
          </div>
        </>
      }
      close={() => {
        if (!busy) close();
      }}
    >
      {loadingGroups ? (
        <div role="status" aria-label="正在读取分集清单">
          <Skeleton rows={3} />
        </div>
      ) : batch === "review" ? (
        <>
          <ReviewIssues rows={problems} correct={quickEdit} busy={busy} />
          <p className="ig-dialog-intro">
            {optionalCount > 0 &&
              optionalCount + " 条草稿有选填资料未补齐，不影响核对。"}
            确认后仍需手动发布。
          </p>
          <div className="draft-review-list">
            {batchRows.map((r) => (
              <ReviewCard
                key={r.id}
                busy={busy}
                row={r}
                quickEdit={quickEdit}
                studios={studios.data}
                compare={() => showLookup(r.id)}
                edit={() => {
                  close();
                  edit(r);
                }}
              />
            ))}
          </div>
        </>
      ) : (
        <PublishPreview
          rows={batchRows}
          moving={moving}
          blockedCount={blockedCount}
        />
      )}
    </FormDialog>
  );
}
