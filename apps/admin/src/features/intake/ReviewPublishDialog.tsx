import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import type { Dispatch, SetStateAction } from "react";
import { Button, Icon, Skeleton } from "@video-x/glass-ui";
import { api, unwrap } from "@video-x/sdk-ts";
import { PublishPreview, publishBlock } from "./PublishPreview";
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
  showLookup: (id: string) => void;
}) {
  const moving = batchRows.filter((row) => row.move);
  const blockedCount =
    batch === "publish" ? batchRows.filter(publishBlock).length : 0;
  async function submit() {
    const done = new Set<string>();
    for (const r of batchRows) {
      if (batch === "review" && r.reviewed) continue;
      const groupKey = r.group?.id ?? r.id;
      if (batch === "publish" && done.has(groupKey)) continue;
      const opt = {
        params: { path: { id: r.id } },
        body: { expectedRevision: r.revision },
      };
      if (batch === "review") {
        const reviewed = await unwrap(
          api.POST("/api/imports/{id}/review", opt),
        );
        // The queue refetch only refreshes selections on the visible page.
        select((prev) =>
          prev.map((row) => (row.id === reviewed.id ? reviewed : row)),
        );
      } else await unwrap(api.POST("/api/imports/{id}/publish", opt));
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
      title={
        batch === "review"
          ? "核对所选 " + batchRows.length + " 条草稿"
          : "手动发布所选资料"
      }
      footer={
        <>
          <RequestError error={error} />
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
          <p className="ig-dialog-intro">
            直接对照以下资料，确认后仍需手动发布。
          </p>
          <div className="draft-review-list">
            {batchRows.map((r) => (
              <ReviewCard
                key={r.id}
                busy={busy}
                row={r}
                compare={() => showLookup(r.id)}
                edit={() => {
                  close();
                  edit(r);
                }}
              />
            ))}
          </div>
          <p className="ig-dialog-note">
            {batchRows.filter((r) => missing(r)).length}{" "}
            条有非必填缺项，可以接受现状后确认。缺少文件或探测失败的草稿须先处理。
          </p>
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
