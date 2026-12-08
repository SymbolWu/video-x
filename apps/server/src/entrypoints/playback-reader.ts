import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { isAbsolute } from "node:path";
import { createHostPlaybackReader } from "../modules/playback/host-reader.js";

const { port, roots, token, ffprobe } = JSON.parse(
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
const app = createHostPlaybackReader(roots, token, binary);
await app.listen({ host: "127.0.0.1", port });
