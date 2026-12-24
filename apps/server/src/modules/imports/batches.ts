import type { Static } from "@sinclair/typebox";
import type {
  ImportBatchQuery,
  ImportBatch,
  ImportSummary,
} from "@video-x/contracts";
import { Database, sql } from "../../platform/db.js";

// A published group may still have a pending cleanup. Include every member,
// even when the group's move plan belongs to a different batch.
const activeMoves = sql`SELECT unnest(members) AS id, error
  FROM video_x.import_move_runs WHERE state IN ('queued','running','failed','cleanup')`;
export const unfinishedItems = sql`SELECT id FROM video_x.import_items
  WHERE merged_into_id IS NULL AND stage <> 'published'
  UNION SELECT id FROM (${activeMoves}) moving`;

const counts = sql`count(*)::int AS "all",
  count(*) FILTER (WHERE i.stage <> 'published' AND i.reviewed_revision IS NULL)::int AS pending,
  count(*) FILTER (WHERE i.stage <> 'published' AND i.reviewed_revision IS NOT NULL)::int AS reviewed,
  count(*) FILTER (WHERE i.stage = 'published')::int AS published,
  count(*) FILTER (WHERE i.stage <> 'published' OR m.id IS NOT NULL)::int AS remaining,
  count(m.error)::int AS "failedMoves",
  coalesce(bool_or((m.id IS NOT NULL AND m.error IS NULL) OR b.finished_at IS NULL),false) AS active`;

// Without a batch the summary describes the unfinished queue only. The shell
// and the landing page share it, without retrieving draft fields or lookups.
export async function importSummary(db: Database, batchId?: string) {
  const [summary] = await db.query<Static<typeof ImportSummary>>(sql`
    WITH moving AS (${activeMoves}), scoped AS (
      SELECT i.batch_id, i.stage, i.reviewed_revision, i.id
      FROM video_x.import_items i WHERE i.merged_into_id IS NULL
        AND ${batchId ? sql`i.batch_id=${batchId}` : sql`i.id IN (${unfinishedItems})`}
    ), latest AS (
      SELECT b.id, count(*)::int AS n FROM scoped i JOIN video_x.import_batches b ON b.id=i.batch_id
      WHERE i.stage<>'published' OR i.id IN (SELECT id FROM moving)
      GROUP BY b.id ORDER BY b.created_at DESC,b.id LIMIT 1
    )
    SELECT ${counts}, (SELECT id FROM latest) AS "latestBatchId",
      coalesce((SELECT n FROM latest),0) AS "latestRemaining",
      ${!!batchId} AND coalesce(bool_and(b.mode='selected_files') AND bool_or(i.stage <> 'published'),false) AS "canAppend"
    FROM scoped i JOIN video_x.import_batches b ON b.id=i.batch_id
    LEFT JOIN moving m ON m.id=i.id`);
  return summary!;
}

export async function listImportBatches(
  db: Database,
  q: Static<typeof ImportBatchQuery>,
) {
  const page = q.page ?? 1,
    pageSize = q.pageSize ?? 20;
  const term = q.q?.trim();
  const pattern = "%" + (term ?? "").replace(/[%_\\]/g, "\\$&") + "%";
  // Match whole batches first, then fetch details for just this page. Searching
  // for one file must not change the batch's progress or hide its siblings.
  const [result] = await db.query<{
    items: Static<typeof ImportBatch>[];
    total: number;
  }>(sql`
    WITH open_batches AS (
      SELECT DISTINCT batch_id FROM video_x.import_items WHERE merged_into_id IS NULL AND id IN (${unfinishedItems})
    ), matched AS (
      SELECT b.id,b.created_at FROM video_x.import_batches b
      WHERE ${q.history ? sql`b.finished_at IS NOT NULL AND b.id NOT IN (SELECT batch_id FROM open_batches)` : sql`(b.finished_at IS NULL OR b.id IN (SELECT batch_id FROM open_batches))`}
      AND ${q.from ? sql`b.created_at >= ${q.from}::timestamptz` : sql`true`}
      AND ${q.until ? sql`b.created_at < ${q.until}::timestamptz` : sql`true`}
      AND EXISTS (SELECT 1 FROM video_x.import_items i
        ${term ? sql`LEFT JOIN video_x.import_item_files l ON l.item_id=i.id LEFT JOIN video_x.media_files f ON f.id=l.file_id` : sql``}
        WHERE i.batch_id=b.id AND i.merged_into_id IS NULL AND
        ${term ? sql`(i.draft->>'title' ILIKE ${pattern} OR i.draft->>'identifier' ILIKE ${pattern} OR i.item_key ILIKE ${pattern} OR f.relative_path ILIKE ${pattern})` : sql`true`})
    ), batch_page AS (
      SELECT id FROM matched ORDER BY created_at DESC,id LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
    ), details AS (
      SELECT b.id, b.created_at AS "createdAt", b.mode, ${counts},
        (SELECT coalesce(nullif(s.draft->>'title',''),s.item_key) FROM video_x.import_items s
         WHERE s.batch_id=b.id AND s.merged_into_id IS NULL ORDER BY s.created_at,s.id LIMIT 1) AS sample
      FROM batch_page p JOIN video_x.import_batches b ON b.id=p.id
      JOIN video_x.import_items i ON i.batch_id=p.id AND i.merged_into_id IS NULL
      LEFT JOIN (${activeMoves}) m ON m.id=i.id GROUP BY b.id
    )
    SELECT (SELECT count(*)::int FROM matched) AS total,
      coalesce(json_agg(details ORDER BY "createdAt" DESC,id),'[]') AS items FROM details`);
  return { ...result!, page, pageSize };
}
