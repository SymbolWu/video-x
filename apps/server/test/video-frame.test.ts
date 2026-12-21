import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { MediaReader } from "../src/modules/imports/media-reader.js";
import type { FrameOptions } from "../src/modules/imports/video-frame.js";

test("frame stepping follows variable timestamps, preserves display aspect and detects file changes", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "video-x-frame-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const marker = randomUUID();
  await writeFile(join(root, ".video-x-root"), marker);
  const relative = "variable.mp4",
    path = join(root, relative);
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=s=360x240:r=24:duration=1",
    "-vf",
    "setsar=4/3,select='if(lt(n,12),not(mod(n,4)),not(mod(n,3)))'",
    "-fps_mode",
    "vfr",
    "-c:v",
    "libx264",
    path,
  ]);
  const info = await stat(path, { bigint: true });
  const version = { size: String(info.size), mtime: String(info.mtimeNs) };
  const reader = new MediaReader();
  const take = (mode: FrameOptions["mode"], timeUs: number) =>
    reader.read("frame", root, relative, marker, version, {
      mode,
      timeUs,
      format: "mov",
    });
  const frame = await take("frame", 330000);
  assert.equal(frame.timeUs, 333333);
  const dimensions = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-of",
      "csv=p=0",
      "-show_entries",
      "stream=width,height",
      "-f",
      "jpeg_pipe",
      "pipe:0",
    ],
    { encoding: "utf8", input: Buffer.from(frame.jpeg, "base64") },
  );
  assert.equal(dimensions.trim(), "480,240");
  const next = await take("next", frame.timeUs);
  assert.equal(next.timeUs, 500000);
  assert.equal((await take("next", next.timeUs)).timeUs, 625000);
  assert.deepEqual(await take("previous", next.timeUs), frame);
  await assert.rejects(take("previous", 0), { code: "FRAME_START" });
  await assert.rejects(take("next", 875000), { code: "FRAME_END" });
  await writeFile(path, "changed");
  await assert.rejects(take("frame", 0), { code: "FILE_CHANGED" });
});
