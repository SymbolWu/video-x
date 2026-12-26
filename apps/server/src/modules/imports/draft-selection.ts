import type { Static } from "@sinclair/typebox";
import type { DeleteDrafts } from "@video-x/contracts";
import {
  Database,
  AppError,
  sql,
  type Transaction,
} from "../../platform/db.js";

// Validate against the database, including members on other pages and older drafts without a cached total.
export async function checkWholeWorks(
  tx: Transaction,
  members: { id: string }[],
) {
  const [invalid] =
    await tx.query(sql`WITH picked AS (SELECT id FROM jsonb_to_recordset(${JSON.stringify(members)}::jsonb) AS p(id uuid)),
    selected AS (SELECT i.id,i.draft->'group'->>'id' AS grp FROM video_x.import_items i JOIN picked USING(id))
    SELECT 1 FROM video_x.import_items other
    WHERE (other.draft->'group'->>'id' IN (SELECT grp FROM selected) AND other.id NOT IN (SELECT id FROM picked))
      OR (other.id IN (SELECT id FROM picked) AND EXISTS(SELECT 1 FROM video_x.import_move_runs run
        WHERE other.id=ANY(run.members) AND run.state IN ('queued','running','cleanup'))) LIMIT 1`);
  if (invalid)
    throw new AppError(
      409,
      "INCOMPLETE_WORK",
      "请选中整个分集容器，并等待整理任务完成。",
    );
}

// Only direct appends retain the download and own a single, disposable draft.
// Keep the plan and all recovery metadata once the worker has staged anything.
const untouchedAppend = sql`i.draft->'editionTarget' ? 'download'
  AND NOT (i.draft->'editionTarget' ? 'replacement')
  AND i.published_media_id IS NULL AND i.published_edition_id IS NULL
  AND mp.scratch IS NULL AND mp.verified IS NULL AND NOT mp.cleaned`;

export const canCancelAppend = sql`(${untouchedAppend} AND mr.state='failed'
  AND mp.run_id=mr.id AND mr.item_id=i.id AND mr.members=ARRAY[i.id])`;

export async function deleteDrafts(
  db: Database,
  { members }: Static<typeof DeleteDrafts>,
) {
  return db.transaction(async (tx) => {
    // Use the same lock order as binding, grouping, moving and publishing.
    await tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`);
    const picked = sql`SELECT * FROM jsonb_to_recordset(${JSON.stringify(members)}::jsonb) AS p(id uuid,revision bigint)`;
    const locked = await tx.query(sql`SELECT i.id FROM video_x.import_items i
      WHERE i.stage <> 'published' AND i.merged_into_id IS NULL
        AND (i.id,i.revision) IN (${picked})
      ORDER BY i.id FOR UPDATE`);
    if (locked.length !== members.length)
      throw new AppError(
        409,
        "REVISION_CONFLICT",
        "草稿已变更、发布或删除。未删除任何草稿，请刷新后重新选择。",
      );
    await checkWholeWorks(tx, members);
    // Binding a scanned file can leave a hidden, cancelled scan row pointing at the manual draft.
    const ids = sql`WITH picked AS (${picked}) SELECT id FROM picked UNION ALL
      SELECT id FROM video_x.import_items WHERE merged_into_id IN (SELECT id FROM picked) AND execution_status='cancelled' `;
    // A previous change of target may already have detached a cancelled run.
    // All changes here roll back if any selected draft is still busy.
    await tx.query(sql`UPDATE video_x.import_move_plans mp SET run_id=NULL
      FROM video_x.import_items i, video_x.import_move_runs mr
      WHERE mp.item_id=i.id AND i.id IN (${ids}) AND ${canCancelAppend}`);
    await tx.query(sql`DELETE FROM video_x.import_move_runs mr
      USING video_x.import_items i, video_x.import_move_plans mp
      WHERE i.id IN (${ids}) AND mp.item_id=i.id AND mp.run_id IS NULL
        AND mr.item_id=i.id AND mr.members=ARRAY[i.id]
        AND mr.state IN ('failed','cancelled') AND ${untouchedAppend}`);
    const [blocked] = await tx.query(sql`WITH selected AS (${ids})
      SELECT 1 WHERE EXISTS (SELECT FROM video_x.import_lookups WHERE item_id IN (SELECT id FROM selected) AND state IN ('queued','running'))
      OR EXISTS (SELECT FROM video_x.import_move_runs r JOIN selected s ON s.id=ANY(r.members))
      OR EXISTS (SELECT FROM video_x.import_move_plans WHERE item_id IN (SELECT id FROM selected) AND run_id IS NOT NULL)
      OR EXISTS (SELECT FROM video_x.import_items i JOIN video_x.import_batches b ON b.id=i.batch_id
        WHERE i.id IN (SELECT id FROM selected) AND b.mode='scan' AND b.finished_at IS NULL)`);
    if (blocked)
      throw new AppError(
        409,
        "DRAFT_BUSY",
        "请等待扫描、抓取完成，或先处理已提交的整理任务。未删除任何草稿。",
      );
    await tx.query(
      sql`DELETE FROM video_x.import_move_plans WHERE item_id IN (${ids}) AND run_id IS NULL`,
    );
    await tx.query(
      sql`DELETE FROM video_x.import_lookups WHERE item_id IN (${ids})`,
    );
    await tx.query(
      sql`DELETE FROM video_x.import_item_files WHERE item_id IN (${ids})`,
    );
    await tx.query(sql`DELETE FROM video_x.import_items WHERE id IN (${ids})`);
    return { count: locked.length };
  });
}
