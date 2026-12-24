import { Button } from "@video-x/glass-ui";
import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { episodeLabel, type Row } from "./queueModel";

export function DeleteDraftDialog({
  rows,
  busy,
  error,
  close,
  confirm,
}: {
  rows: Row[];
  busy: boolean;
  error: string;
  close: () => void;
  confirm: () => void;
}) {
  return (
    <FormDialog
      title={"删除 " + rows.length + " 条草稿？"}
      description="原视频、特辑和已发布作品都会保留。草稿资料和整理设置将被清除，无法撤销。重新选择文件可从头录入。"
      width={512}
      close={() => !busy && close()}
      footer={
        <div className="glass-actions">
          <Button disabled={busy} onClick={close}>
            取消
          </Button>
          <Button variant="danger" loading={busy} onClick={confirm}>
            确认删除
          </Button>
        </div>
      }
    >
      <ul className="delete-draft-list" aria-label="待删除草稿">
        {rows.map((row) => (
          <li key={row.id}>
            <strong>{row.fields.title}</strong>
            {(row.special || row.group) && (
              <span>
                {[
                  row.special?.title,
                  row.group?.title,
                  row.group && episodeLabel(row.group),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            )}
            <span>{row.relativePath || "未绑定文件"}</span>
          </li>
        ))}
      </ul>
      <RequestError error={error} />
    </FormDialog>
  );
}
