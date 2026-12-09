import type { Database } from "../../platform/db.js";
import { localMediaFilesystem } from "./media-reader.js";
import { recoverMoves, runMove } from "./moves.js";
import { runScan } from "./scan.js";

export async function startMediaJobs(
  db: Database,
  root: string,
  filesystem = localMediaFilesystem,
) {
  await db.boss.work<{ batchId: string }>("media.scan", async (jobs) => {
    for (const job of jobs)
      await runScan(db, job.data.batchId, root, filesystem);
  });
  await db.boss.work<{ id: string }>("media.move", async (jobs) => {
    for (const job of jobs)
      await runMove(db, root, job.data.id, undefined, filesystem);
  });
  await recoverMoves(db);
}
