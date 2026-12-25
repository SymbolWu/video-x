import { Button, Icon, Input, Popover, Tooltip } from "@video-x/glass-ui";
import type { Row } from "./queueModel";
import {
  fetching,
  lookupLabel,
  lookupSource,
  lookupState,
} from "./SourceReview";

export function QueueSourceCell({
  row,
  busy,
  edit,
  change,
  save,
  open,
}: {
  row: Row;
  busy: boolean;
  edit?: string;
  change: (value?: string) => void;
  save: (close: () => void) => void;
  open: () => void;
}) {
  const { lookup, javdbUrl } = row;
  const source = lookupSource(lookup);
  const label = lookupLabel(lookup);
  const action = lookup?.candidate
    ? "核对字段"
    : lookup?.state === "choices"
      ? "选择匹配影片"
      : lookup?.state === "failed"
        ? "查看失败原因"
        : fetching(lookup)
          ? "查看抓取进度"
          : "抓取资料";
  const value = edit ?? javdbUrl ?? "";
  const dirty = edit !== undefined;
  const title = row.fields.title + " 的 JavDB 链接";
  if (row.publishedMediaId)
    return (
      <Tooltip label={label}>
        <div tabIndex={0} className="queue-pair">
          <span className="queue-clip">{source}</span>
          <span className="queue-sub queue-clip">
            {lookup ? lookupState(lookup) : "—"}
          </span>
        </div>
      </Tooltip>
    );
  return (
    <div className="queue-pair queue-source">
      <Popover
        label={title}
        shiftY
        trigger={
          <Button
            className="queue-source-name"
            data-dirty={dirty || undefined}
            variant="link"
            size="xs"
            aria-label={title}
            tooltip={
              label +
              " · " +
              (dirty ? "链接未保存" : javdbUrl || "编辑 JavDB 链接")
            }
          >
            <span className="queue-clip">{source}</span>
            <Icon name={javdbUrl && !dirty ? "globe" : "edit"} size={12} />
          </Button>
        }
      >
        {(close) => (
          <form
            className="queue-url"
            onKeyDown={(e) => {
              if (e.key === "Escape" && !e.nativeEvent.isComposing && !busy)
                change();
            }}
            onSubmit={(e) => {
              e.preventDefault();
              if (dirty && !busy) save(close);
            }}
          >
            <strong>JavDB 详情页链接</strong>
            <small>
              {[row.fields.identifier, row.fields.title]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <Input
              data-autofocus
              aria-label={title}
              placeholder="粘贴 JavDB 详情页链接"
              value={value}
              maxLength={420}
              readOnly={busy}
              onChange={(e) => change(e.target.value)}
            />
            <div className="glass-actions">
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  change();
                  close();
                }}
              >
                取消
              </Button>
              <Button
                size="sm"
                variant="primary"
                type="submit"
                disabled={busy || !dirty}
              >
                {javdbUrl && !value.trim() ? "清除" : "保存"}
              </Button>
            </div>
          </form>
        )}
      </Popover>
      <Button
        size="xs"
        variant="link"
        className={lookup?.state === "failed" ? "ig-error" : undefined}
        onClick={open}
        tooltip={label}
        disabled={busy}
        disabledReason={dirty ? "请先保存或取消链接修改。" : undefined}
      >
        {action}
      </Button>
    </div>
  );
}
