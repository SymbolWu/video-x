import { Button, Icon, Tooltip } from "@video-x/glass-ui";
import { moveDestination, moveStateLabel } from "../storage/StoragePicker";
import type { Row } from "./queueModel";

export function QueueTarget({
  row,
  choose,
  retry,
  busyReason,
}: {
  row: Row;
  choose?: () => void;
  retry: () => void;
  busyReason?: string;
}) {
  const { move, needsTarget, availability } = row;
  if (!move)
    return (
      <div className="queue-pair queue-no-target">
        <span className="queue-folder-line">
          <Icon name="folder" size={15} />
          {needsTarget
            ? "未设置"
            : availability === "present"
              ? "原文件位置"
              : "—"}
        </span>
        {choose && (
          <Button
            variant="link"
            size="xs"
            aria-label="设整理目标"
            disabledReason={busyReason}
            onClick={choose}
          >
            设置目标
          </Button>
        )}
      </div>
    );
  const destination = moveDestination(move);
  const parts = destination.split(/\s*\/\s*/);
  const head = parts.length > 2 ? 2 : 1;
  const state = moveStateLabel(move);
  const label = state + " · " + destination;
  const summary = (
    <span className="queue-pair">
      <span className="queue-folder-line">
        <Icon name="folder" size={15} />
        <span className="queue-clip target-wide">
          {parts.slice(0, head).join(" / ")}
        </span>
        <span className="queue-clip target-compact">{parts[head - 1]}</span>
      </span>
      <span className="queue-sub queue-clip target-wide">
        {parts.slice(head).join(" / ")}
      </span>
      <span className="queue-sub queue-clip target-compact">
        {parts.length > 3 ? parts.slice(head, -1).join(" / ") : parts.at(-1)}
      </span>
    </span>
  );
  return (
    <div className="queue-target">
      {choose ? (
        <Button
          className="queue-folder"
          variant="link"
          size="xs"
          aria-label="更改目标"
          disabledReason={busyReason}
          tooltip={label + " · 点击更改"}
          onClick={choose}
        >
          {summary}
        </Button>
      ) : (
        <Tooltip label={label}>
          <span tabIndex={0}>{summary}</span>
        </Tooltip>
      )}
      {move.state !== "planned" && move.state !== "done" && (
        <small>{state}</small>
      )}
      {move.error && <small className="ig-error">{move.error}</small>}
      {move.error && !move.canCancelAppend && (
        <Button
          variant="ghost"
          size="sm"
          disabledReason={busyReason}
          onClick={retry}
        >
          重试整理
        </Button>
      )}
    </div>
  );
}
