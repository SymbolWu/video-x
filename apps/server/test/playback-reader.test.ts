import assert from "node:assert/strict";
import {
  mkdtemp,
  realpath,
  rename,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import Fastify from "fastify";
import type { Database } from "../src/platform/db.js";
import { createHostPlaybackReader } from "../src/modules/playback/host-reader.js";
import { openVideo } from "../src/modules/imports/files.js";
import { Playback } from "../src/modules/playback/service.js";
import {
  PlaybackMedia,
  playbackMediaHeader,
  type MediaSource,
} from "../src/modules/playback/media-source.js";

test(
  "macOS opens canonically equivalent media names and still rejects symlinks",
  {
    skip: process.platform !== "darwin",
  },
  async (t) => {
    const root = await mkdtemp(join(tmpdir(), "video-x-media-path-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const filename = "café.mp4";
    const target = join(root, filename);
    await writeFile(target, "contents");
    const actual = await realpath(target);
    const alternative = actual.endsWith(filename)
      ? filename.normalize("NFD")
      : filename;
    assert.ok(!actual.endsWith(alternative));
    const { file } = await openVideo(root, alternative);
    await file.close();
    await symlink(filename, join(root, "linked.mp4"));
    await assert.rejects(openVideo(root, "linked.mp4"), {
      code: "ROOT_OFFLINE",
    });
  },
);

test("host playback reader checks identity, serves byte ranges and reopens a remounted root", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "video-x-reader-test-"));
  const root = join(dir, "volume");
  const mount = "/legacy/test";
  const token = "test-playback-reader-secret-at-least-32-characters";
  const marker = "92a84f01-7527-4981-ba49-67b33272379b";
  const video = join(dir, "fixture.mp4");
  await writeFile(video, "0123456789");
  await writeFile(join(dir, ".video-x-root"), marker);
  await symlink(dir, root);
  const file = await stat(video, { bigint: true });
  const source: MediaSource = {
    mount_path: mount,
    expected_marker: marker,
    relative_path: "fixture.mp4",
    size_bytes: file.size.toString(),
    mtime_ns: file.mtimeNs.toString(),
    container_format: "mp4",
  };
  const host = createHostPlaybackReader({ [mount]: root }, token);
  const address = await host.listen({ host: "127.0.0.1", port: 0 });
  const media = new PlaybackMedia({
    VIDEO_X_PLAYBACK_READER_URL: address,
    VIDEO_X_PLAYBACK_READER_TOKEN: token,
    VIDEO_X_PLAYBACK_READER_ROOTS: JSON.stringify([mount]),
  });
  const proxy = Fastify({ exposeHeadRoutes: false });
  proxy.route({
    method: ["GET", "HEAD"],
    url: "/stream",
    handler: (req, reply) => media.send(req, reply, source),
  });
  t.after(async () => {
    await Promise.all([host.close(), proxy.close()]);
    await rm(dir, { recursive: true, force: true });
  });
  const request = (fields: Partial<MediaSource>, secret: string) =>
    host.inject({
      method: "HEAD",
      url: "/media",
      headers: {
        authorization: `Bearer ${secret}`,
        [playbackMediaHeader]: Buffer.from(
          JSON.stringify({ ...source, ...fields }),
        ).toString("base64url"),
      },
    });
  assert.equal((await request({}, "wrong")).statusCode, 401);
  assert.equal((await request({ mount_path: "/tmp" }, token)).statusCode, 403);
  assert.equal(
    (await request({ relative_path: "../outside.mp4" }, token)).statusCode,
    400,
  );
  await assert.rejects(media.check({ ...source, size_bytes: "2" }), {
    code: "FILE_UNAVAILABLE",
  });
  await assert.rejects(
    media.check({
      ...source,
      expected_marker: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    }),
    { code: "FILE_UNAVAILABLE" },
  );
  const range = () =>
    proxy.inject({ url: "/stream", headers: { range: "bytes=2-5" } });
  const partial = await range();
  assert.equal(partial.statusCode, 206);
  assert.equal(partial.headers["content-range"], "bytes 2-5/10");
  assert.equal(partial.body, "2345");
  assert.equal(
    (await proxy.inject({ method: "HEAD", url: "/stream" })).headers[
      "content-length"
    ],
    "10",
  );
  const invalid = await proxy.inject({
    url: "/stream",
    headers: { range: "bytes=20-" },
  });
  assert.equal(invalid.statusCode, 416);
  assert.equal(invalid.headers["content-range"], "bytes */10");
  await rename(root, root + "-offline");
  await assert.rejects(media.check(source), { code: "MEDIA_ROOT_OFFLINE" });
  await rename(root + "-offline", root);
  await media.check(source);
  assert.equal((await range()).body, "2345");

  await t.test(
    "an independent intake root can plan playback through the host",
    async () => {
      const registered = {
        ...source,
        edition: "edition",
        part: "part",
        parts: 1,
        duration_ms: "2000",
        probe_status: "succeeded",
        availability: "present",
        bound_content_revision: "1",
        content_revision: "1",
      };
      const rows = [[], [registered], []];
      const db = { query: async () => rows.shift() } as unknown as Database;
      const playback = new Playback(db, join(dir, "test-intake"), media);
      const plan = await playback.plan(db, "profile", {
        mediaId: "media",
        intent: "play",
      });
      assert.equal(plan.partId, registered.part);
      assert.equal(plan.durationMs, 2000);
    },
  );
});
