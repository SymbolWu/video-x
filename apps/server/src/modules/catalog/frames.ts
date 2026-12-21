import type { Static } from "@sinclair/typebox";
import type { ArtworkFrameRequest, FrameVideoQuery } from "@video-x/contracts";
import { AppError, type Database, sql } from "../../platform/db.js";
import { allowedRoot } from "../imports/layout.js";
import type { MediaReader } from "../imports/media-reader.js";
import { fileUnavailable, type MediaSource } from "../playback/media-source.js";

export async function frameSource(
  db: Database,
  reader: MediaReader,
  root: string,
  { kind, id, revision, part }: Static<typeof FrameVideoQuery>,
) {
  const binding =
    kind === "draft"
      ? sql`SELECT b.file_id, NULL::bigint AS bound FROM video_x.import_items i
           JOIN video_x.import_item_files b ON b.item_id=i.id
           WHERE i.id=${id} AND i.revision=${revision} AND i.merged_into_id IS NULL
           AND i.stage<>'published' AND b.part_no=${part}`
      : sql`SELECT p.file_id,p.bound_content_revision AS bound FROM video_x.editions e
           JOIN video_x.edition_parts p ON p.edition_id=e.id
           JOIN video_x.media_items m ON e.media_id=m.id
           WHERE e.id=${id} AND e.revision=${revision} AND p.part_no=${part}
           AND e.archived_at IS NULL AND m.archived_at IS NULL AND m.published_at IS NOT NULL`;
  const rows = await db.query<MediaSource & { duration: number }>(sql`
    SELECT r.mount_path,r.expected_marker,f.relative_path,f.container_format,
      f.size_bytes,f.mtime_ns,f.duration_ms::float8 AS duration
    FROM (${binding}) link JOIN video_x.media_files f ON f.id=link.file_id
    JOIN video_x.storage_roots r ON r.id=f.root_id
    WHERE (link.bound IS NULL OR link.bound=f.content_revision) AND r.archived_at IS NULL
      AND f.file_kind='video' AND f.probe_status='succeeded' AND f.availability='present'
      AND f.duration_ms>0 AND f.container_format IN ('mp4','matroska') LIMIT 2`);
  const source = rows[0];
  if (!source || rows.length !== 1)
    throw new AppError(
      409,
      "FRAME_SOURCE_CHANGED",
      "视频未就绪或绑定已变更，请重新读取资料并检查文件。",
    );
  if (
    !reader.usesHostReader(source.mount_path) &&
    !allowedRoot(root, source.mount_path)
  )
    throw fileUnavailable();
  return source;
}

export async function extractArtworkFrame(
  db: Database,
  reader: MediaReader,
  root: string,
  input: Static<typeof ArtworkFrameRequest>,
) {
  const file = await frameSource(db, reader, root, input);
  const durationMs = file.duration;
  const { mode, fraction } = input;
  const timeUs =
    fraction === undefined
      ? input.timeUs
      : Math.round(durationMs * 1000 * fraction);
  if (
    (fraction !== undefined) !== (mode === "thumbnail") ||
    timeUs > durationMs * 1000
  )
    throw new AppError(400, "FRAME_TIME", "请选择片长内的时间点。");
  const result = await reader.read(
    "frame",
    file.mount_path,
    file.relative_path,
    file.expected_marker,
    { size: file.size_bytes, mtime: file.mtime_ns },
    {
      mode,
      timeUs,
      format: file.container_format === "mp4" ? "mov" : "matroska",
    },
  );
  return { ...result, durationMs };
}
