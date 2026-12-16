import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import { Button, Descriptions, Icon, Tag } from "@video-x/glass-ui";
import { formatBytes } from "../../shared/formatBytes";
import { OrganizeTargetDialog } from "../storage/OrganizeTargetDialog";
import { moveActive, MoveStatus } from "../storage/StoragePicker";

type Row = Schemas["ImportRow"];

export function DraftFile({
  row,
  hasInbox,
  locked,
  onTargetSaved,
}: {
  row: Row;
  hasInbox: boolean;
  locked: boolean;
  onTargetSaved: () => void;
}) {
  const [editing, edit] = useState<Row | null>(null);
  const editable =
    !row.publishedMediaId &&
    !moveActive(row) &&
    !row.editionTarget?.replacement;
  const online = row.availability === "present";
  const seconds =
    row.durationMs == null ? null : Math.floor(row.durationMs / 1000);
  const size = Number(row.sizeBytes);
  return (
    <div className="editor-stack">
      <div className="editor-options">
        <Icon name="film" />
        <strong>{row.relativePath.split("/").at(-1)}</strong>
        <Tag variant="status" dot tone={online ? "success" : "warning"}>
          {online ? "文件在线" : "文件离线"}
        </Tag>
      </div>
      <Descriptions
        items={[
          { key: "path", label: "相对路径", value: row.relativePath },
          {
            key: "target",
            label: "整理目标",
            value: (
              <div className="draft-target">
                {row.move ? (
                  <MoveStatus row={row} />
                ) : (
                  <span>{row.needsTarget ? "待设整理目标" : "原文件位置"}</span>
                )}
                {editable && online && (
                  <Button
                    size="sm"
                    variant="link"
                    icon={<Icon name="folder" size={14} />}
                    disabled={locked}
                    disabledReason={
                      !hasInbox ? "请先在录入工作台设置下载目录。" : undefined
                    }
                    onClick={() => edit(row)}
                  >
                    {row.move ? "更改目标" : "设置整理目标"}
                  </Button>
                )}
              </div>
            ),
          },
          {
            key: "format",
            label: "格式与编码",
            value:
              [row.format?.toUpperCase(), row.videoCodec]
                .filter(Boolean)
                .join(" · ") || "未知",
          },
          {
            key: "size",
            label: "文件大小",
            value:
              row.sizeBytes != null && Number.isFinite(size)
                ? formatBytes(size)
                : "未知",
          },
          {
            key: "duration",
            label: "播放时长",
            value:
              seconds == null
                ? "未知"
                : [
                    Math.floor(seconds / 3600),
                    Math.floor(seconds / 60) % 60,
                    seconds % 60,
                  ]
                    .map((n) => String(n).padStart(2, "0"))
                    .join(":"),
          },
        ]}
      />
      {editing && (
        <OrganizeTargetDialog
          rows={[editing]}
          close={() => edit(null)}
          finished={() => {
            edit(null);
            onTargetSaved();
          }}
        />
      )}
    </div>
  );
}
