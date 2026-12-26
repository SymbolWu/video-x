import { useState } from "react";
import { Alert, Button } from "@video-x/glass-ui";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { OrganizeTargetDialog } from "../storage/OrganizeTargetDialog";

export function FailedAppend({
  row,
  dirty,
  track,
  cancelled,
}: {
  row: Schemas["ImportRow"];
  dirty: boolean;
  track: (row: Schemas["ImportRow"]) => void;
  cancelled: () => void;
}) {
  const [dialog, open] = useState<{
    kind: "target" | "cancel";
    row: Schemas["ImportRow"];
  }>();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const { id, revision, editionTarget } = dialog?.row ?? row;
  if (!editionTarget) return null;
  async function cancel() {
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      await unwrap(
        api.POST("/api/imports/delete", {
          body: { members: [{ id, revision }] },
        }),
      );
      cancelled();
    } catch (e) {
      fail((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <Alert tone="danger" title={`未能追加「${editionTarget.name}」`}>
        {row.move?.error || "整理任务已停止。"}{" "}
        <Button disabled={dirty} onClick={() => open({ kind: "target", row })}>
          重新选择目录
        </Button>{" "}
        <Button
          variant="danger"
          onClick={() => {
            fail("");
            open({ kind: "cancel", row });
          }}
        >
          取消追加
        </Button>
      </Alert>
      {dialog?.kind === "target" && (
        <OrganizeTargetDialog
          rows={[dialog.row]}
          close={() => open(undefined)}
          resumeAppend={async (destination) => {
            track(
              await unwrap(
                api.POST("/api/imports/{id}/publish-edition", {
                  params: { path: { id } },
                  body: {
                    ...editionTarget,
                    expectedRevision: revision,
                    destination,
                  },
                }),
              ),
            );
          }}
        />
      )}
      {dialog?.kind === "cancel" && (
        <FormDialog
          title="取消这次追加？"
          description="将删除本次追加草稿和整理计划。下载源文件、已发布版本和默认播放设置都会保留。"
          width={480}
          close={() => !busy && open(undefined)}
          footer={
            <div className="glass-actions">
              <Button
                data-autofocus
                disabled={busy}
                onClick={() => open(undefined)}
              >
                保留任务
              </Button>
              <Button
                variant="danger"
                loading={busy}
                onClick={() => void cancel()}
              >
                确认取消追加
              </Button>
            </div>
          }
        >
          <div style={{ overflowWrap: "anywhere" }}>
            <strong>{editionTarget.name}</strong>
            <p>{dialog.row.relativePath}</p>
          </div>
          <RequestError error={error} />
        </FormDialog>
      )}
    </>
  );
}
