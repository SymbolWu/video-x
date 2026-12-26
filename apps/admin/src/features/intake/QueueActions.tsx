import { Button, Icon, Popover } from "@video-x/glass-ui";
import {
  batchBlocker,
  deleteBlocker,
  issue,
  issueHint,
  type Row,
} from "./queueModel";
import type { QuickEdit } from "./QuickEditDialog";

export function QueueActions({
  row: r,
  busyReason,
  peek,
  quickEdit,
  edit,
  confirm,
  togglePreview,
  setTarget,
  remove,
}: {
  row: Row;
  busyReason?: string;
  peek: boolean;
  quickEdit: QuickEdit;
  edit: () => void;
  confirm: () => void;
  togglePreview: () => void;
  setTarget?: () => void;
  remove: () => void;
}) {
  const blocker = issue(r);
  return (
    <div className="queue-actions">
      {r.publishedMediaId ? (
        <Button size="xs" variant="link" aria-label="打开作品" onClick={edit}>
          <Icon name="upRight" size={16} />
          <span>打开作品</span>
        </Button>
      ) : (
        <>
          <Button
            data-draft-quick={r.id}
            aria-label="快捷编辑"
            tooltip="快捷编辑 · 基本资料"
            size="xs"
            icon={<Icon name="quickEdit" size={18} />}
            disabledReason={busyReason ?? batchBlocker(r)}
            onClick={() => quickEdit(r)}
          />
          <Button
            data-draft-edit={r.id}
            size="xs"
            aria-label="完整编辑"
            icon={<Icon name="edit" size={16} />}
            disabledReason={busyReason}
            onClick={edit}
          />
          <Button
            size="xs"
            disabledReason={
              busyReason ?? (blocker ? issueHint(blocker) : undefined)
            }
            aria-label={
              r.reviewed ? (r.group ? "发布整个容器" : "手动发布") : "核对确认"
            }
            icon={<Icon name={r.reviewed ? "upload" : "check"} size={16} />}
            onClick={confirm}
          />
        </>
      )}
      <Popover
        align="end"
        label="更多草稿操作"
        trigger={
          <Button
            size="xs"
            aria-label="更多草稿操作"
            icon={<Icon name="dots" size={16} />}
          />
        }
      >
        {(close) => (
          <div className="queue-menu">
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={peek}
              icon={<Icon name={peek ? "eyeOff" : "eye"} size={15} />}
              onClick={() => {
                close();
                togglePreview();
              }}
            >
              {peek ? "收起预览" : "行内预览"}
            </Button>
            {!r.publishedMediaId && (
              <>
                {setTarget && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabledReason={busyReason}
                    icon={<Icon name="folder" size={15} />}
                    onClick={() => {
                      close();
                      setTarget();
                    }}
                  >
                    设置整理目标
                  </Button>
                )}
                <Button
                  className="queue-delete"
                  disabledReason={busyReason ?? deleteBlocker([r], !!r.group)}
                  variant="ghost"
                  size="sm"
                  icon={<Icon name="trash" size={15} />}
                  onClick={() => {
                    close();
                    remove();
                  }}
                >
                  删除草稿
                </Button>
              </>
            )}
          </div>
        )}
      </Popover>
    </div>
  );
}
