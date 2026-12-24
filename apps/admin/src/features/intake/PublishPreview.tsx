import {
  Alert,
  Card,
  Divider,
  Icon,
  SectionHeader,
  Tag,
} from "@video-x/glass-ui";
import { formatBytes } from "../../shared/formatBytes";
import { moveDestination } from "../storage/StoragePicker";
import { FileLocations } from "./FileLocations";
import { IntakeCover } from "./ReviewCard";
import { episodeLabel, issue, issueLabels, type Row } from "./queueModel";
import "./publish-preview.css";

export function publishBlock(row: Row) {
  const problem = issue(row);
  if (problem) return issueLabels[problem];
  if (!row.reviewed) return "待核对";
}

function PublishItem({ row, showSize }: { row: Row; showSize: boolean }) {
  const { fields, group, move } = row;
  const blocked = publishBlock(row);
  const details = [
    row.special && "特辑 · " + row.special.title,
    group && `${group.title} · ${episodeLabel(group)}`,
    fields.identifier !== fields.title && fields.identifier,
    row.categoryName,
    row.format?.toUpperCase(),
    showSize && row.sizeBytes && formatBytes(Number(row.sizeBytes)),
  ].filter(Boolean);
  return (
    <li>
      <Card solid>
        <div className="publish-item-heading">
          <IntakeCover row={row} />
          <SectionHeader
            title={fields.title}
            description={details.join(" · ")}
          />
          <Tag
            variant="status"
            dot
            tone={blocked ? "warning" : move ? "accent" : "neutral"}
          >
            {blocked ?? (move ? "移动后发布" : "原位发布")}
          </Tag>
        </div>
        <Divider decorative />
        <FileLocations
          sourceLabel="当前位置"
          source={
            <span>{move?.source || row.relativePath || "未绑定视频"}</span>
          }
          target={move && <span>{moveDestination(move)}</span>}
        />
        {move?.error && <Alert tone="danger">{move.error}</Alert>}
      </Card>
    </li>
  );
}

export function PublishPreview({
  rows,
  moving,
  blockedCount,
}: {
  rows: Row[];
  moving: Row[];
  blockedCount: number;
}) {
  const total = moving.reduce((sum, row) => sum + Number(row.sizeBytes), 0);
  return (
    <div className="publish-preview">
      <div className="publish-summary">
        <strong>共 {rows.length} 条草稿</strong>
        {moving.length > 0 && (
          <span>
            待移动 {moving.length} 个文件 ·{" "}
            {Number.isFinite(total) ? formatBytes(total) : "大小未知"}
          </span>
        )}
      </div>
      {blockedCount > 0 && (
        <Alert tone="warning">
          有 {blockedCount} 条草稿暂时无法发布。请先处理下方标记的问题。
        </Alert>
      )}
      <ul aria-label="发布清单">
        {rows.map((row) => (
          <PublishItem
            key={row.id}
            row={row}
            showSize={rows.length > 1 || !row.move}
          />
        ))}
      </ul>
      {blockedCount === 0 && (
        <p className="publish-note">
          <Icon name="info" size={15} />
          {!moving.length
            ? "发布后，文件保留在当前位置。"
            : moving.length === rows.length
              ? "文件移至整理目标并通过校验后，影片才会发布。"
              : "原位发布的文件保持不动，其余文件移至整理目标并通过校验后发布。"}
        </p>
      )}
    </div>
  );
}
