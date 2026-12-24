import { sql, type Database, type Transaction } from "../../platform/db.js";
import { saveArtwork } from "../catalog/art.js";
import type { MetadataProvider } from "./providers.js";

export async function downloadStills(
  db: Database,
  previews: string[],
  download: NonNullable<MetadataProvider["downloadPreview"]>,
) {
  const urls = [...new Set(previews)];
  const saved: (string | undefined)[] = [];
  // Leave time for page and cover requests within the 180s lookup job.
  const deadline = AbortSignal.timeout(90000);
  const pending = urls.entries();
  async function consume() {
    for (const [index, url] of pending) {
      if (deadline.aborted) break;
      try {
        const bytes = await download(url, deadline);
        const asset = await saveArtwork(
          db,
          bytes,
          bytes[0] === 137 ? "image/png" : "image/jpeg",
        );
        saved[index] = asset.id;
      } catch {
        // A broken image must not discard the rest of the candidate.
      }
    }
  }
  await Promise.all([consume(), consume(), consume()]);
  const ids = saved.filter((id): id is string => !!id);
  return { ids, failed: urls.length - ids.length };
}

export async function appendStills(
  tx: Transaction,
  itemId: string,
  lookupId: string,
  ids: string[],
) {
  // Read the latest manual edits only after all network and artwork I/O.
  const [item] = await tx.query(sql`
    SELECT draft->'stillIds' AS stills FROM video_x.import_items
    WHERE id=${itemId} AND stage<>'published' AND published_media_id IS NULL
      AND merged_into_id IS NULL AND NOT (draft ? 'editionTarget')
    FOR UPDATE`);
  if (!item) return "草稿状态已变更，未追加剧照。";
  const [latest] = await tx.query(sql`
    SELECT id,state FROM video_x.import_lookups WHERE item_id=${itemId}
    ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE`);
  if (latest?.id !== lookupId || latest.state !== "running")
    return "抓取记录已变更，未追加剧照。";

  // The artwork store assigns the same ID to identical file content.
  const existing: string[] = item.stills ?? [];
  const merged = [...new Set([...existing, ...ids])];
  const stills = merged.slice(0, 100);
  const added = stills.length - existing.length;
  if (added > 0) {
    await tx.query(sql`
      UPDATE video_x.import_items
      SET draft=jsonb_set(draft,'{stillIds}',${JSON.stringify(stills)}::jsonb),
          draft_revision=draft_revision+1, reviewed_revision=null, reviewed_at=null, reviewed_by=null,
          stage=CASE WHEN stage='ready' THEN 'probed' ELSE stage END
      WHERE id=${itemId}`);
  }
  const skipped = merged.length - stills.length;
  return (
    (added ? `已追加 ${added} 张剧照。` : "") +
      (skipped ? `剧照已达 100 张上限，另有 ${skipped} 张未追加。` : "") ||
    "来源剧照已在草稿中，无需重复添加。"
  );
}
