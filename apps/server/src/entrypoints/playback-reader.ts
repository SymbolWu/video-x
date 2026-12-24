import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { isAbsolute } from "node:path";
import { createHostPlaybackReader } from "../modules/playback/host-reader.js";
import { configureHostMediaJobs } from "../modules/imports/host-media-jobs.js";
import { startMediaJobs } from "../modules/imports/media-jobs.js";
import { Database } from "../platform/db.js";

const { port, roots, token, ffprobe, mediaJobs } = JSON.parse(
  await readFile(process.argv[2]!, "utf8"),
);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid playback reader port");
if (
  ffprobe !== undefined &&
  (typeof ffprobe !== "string" || !isAbsolute(ffprobe))
)
  throw Error("Invalid host FFprobe path");
const binary =
  ffprobe ??
  ["/opt/homebrew/bin/ffprobe", "/usr/local/bin/ffprobe"].find((candidate) =>
    existsSync(candidate),
  );
const jobs =
  mediaJobs === undefined
    ? undefined
    : configureHostMediaJobs(mediaJobs, roots, binary);
if (jobs) process.env.VIDEO_X_STORAGE_LAYOUT = jobs.layoutJson;
const app = createHostPlaybackReader(roots, token, binary, jobs);
const db = jobs && new Database(jobs.databaseUrl, true);
try {
  await app.listen({ host: "127.0.0.1", port });
  if (jobs && db) {
    db.boss.on("error", (error) =>
      console.error("media queue error", error.message),
    );
    await db.boss.start();
    await startMediaJobs(db, jobs.primaryRoot, jobs.filesystem);
  }
} catch (error) {
  await app.close();
  await db?.close();
  throw error;
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    void Promise.all([app.close(), db?.close()]).then(() => process.exit(0));
  });
