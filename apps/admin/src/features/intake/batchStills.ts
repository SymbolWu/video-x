import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  cropBox,
  firstCoverImage,
  generateStillIds,
  sampleFrames,
  uploadFrameImage,
} from "../film-editor/artworkFrames";
import { batchBlocker, type Row, type BatchResult } from "./queueModel";

export type ImageAction =
  | { kind: "stills" }
  | { kind: "covers"; overwrite: boolean };
export function coverPlan(row: Row, overwrite: boolean) {
  const landscape = overwrite || !row.fields.backdropId;
  const portrait = overwrite || !row.fields.posterId;
  if (!landscape && !portrait) return "已有横竖封面";
  if (!landscape) return "仅补竖版海报";
  if (!portrait) return "仅补横版封面";
  return overwrite && (row.fields.posterId || row.fields.backdropId)
    ? "重做横竖封面"
    : "生成横竖封面";
}

export function skipReason(row: Row, action: ImageAction) {
  if (action.kind === "stills" && row.fields.stillIds?.length)
    return "已有剧照";
  if (
    action.kind === "covers" &&
    !action.overwrite &&
    row.fields.posterId &&
    row.fields.backdropId
  )
    return "已有横竖封面";
  const reason = batchBlocker(row);
  if (reason) return reason;
  if (row.availability === "unbound") return "未绑定视频";
  if (row.availability !== "present") return "文件离线";
  if (row.probeStatus !== "succeeded" || !row.durationMs) return "视频未就绪";
  if (row.format !== "mp4" && row.format !== "matroska") return "格式不支持";
}

export async function generateForDraft(
  row: Row,
  action: ImageAction,
  signal: AbortSignal,
  uploaded: Map<number, string>,
  progress: (text: string) => void,
  update: (next: Row) => void,
): Promise<BatchResult> {
  const params = { path: { id: row.id } };
  const read = () => unwrap(api.GET("/api/imports/{id}", { params, signal }));
  const check = (latest: Row): BatchResult | undefined => {
    update(latest);
    const reason = skipReason(latest, action);
    if (reason) return { state: "skipped", detail: reason };
    if (latest.revision !== row.revision)
      return { state: "skipped", detail: "草稿已更新，请重新选择" };
  };
  const skip = check(await read());
  if (skip) return skip;
  signal.throwIfAborted();
  const source = {
    kind: "draft",
    id: row.id,
    revision: row.revision,
    part: 1,
  } as const;
  try {
    progress("正在选帧");
    if (action.kind === "covers") {
      const image = await firstCoverImage(source, signal);
      const covers: Schemas["GeneratedCovers"] = {
        overwrite: action.overwrite,
      };
      for (const key of ["backdropId", "posterId"] as const) {
        if (!action.overwrite && row.fields[key]) continue;
        const portrait = key === "posterId";
        progress(portrait ? "正在裁剪竖版海报" : "正在制作横版封面");
        const box = cropBox(image, portrait ? 2 / 3 : 16 / 9);
        covers[key] = await uploadFrameImage(image, box, signal);
      }
      signal.throwIfAborted();
      progress("正在保存");
      const next = await unwrap(
        api.POST("/api/imports/{id}/fill-metadata", {
          params,
          body: { expectedRevision: row.revision, covers },
        }),
      );
      update(next);
      return next.revision === row.revision
        ? { state: "skipped", detail: "封面相同" }
        : { state: "saved", detail: "已保存" };
    }
    const frames = await sampleFrames(source, 0, signal);
    const stillIds = await generateStillIds(
      source,
      frames,
      signal,
      uploaded,
      (i) => progress("正在生成 " + i + " / " + frames.length),
    );
    signal.throwIfAborted();
    progress("正在保存");
    // A submitted save is atomic. Wait for its result even if the operator stops.
    const next = await unwrap(
      api.PUT("/api/imports/{id}/generated-stills", {
        params,
        body: { expectedRevision: row.revision, stillIds },
      }),
    );
    update(next);
    return { state: "saved", detail: "已保存 " + stillIds.length + " 张" };
  } catch (error) {
    if (
      !signal.aborted &&
      error instanceof ApiError &&
      (error.code === "REVISION_CONFLICT" ||
        error.code === "FRAME_SOURCE_CHANGED")
    ) {
      const skipped = check(await read());
      if (skipped) return skipped;
    }
    throw error;
  }
}
