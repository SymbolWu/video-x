import type { Static } from "@sinclair/typebox";
import type { SpecialEdit, SpecialWork } from "@video-x/contracts";
import {
  AppError,
  conflict,
  sql,
  type Transaction,
} from "../../platform/db.js";

export const draftWorkId = sql`coalesce((i.draft->'group'->>'id')::uuid,i.id)`;
type Work = Static<typeof SpecialWork> & { positions: number[] };

// Keep the import slots for a grouped draft together. Only the parent takes a
// catalog slot after publication. Episode numbers always come from the work.
export async function readWorks(tx: Transaction, id: string) {
  return tx.query<Work>(sql`
  SELECT works.* FROM (
    SELECT m.id,m.title,false AS draft,m.id AS "editorId",
      (SELECT count(*)::int FROM video_x.media_items e WHERE e.parent_id=m.id AND e.archived_at IS NULL AND e.published_at IS NOT NULL) AS "episodeCount",
      ARRAY(SELECT mi.asset_id FROM video_x.media_items x JOIN video_x.media_images mi ON mi.media_id=x.id
        JOIN video_x.assets a ON a.id=mi.asset_id AND a.state='ready'
        WHERE (x.id=m.id OR x.parent_id=m.id) AND x.archived_at IS NULL AND x.published_at IS NOT NULL
        AND mi.purpose IN ('backdrop','poster')
        ORDER BY (mi.purpose='backdrop') DESC,x.episode_number NULLS FIRST,mi.position) AS covers,
      ARRAY[m.special_position] AS positions
    FROM video_x.media_items m WHERE m.special_id=${id} AND m.parent_id IS NULL AND m.archived_at IS NULL AND m.published_at IS NOT NULL
      AND (m.kind<>'group' OR EXISTS(SELECT 1 FROM video_x.media_items e WHERE e.parent_id=m.id AND e.archived_at IS NULL AND e.published_at IS NOT NULL))
    UNION ALL
    SELECT ${draftWorkId},coalesce(min(i.draft->'group'->>'title'),min(i.draft->>'title'),''),true,
      (array_agg(i.id ORDER BY (i.draft->'group'->>'position')::int))[1],
      count(i.draft->'group')::int,ARRAY[]::uuid[],array_agg(i.special_position ORDER BY i.special_position)
    FROM video_x.import_items i WHERE i.special_id=${id} AND i.stage<>'published' AND i.merged_into_id IS NULL
    GROUP BY ${draftWorkId}
  ) works ORDER BY positions[1]`);
}

async function reorder(tx: Transaction, id: string, ids: string[]) {
  const works = await readWorks(tx, id);
  const slots = new Map(works.map((w) => [w.id, w.positions]));
  if (
    ids.length !== slots.size ||
    new Set(ids).size !== ids.length ||
    ids.some((key) => !slots.has(key))
  )
    throw conflict();
  if (works.every((w, i) => w.id === ids[i])) return;
  const [active] =
    await tx.query(sql`SELECT 1 FROM video_x.import_items i WHERE i.special_id=${id} AND
   (EXISTS(SELECT FROM video_x.import_move_runs r WHERE i.id=ANY(r.members) AND r.state IN ('queued','running','cleanup'))
    OR EXISTS(SELECT FROM video_x.import_lookups l WHERE l.item_id=i.id AND l.state IN ('queued','running'))) LIMIT 1`);
  if (active)
    throw new AppError(
      409,
      "SPECIAL_BUSY",
      "特辑内有进行中的整理或抓取任务，请稍后再排序。",
    );
  // Reuse the occupied slots. Archived works keep theirs. Stage changed slots
  // above both maxima to satisfy the two non-deferrable unique indexes.
  const source = ids.flatMap((key) => slots.get(key)!);
  const target = [...source].sort((a, b) => a - b);
  const moves = source
    .map((slot, i) => ({ slot, dest: target[i] }))
    .filter((move) => move.slot !== move.dest);
  const [row] = await tx.query<{ top: number }>(sql`SELECT greatest(
  (SELECT max(special_position) FROM video_x.import_items WHERE special_id=${id}),
  (SELECT max(special_position) FROM video_x.media_items WHERE special_id=${id})) AS top`);
  const top = row!.top;
  const mapping = sql`jsonb_to_recordset(${JSON.stringify(moves)}::jsonb) AS changes(slot int,dest int)`;
  for (const table of [sql`video_x.import_items`, sql`video_x.media_items`]) {
    await tx.query(sql`UPDATE ${table} SET special_position=${top}::int+dest FROM ${mapping}
       WHERE special_id=${id} AND special_position=slot`);
    await tx.query(
      sql`UPDATE ${table} SET special_position=special_position-${top}::int WHERE special_id=${id} AND special_position>${top}`,
    );
  }
}
export async function updateSpecial(
  tx: Transaction,
  id: string,
  input: Static<typeof SpecialEdit>,
) {
  const title = input.title.trim();
  if (!title) throw new AppError(400, "INVALID_SPECIAL", "请填写特辑名称。");
  await tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`);
  if (input.coverId) {
    const [asset] = await tx.query(
      sql`SELECT 1 FROM video_x.assets WHERE id=${input.coverId} AND state='ready' FOR SHARE`,
    );
    if (!asset)
      throw new AppError(400, "INVALID_COVER", "封面不可用，请重新选择图片。");
  }
  const [updated] =
    await tx.query(sql`UPDATE video_x.specials SET title=${title},description=${input.description?.trim() || null},
    category_id=${input.categoryId},cover_asset_id=${input.coverId},revision=revision+1
    WHERE id=${id} AND revision=${input.expectedRevision}
    AND EXISTS(SELECT FROM video_x.categories WHERE id=${input.categoryId} AND archived_at IS NULL) RETURNING id`);
  if (!updated) throw conflict();
  if (input.workIds) await reorder(tx, id, input.workIds);
}
