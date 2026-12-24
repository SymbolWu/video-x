import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  releaseDateValue,
  validReleaseDate,
} from "@video-x/contracts/release-date";

export async function draftFileDate(
  { id, revision }: Schemas["ImportRow"],
  signal?: AbortSignal,
) {
  const { addedAt, source } = await unwrap(
    api.GET("/api/imports/{id}/file-date", {
      params: { path: { id }, query: { expectedRevision: revision } },
      signal,
    }),
  );
  const local = new Date(addedAt);
  const date = releaseDateValue(
    new Date(Date.UTC(local.getFullYear(), local.getMonth(), local.getDate())),
  );
  if (!validReleaseDate(date)) throw Error("无法识别文件日期，请手动填写。");
  return { date, source };
}
export type DraftFileDate = Awaited<ReturnType<typeof draftFileDate>>;
