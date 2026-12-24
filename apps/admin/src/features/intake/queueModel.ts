import type { Schemas } from "@video-x/sdk-ts";
import { UNSORTED_CATEGORY_ID } from "@video-x/contracts/category";
import { moveActive } from "../storage/StoragePicker";
import { fetching } from "./SourceReview";
import fallbackPoster from "./placeholder.svg";
export type Row = Schemas["ImportRow"];
export function episodeLabel({
  format,
  position,
}: Pick<Schemas["GroupInfo"], "format" | "position">) {
  if (format === "halves") return position === 1 ? "上部" : "下部";
  if (format === "thirds") return ["上部", "中部", "下部"][position - 1];
  return "第 " + position + " 集";
}
export type BatchResult = {
  state: "saved" | "skipped" | "failed";
  detail: string;
};
export function deleteBlocker(rows: Row[], partialGroup: boolean) {
  if (rows.length > 200) return "一次最多删除 200 条草稿。";
  if (partialGroup) return "请在容器行选择整组，或先解除分组再单独删除。";
  if (
    rows.some(
      (r) => r.move && r.move.state !== "planned" && !r.move.canCancelAppend,
    )
  )
    return "请先处理已提交的整理任务。";
  if (rows.some((r) => fetching(r.lookup))) return "请等待抓取完成。";
}
export function batchBlocker(row: Row) {
  if (row.publishedMediaId) return "已发布";
  if (row.editionTarget) return "追加版本";
  if (moveActive(row)) return "正在整理";
  if (fetching(row.lookup)) return "正在抓取资料";
}
export type Perform = (
  command: () => Promise<unknown>,
  notice: string,
) => Promise<void>;
export function poster(r: Row) {
  return r.fields.posterId ? "/api/art/" + r.fields.posterId : fallbackPoster;
}
export const issueLabels = {
  targetRequired: "待设整理目标",
  organizing: "整理任务处理中",
  fetchingSource: "在线资料抓取中",
  unbound: "待绑定文件",
  offline: "文件离线",
  probeFailed: "探测失败",
} as const;
type Issue = keyof typeof issueLabels;

export function issue(row: Row): Issue | undefined {
  if (row.needsTarget) return "targetRequired";
  if (moveActive(row)) return "organizing";
  if (fetching(row.lookup)) return "fetchingSource";
  if (row.availability === "unbound") return "unbound";
  if (row.availability !== "present") return "offline";
  if (row.probeStatus !== "succeeded") return "probeFailed";
}
export function issueHint(reason: Issue) {
  return reason === "targetRequired"
    ? "请先设置整理目标。"
    : `有草稿处于「${issueLabels[reason]}」状态。`;
}
export function missing(r: Row) {
  return [
    !r.fields.posterId && "封面",
    !r.fields.summary && "简介",
    !r.fields.releaseDate && "发行日期",
    !r.actors.length && !r.fields.sourceNames?.actors.length && "演员",
    r.fields.categoryId === UNSORTED_CATEGORY_ID && "分类",
  ]
    .filter(Boolean)
    .join("、");
}
