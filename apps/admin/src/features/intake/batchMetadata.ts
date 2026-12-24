import { useEffect, useState } from "react";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  draftFileDate,
  type DraftFileDate,
} from "../film-editor/draftFileDate";
import type { RelationItem } from "../film-editor/relationChoices";
import { batchBlocker, type Row, type BatchResult } from "./queueModel";

export type MetadataAction =
  | { kind: "identifier" }
  | { kind: "date" }
  | { kind: "chinese"; value: boolean | null }
  | { kind: "actors"; actors: RelationItem[] };
export function metadataSkip(row: Row, action: MetadataAction) {
  const fields = row.fields;
  if (action.kind === "identifier") {
    if (fields.identifier?.trim()) return "已有编号";
  } else if (action.kind === "chinese") {
    if ((fields.supportsChinese ?? null) === action.value) return "标记相同";
  } else if (action.kind === "date") {
    if (fields.releaseDate) return "已有发行日期";
    if (fields.releaseYear != null) return "已有发行年份";
    if (row.availability === "unbound") return "未绑定视频";
  } else {
    const names = new Set(
      fields.sourceNames?.actors.map((name) => name.trim()),
    );
    if (
      action.actors.some(
        (actor) =>
          fields.actorIds.includes(actor.id) ||
          (actor.categoryId === fields.categoryId && names.has(actor.name)),
      )
    )
      return "已有所选演员";
    if (fields.actorIds.length + action.actors.length > 200)
      return "超过 200 位演员";
  }
  return batchBlocker(row);
}

type Preview = DraftFileDate | { error: string };

export function useDatePreview(rows: Row[], enabled: boolean) {
  const [dates, setDates] = useState<Record<string, Preview>>({});
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      // Only one host filesystem request at a time, even across pages.
      for (const row of rows) {
        if (signal.aborted) return;
        if (metadataSkip(row, { kind: "date" })) continue;
        const date = await draftFileDate(row, signal).catch((e: Error) => ({
          error: e.message,
        }));
        if (!signal.aborted) setDates((old) => ({ ...old, [row.id]: date }));
      }
    }
    queueMicrotask(() => void load());
    return () => controller.abort();
  }, [enabled, rows]);
  return dates;
}

export async function fillMetadata(
  row: Row,
  action: MetadataAction,
  preview: Preview | undefined,
  update: (row: Row) => void,
): Promise<BatchResult> {
  const params = { path: { id: row.id } };
  const body: Schemas["FillDraftMetadata"] = { expectedRevision: row.revision };
  if (action.kind === "chinese") body.supportsChinese = action.value;
  else if (action.kind === "actors")
    body.actorIds = action.actors.map((a) => a.id);
  else if (action.kind === "date") {
    if (!preview || "error" in preview) throw Error("无法读取文件添加日期。");
    body.releaseDate = preview.date;
  }
  try {
    const next =
      action.kind === "identifier"
        ? await unwrap(
            api.POST("/api/imports/{id}/local-identifier", {
              params,
              body: { expectedRevision: row.revision },
            }),
          )
        : await unwrap(
            api.POST("/api/imports/{id}/fill-metadata", { params, body }),
          );
    update(next);
    if (next.revision === row.revision)
      return {
        state: "skipped",
        detail: metadataSkip(next, action) ?? "已有资料",
      };
    return {
      state: "saved",
      detail:
        action.kind === "identifier"
          ? (next.fields.identifier ?? "已保存")
          : "已保存",
    };
  } catch (error) {
    if (!(error instanceof ApiError && error.code === "REVISION_CONFLICT"))
      throw error;
    const latest = await unwrap(api.GET("/api/imports/{id}", { params }));
    update(latest);
    return {
      state: "skipped",
      detail: metadataSkip(latest, action) ?? "草稿已更新，请重新选择",
    };
  }
}
