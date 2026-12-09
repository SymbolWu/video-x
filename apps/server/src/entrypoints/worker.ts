import { Database } from "../platform/db.js";
import { config } from "../platform/config.js";
import { runLookup } from "../modules/sources/service.js";
import { startMediaJobs } from "../modules/imports/media-jobs.js";
const mediaJobOwner = process.env.VIDEO_X_MEDIA_JOB_OWNER ?? "worker";
if (mediaJobOwner !== "worker" && mediaJobOwner !== "host")
  throw Error("Invalid media job owner");
const db = new Database(config.databaseUrl, true);
db.boss.on("error", (error) => console.error("worker error", error.message));
await db.boss.start();
await db.boss.work<{ mediaId: string; revision: number }>(
  "catalog.changed",
  async (jobs) => {
    for (const job of jobs)
      console.log(
        JSON.stringify({
          event: "catalog.changed",
          jobId: job.id,
          ...job.data,
        }),
      );
  },
);
await db.boss.work<{ id: string }>("metadata.lookup", async (jobs) => {
  for (const job of jobs) await runLookup(db, job.data.id);
});
if (mediaJobOwner === "worker") await startMediaJobs(db, config.mediaRoot);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    void db.close().then(() => process.exit(0));
  });
console.log("video-x worker ready; media job owner: " + mediaJobOwner);
