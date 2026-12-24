import { PublishTiming, timed, type Delivery } from "./publish-timing.js";
import path from "node:path";
import {
  Database,
  sql,
  conflict,
  type Transaction,
} from "../../platform/db.js";
import {
  localMediaFilesystem,
  MediaReader,
  type MediaFilesystem,
} from "./media-reader.js";
import { Imports } from "./service.js";
import { checkDraftSelections, checkSourceTags } from "../sources/service.js";
import { checkAvailableTags } from "../catalog/dictionary.js";
import {
  activeInbox,
  layout,
  maybeStat,
  problem,
  targetFor,
  listDirectory,
  directoryOccupancy,
} from "./layout.js";
import { filePlans, stageFile, cleanSource } from "./move-files.js";
export const inDownload = (root: string, relative: string) => {
  const cfg = layout(root);
  return !!cfg?.inbox && relative.startsWith(cfg.inbox + "/");
};
type MoveDraft = {
  draft: Parameters<typeof checkDraftSelections>[0] & {
    editionTarget?: unknown;
  };
  reviewed_revision: string | null;
  draft_revision: string;
};
async function checkBeforeMove(tx: Transaction, row: MoveDraft) {
  if (!row.reviewed_revision || row.reviewed_revision !== row.draft_revision)
    throw problem("请先人工核对全部待发布草稿。");
  if (!row.draft.editionTarget) {
    checkDraftSelections(row.draft);
    await checkAvailableTags(tx, row.draft.tagIds ?? []);
    await checkSourceTags(tx, row.draft);
  }
}
export async function queueMove(
  tx: Transaction,
  root: string,
  id: string,
  expected: number,
  profile: string,
  reader = new MediaReader(),
) {
  const [prior] = await tx.query(
    sql`SELECT id,state FROM video_x.import_move_runs WHERE ${id}::uuid=ANY(members) AND state NOT IN ('done','cancelled') ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
  );
  const timing = PublishTiming.current();
  if (prior) {
    if (timing) timing.runId = prior.id;
    if (prior.state === "failed") {
      const members =
        await tx.query<MoveDraft>(sql`SELECT i.draft,i.reviewed_revision,i.draft_revision FROM video_x.import_items i
        JOIN video_x.import_move_runs r ON i.id=ANY(r.members)
        WHERE r.id=${prior.id} ORDER BY i.id FOR UPDATE OF i`);
      for (const member of members) await checkBeforeMove(tx, member);
      // A retry from an older client or the intake queue must not submit the
      // same full directory again. The existing plan already reserves one slot.
      if (members.some((member) => member.draft.editionTarget))
        await checkCapacity(tx, root, prior.id, { retry: reader });
    }
    if (prior.state === "failed" || prior.state === "cleanup") {
      await tx.query(
        sql`UPDATE video_x.import_move_runs SET state=CASE WHEN state='failed' THEN 'queued' ELSE state END,error=null WHERE id=${prior.id}`,
      );
      await tx.enqueue("media.move", { id: prior.id });
    } else if (timing) timing.outcome = "inProgress";
    return true;
  }
  const [current] = await tx.query(
    sql`SELECT draft->'group'->>'id' grp,published_media_id,revision::int FROM video_x.import_items WHERE id=${id}`,
  );
  if (!current || current.published_media_id) return false;
  if (current.revision !== expected) throw conflict();
  const rows = await tx.query<
    MoveDraft & {
      id: string;
      source_mount: string;
      requires_move: boolean;
      target_path: string | null;
      relative_path: string | null;
      mount_path: string;
      expected_marker: string;
    }
  >(
    sql`SELECT s.mount_path source_mount,b.requires_move,i.id,i.reviewed_revision,i.draft_revision,i.draft,p.target_path,r.mount_path,r.expected_marker,f.relative_path FROM video_x.import_items i LEFT JOIN video_x.import_move_plans p ON p.item_id=i.id LEFT JOIN video_x.import_item_files b ON b.item_id=i.id LEFT JOIN video_x.media_files f ON f.id=b.file_id LEFT JOIN video_x.storage_roots s ON s.id=f.root_id LEFT JOIN video_x.storage_roots r ON r.id=p.target_root WHERE ${current.grp ? sql`i.draft->'group'->>'id'=${current.grp}` : sql`i.id=${id}`} ORDER BY i.id FOR UPDATE OF i`,
  );
  for (const row of rows) {
    if (
      !row.target_path &&
      (row.requires_move ||
        (row.source_mount === root &&
          inDownload(root, row.relative_path ?? "")))
    )
      throw problem("请先设置下载文件的整理目标。");
  }
  if (!rows.some((row) => row.target_path)) return false;
  for (const row of rows) {
    await checkBeforeMove(tx, row);
    if (
      row.target_path &&
      (await reader.read(
        "exists",
        row.mount_path,
        row.target_path,
        row.expected_marker,
      ))
    )
      throw problem("目标已有同名文件：" + path.basename(row.target_path));
  }
  const ids = rows.map((r) => r.id);
  // Snapshot the user's move decision only on first submission. A retry of a
  // previous copy job must never acquire permission to remove its source.
  const inbox = await activeInbox(tx, root);
  const moveIds = rows
    .filter(
      (row) =>
        inbox &&
        row.requires_move &&
        !row.draft.editionTarget &&
        row.source_mount === inbox.mount &&
        row.mount_path === inbox.mount &&
        row.relative_path?.startsWith(inbox.dir + "/"),
    )
    .map((row) => row.id);
  const [run] = await tx.query(
    sql`INSERT INTO video_x.import_move_runs(item_id,profile_id,members,state) VALUES(${id},${profile},ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid),'queued') RETURNING id`,
  );
  await tx.query(
    sql`UPDATE video_x.import_move_plans SET run_id=${run!.id},
        scratch=CASE WHEN source_root=target_root AND scratch IS NULL AND verified IS NULL
          AND item_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(moveIds)}::jsonb)::uuid)
          THEN jsonb_build_object('moveFrom', ${inbox?.dir ?? null}::text) ELSE scratch END
      WHERE item_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid)`,
  );
  if (timing) timing.runId = run!.id;
  await tx.enqueue("media.move", { id: run!.id });
  return true;
}
async function checkCapacity(
  db: Pick<Transaction, "query">,
  root: string,
  run: string,
  source: { retry: MediaReader } | { worker: MediaFilesystem },
) {
  const files = await filePlans(db, run),
    dirs = new Set<string>();
  for (const p of files) {
    if ("retry" in source && (!p.retain_source || p.scratch || p.verified))
      continue;
    const t = targetFor(root, p.target_key);
    const folder =
      path.dirname(p.target_path) === "." ? "" : path.dirname(p.target_path);
    const key = p.target_mount + "/" + folder;
    if (dirs.has(key) || !t.limit) continue;
    dirs.add(key);
    let disk;
    if ("retry" in source) {
      disk = await source.retry.read(
        "entries",
        p.target_mount,
        folder,
        p.target_marker,
      );
    } else {
      const mount = source.worker.root(p.target_mount, "read");
      disk = (await maybeStat(path.join(mount, folder)))
        ? await listDirectory(mount, folder)
        : [];
    }
    const { total } = await directoryOccupancy(
      db,
      p.target_mount,
      folder,
      disk,
    );
    if (total > t.limit)
      throw problem(`目标目录视频数量超过 ${t.limit} 个，请重新选择目录。`);
  }
}
export async function runMove(
  db: Database,
  root: string,
  id: string,
  step?: (bytes: number) => Promise<void>,
  filesystem = localMediaFilesystem,
  job?: Delivery,
) {
  const timing = new PublishTiming("move", job);
  timing.runId = id;
  return timing.track(() =>
    executeMove(db, root, id, step, filesystem, timing),
  );
}

async function executeMove(
  db: Database,
  root: string,
  id: string,
  step: ((bytes: number) => Promise<void>) | undefined,
  filesystem: MediaFilesystem,
  timing: PublishTiming,
) {
  const lock = await db.pool.connect();
  try {
    await lock.query("SELECT pg_advisory_lock(hashtextextended($1,17))", [id]);
    timing.next("preflight");
    const [run] = await db.query(
      sql`SELECT run.*,i.draft->'editionTarget'->'replacement'->>'editionId' AS replacement_id
      FROM video_x.import_move_runs run JOIN video_x.import_items i ON i.id=run.item_id WHERE run.id=${id}`,
    );
    if (!run || !["queued", "running", "cleanup"].includes(run.state)) {
      timing.outcome = "skipped";
      return;
    }
    timing.itemId = run.item_id;
    let cleanup = run.state === "cleanup";
    try {
      if (run.state !== "cleanup") {
        await db.query(
          sql`UPDATE video_x.import_move_runs SET state='running',error=null WHERE id=${id}`,
        );
        if (!run.replacement_id)
          await checkCapacity(db, root, id, { worker: filesystem });
        else {
          const [valid] = await db.query(sql`
            SELECT 1 FROM video_x.editions old
            JOIN video_x.edition_parts part ON part.edition_id=old.id AND part.part_no=1
            JOIN video_x.media_files file ON file.id=part.file_id
            JOIN video_x.import_move_plans plan ON plan.item_id=${run.item_id}
            WHERE old.id=${run.replacement_id} AND old.archived_at IS NULL
              AND file.root_id=plan.target_root
              AND regexp_replace(file.relative_path,'[^/]+$','')=regexp_replace(plan.target_path,'[^/]+$','')`);
          if (!valid) throw problem("原版本的文件位置已变更，请重新选择。");
        }
        timing.next("prepare");
        for (const p of await filePlans(db, id)) {
          timing.files++;
          timing.bytes += Number(p.size_bytes);
          await stageFile(db, root, p, filesystem, step);
        }
        timing.next("publish");
        await db.transaction(async (tx) => {
          await timed("publishLock", () =>
            tx.query(sql`SELECT pg_advisory_xact_lock(72649009)`),
          );
          await tx.query(
            sql`UPDATE video_x.media_files f SET root_id=p.target_root,relative_path=p.target_path,mtime_ns=(p.verified->>'mtime')::bigint,last_seen_at=now() FROM video_x.import_move_plans p WHERE p.file_id=f.id AND p.run_id=${id} AND p.verified IS NOT NULL`,
          );
          const [draft] = await tx.query(
            sql`SELECT revision::int FROM video_x.import_items WHERE id=${run.item_id}`,
          );
          await new Imports(
            db,
            root,
            new MediaReader(undefined, filesystem),
          ).decideTx(tx, run.item_id, draft!.revision, run.profile_id, true);
          await tx.query(
            sql`UPDATE video_x.import_move_runs SET state='cleanup',error=null WHERE id=${id}`,
          );
        });
      }
      cleanup = true;
      timing.next("cleanup");
      for (const p of await filePlans(db, id))
        await cleanSource(db, root, p, filesystem);
      timing.next("finish");
      await db.query(
        sql`UPDATE video_x.import_move_runs SET state='done',error=null WHERE id=${id}`,
      );
      timing.outcome = "done";
    } catch (e) {
      timing.fail(e, cleanup);
      const code = (e as NodeJS.ErrnoException).code;
      const msg =
        code === "EEXIST"
          ? "目标已有同名文件。"
          : code === "ENOSPC"
            ? "目标盘空间不足。"
            : e instanceof Error
              ? e.message
              : "整理失败，请检查文件后重试。";
      await db.query(
        sql`UPDATE video_x.import_move_runs SET state=CASE WHEN state='cleanup' THEN state ELSE 'failed' END,error=${msg.slice(0, 350)} WHERE id=${id}`,
      );
    }
  } finally {
    try {
      await lock.query("SELECT pg_advisory_unlock(hashtextextended($1,17))", [
        id,
      ]);
    } finally {
      lock.release();
    }
  }
}
export async function recoverMoves(db: Database) {
  const runs = await db.query(
    sql`SELECT id FROM video_x.import_move_runs WHERE state IN ('queued','running','cleanup')`,
  );
  for (const r of runs) await db.boss.send("media.move", { id: r.id });
}
