import type { Schemas } from "@video-x/sdk-ts";
import { UNSORTED_CATEGORY_ID } from "@video-x/contracts/category";
import { moveActive } from "../storage/StoragePicker";
import { fetching } from "./SourceReview";
import fallbackPoster from "./placeholder.svg";
export type Row = Schemas["ImportRow"];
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
