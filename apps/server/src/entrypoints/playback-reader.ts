import { readFile } from "node:fs/promises";
import { createHostPlaybackReader } from "../modules/playback/host-reader.js";

const { port, roots, token } = JSON.parse(
  await readFile(process.argv[2]!, "utf8"),
);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid playback reader port");
const app = createHostPlaybackReader(roots, token);
await app.listen({ host: "127.0.0.1", port });
