import { randomInt } from "node:crypto";
import {
  AppError,
  conflict,
  sql,
  type Transaction,
} from "../../platform/db.js";

const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

async function taken(tx: Transaction, code: string) {
  const [match] =
    await tx.query(sql`SELECT 1 FROM video_x.import_items WHERE local_identifier=${code}
    OR upper(btrim(normalize(draft->>'identifier', NFKC)))=${code} UNION ALL
    SELECT 1 FROM video_x.media_identifiers WHERE normalized_value=${code} LIMIT 1`);
  return !!match;
}

export async function allocateLocalIdentifier(tx: Transaction) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code =
      "VX-" +
      Array.from(
        { length: 8 },
        () => alphabet[randomInt(alphabet.length)],
      ).join("");
    if (!(await taken(tx, code))) return code;
  }
  throw new AppError(409, "NUMBER_BUSY", "未能分配唯一编号，请重试。");
}

// A preview never reserves a number or changes the draft's reviewed state.
export async function assertNumberAvailable(tx: Transaction, code: string) {
  if (await taken(tx, code))
    throw new AppError(409, "NUMBER_TAKEN", "该编号已被使用，请重新生成编号。");
}

export async function checkNumberDraft(
  tx: Transaction,
  id: string,
  revision: number,
) {
  const [row] = await tx.query<{
    identifier: string | null;
    local_identifier: string | null;
  }>(sql`
    SELECT i.local_identifier,i.draft->>'identifier' AS identifier
    FROM video_x.import_items i
    WHERE i.id=${id} AND i.revision=${revision} AND i.stage<>'published' AND i.merged_into_id IS NULL
      AND NOT (i.draft ? 'editionTarget')
      AND NOT EXISTS(SELECT 1 FROM video_x.import_lookups l WHERE l.item_id=i.id AND l.state IN ('queued','running'))
      AND NOT EXISTS(SELECT 1 FROM video_x.import_move_runs run WHERE i.id=ANY(run.members) AND run.state IN ('queued','running','cleanup'))
    FOR UPDATE OF i`);
  if (!row) throw conflict();
  return row;
}

export async function fillLocalIdentifier(
  tx: Transaction,
  id: string,
  revision: number,
) {
  await tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`);
  const row = await checkNumberDraft(tx, id, revision);
  if (row.identifier?.trim()) {
    if (row.identifier === row.local_identifier) return;
    throw new AppError(409, "HAS_IDENTIFIER", "草稿已有编号，请保留原编号。");
  }
  const identifier =
    row.local_identifier ?? (await allocateLocalIdentifier(tx));
  await tx.query(sql`UPDATE video_x.import_items SET local_identifier=${identifier},draft=jsonb_set(draft,'{identifier}',to_jsonb(${identifier}::text)),
    draft_revision=draft_revision+1,reviewed_revision=null,reviewed_at=null,reviewed_by=null,stage=CASE WHEN stage='ready' THEN 'probed' ELSE stage END WHERE id=${id}`);
}
