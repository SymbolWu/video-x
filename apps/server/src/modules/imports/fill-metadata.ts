import type { Static } from "@sinclair/typebox";
import type { FillDraftMetadata, ImportFields } from "@video-x/contracts";
import { validReleaseDate } from "@video-x/contracts/release-date";
import {
  AppError,
  conflict,
  sql,
  type Transaction,
} from "../../platform/db.js";

type Fields = Static<typeof ImportFields>;

async function appendActors(tx: Transaction, draft: Fields, ids: string[]) {
  const actors = await tx.query<{ id: string; name: string; category: string }>(
    sql`SELECT id, full_name AS name, primary_category_id AS category FROM video_x.people
        WHERE id IN (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`,`,
        )}) AND archived_at IS NULL FOR SHARE`,
  );
  if (actors.length !== ids.length)
    throw new AppError(
      400,
      "INVALID_RELATION",
      "部分演员不存在或已归档，请重新选择。",
    );
  // Accepted names are resolved against the draft category at publication.
  const current = new Set(draft.actorIds.map((id) => id.toLowerCase()));
  const names = new Set(draft.sourceNames?.actors.map((name) => name.trim()));
  if (
    actors.some(
      (actor) =>
        current.has(actor.id) ||
        (actor.category === draft.categoryId && names.has(actor.name)),
    )
  )
    return;
  if (draft.actorIds.length + ids.length > 200)
    throw new AppError(400, "ACTOR_LIMIT", "添加后演员超过 200 位。");
  return {
    actorIds: [...draft.actorIds, ...ids.map((id) => id.toLowerCase())],
  };
}

export async function fillDraftMetadata(
  tx: Transaction,
  id: string,
  {
    expectedRevision,
    title,
    releaseDate,
    actorIds,
    supportsChinese,
    covers,
  }: Static<typeof FillDraftMetadata>,
) {
  if (
    [title, releaseDate, actorIds, supportsChinese, covers].filter(
      (value) => value !== undefined,
    ).length !== 1 ||
    (releaseDate !== undefined && !validReleaseDate(releaseDate))
  )
    throw new AppError(400, "INVALID_INPUT", "请指定一项草稿资料并检查参数。");
  const [row] = await tx.query<{ draft: Fields; bound: boolean }>(sql`
    SELECT i.draft, EXISTS(SELECT 1 FROM video_x.import_item_files b WHERE b.item_id=i.id) AS bound
    FROM video_x.import_items i
    WHERE i.id=${id} AND i.revision=${expectedRevision} AND i.stage<>'published' AND i.merged_into_id IS NULL
      AND NOT (i.draft ? 'editionTarget')
      AND NOT EXISTS(SELECT 1 FROM video_x.import_lookups l WHERE l.item_id=i.id AND l.state IN ('queued','running'))
      AND NOT EXISTS(SELECT 1 FROM video_x.import_move_runs run
        WHERE i.id=ANY(run.members) AND run.state IN ('queued','running','cleanup'))
    FOR UPDATE OF i`);
  if (!row) throw conflict();
  let patch: Partial<Fields> | undefined;
  if (title !== undefined) {
    const trimmed = title.trim();
    if (!trimmed) throw new AppError(400, "TITLE_REQUIRED", "请填写作品标题。");
    if (row.draft.title === trimmed) return;
    patch = { title: trimmed };
  } else if (supportsChinese !== undefined) {
    if ((row.draft.supportsChinese ?? null) === supportsChinese) return;
    patch = { supportsChinese };
  } else if (covers) {
    if (!row.bound)
      throw new AppError(409, "FILE_REQUIRED", "未绑定视频文件。");
    const images: Pick<Partial<Fields>, "backdropId" | "posterId"> = {};
    const assets = new Set<string>();
    for (const field of ["backdropId", "posterId"] as const) {
      if (row.draft[field] && !covers.overwrite) continue;
      const asset = covers[field];
      if (!asset)
        throw new AppError(
          400,
          "INVALID_INPUT",
          "请同时提交本次要生成的横版封面和竖版海报。",
        );
      if (row.draft[field] === asset) continue;
      images[field] = asset;
      assets.add(asset);
    }
    if (!assets.size) return;
    const found = await tx.query(
      sql`SELECT id FROM video_x.assets WHERE id IN (${sql.join(
        [...assets].map((id) => sql`${id}`),
        sql`,`,
      )}) AND state='ready' FOR SHARE`,
    );
    if (found.length !== assets.size) throw conflict();
    patch = images;
  } else if (releaseDate) {
    if (!row.bound)
      throw new AppError(409, "FILE_REQUIRED", "未绑定视频文件。");
    if (row.draft.releaseDate || row.draft.releaseYear != null) return;
    patch = { releaseDate, releaseYear: Number(releaseDate.slice(0, 4)) };
  } else if (actorIds) patch = await appendActors(tx, row.draft, actorIds);
  // A skipped item must retain its revision and manual confirmation.
  if (!patch) return;
  await tx.query(sql`UPDATE video_x.import_items SET draft=draft || ${JSON.stringify(patch)}::jsonb,
    draft_revision=draft_revision+1, reviewed_at=null, reviewed_by=null, reviewed_revision=null,
    stage=CASE WHEN stage='ready' THEN 'probed' ELSE stage END WHERE id=${id}`);
}
