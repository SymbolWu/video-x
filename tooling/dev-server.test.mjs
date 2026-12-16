import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { artworkClient } from "./dev-artwork.mjs";
import { devConfig } from "./dev-config.mjs";
import { checkDevPort, pendingDevMigrations } from "./dev-preflight.mjs";
import journal from "../apps/server/migrations/meta/_journal.json" with { type: "json" };
import { artTarget, dbTarget } from "./deployment-layout.mjs";

test("a second API stops before watch mode without disturbing the listener", async (t) => {
  const running = createServer();
  t.after(() => {
    if (running.listening) running.close();
  });
  await once(running.listen(0, "127.0.0.1"), "listening");
  const { port } = running.address();
  await assert.rejects(checkDevPort(port), /端口 .* 已被占用/);
  assert.ok(running.listening);
  await new Promise((resolve) => running.close(resolve));
  await checkDevPort(port);
  await checkDevPort(port);
});

test("dev warns about missing migrations without writing to the shared database", async () => {
  const pool = (entries) => ({
    async query(statement) {
      assert.match(
        statement,
        /^SELECT created_at FROM drizzle\.__drizzle_migrations$/,
      );
      return {
        rows: entries.map(({ when }) => ({ created_at: String(when) })),
      };
    },
  });
  const applied = journal.entries.filter(
    ({ tag }) => tag !== "0012_tag_topics",
  );
  assert.deepEqual(await pendingDevMigrations(pool(applied)), [
    "0012_tag_topics",
  ]);
  assert.deepEqual(await pendingDevMigrations(pool(journal.entries)), []);
});

function fixture() {
  const art = { type: "volume", source: "artwork", target: artTarget };
  const compose = {
    name: "video-x-test",
    volumes: {
      postgres: { name: "video-x-test_postgres", external: true },
      artwork: { name: "video-x-test_artwork", external: true },
    },
    services: {
      db: {
        volumes: [{ type: "volume", source: "postgres", target: dbTarget }],
      },
      api: {
        volumes: [art],
        environment: {
          DATABASE_URL: "postgresql://dev:p%40ss@db:5432/video_x",
          VIDEO_X_PLAYBACK_READER_URL: "http://host.docker.internal:5276",
          VIDEO_X_PLAYBACK_READER_TOKEN: "test-token",
          ALLOWED_ORIGINS: "http://localhost:8280",
          HOST: "0.0.0.0",
        },
      },
      worker: { volumes: [art] },
      "media-db-relay": {
        ports: [
          {
            target: 5432,
            protocol: "tcp",
            host_ip: "127.0.0.1",
            published: "15432",
          },
        ],
      },
    },
  };
  const host = {
    roots: { "/alias": "/local/test" },
    mediaJobs: {
      environment: "test",
      databaseUrl: "postgresql://dev:p%40ss@127.0.0.1:15432/video_x",
      primaryRoot: "/media/library",
      workspace: "/workspace",
      storageLayout: { targets: [] },
    },
  };
  return { compose, host };
}

test("dev API shares test data and uses local origins and reader roots", () => {
  const { compose, host } = fixture();
  const { env, roots, volume } = devConfig(compose, host);
  assert.equal(env.DATABASE_URL, host.mediaJobs.databaseUrl);
  assert.equal(env.TEST_DATABASE_URL, undefined);
  assert.equal(env.HOST, "127.0.0.1");
  assert.equal(env.PORT, "5120");
  assert.equal(env.VIDEO_X_PLAYBACK_READER_URL, undefined);
  assert.equal(env.VIDEO_X_PLAYBACK_READER_TOKEN, undefined);
  assert.deepEqual(env.ALLOWED_ORIGINS.split(",").sort(), [
    "http://127.0.0.1:5180",
    "http://127.0.0.1:5181",
    "http://localhost:5180",
    "http://localhost:5181",
  ]);
  assert.deepEqual(roots, {
    "/alias": "/local/test",
    "/media/library": "/workspace",
  });
  assert.equal(volume, "video-x-test_artwork");
});

test("dev startup rejects a different project, volume, relay or database", () => {
  for (const change of [
    (c) => (c.name = "video-x-production"),
    (c) => (c.volumes.postgres.name = "video-x-production_postgres"),
    (c) => (c.volumes.artwork.name = "video-x-production_artwork"),
    (c) => (c.services["media-db-relay"].ports[0].published = "15433"),
    (c) => (c.services["media-db-relay"].ports[0].host_ip = "0.0.0.0"),
    (c) => (c.services.api.environment.DATABASE_URL += "?host=other"),
    (_, h) => (h.mediaJobs.environment = "production"),
    (_, h) => (h.mediaJobs.databaseUrl += "_other"),
  ]) {
    const { compose, host } = fixture();
    change(compose, host);
    assert.throws(() => devConfig(compose, host));
  }
});

test("dev artwork keeps concurrent reads in order and rejects paths outside the store", async (t) => {
  const path = await mkdtemp(join(tmpdir(), "video-x-dev-art-"));
  const helper = spawn(process.execPath, ["tooling/dev-artwork.mjs", path]);
  const exit = once(helper, "exit");
  t.after(async () => {
    helper.stdin.end();
    await exit;
    await rm(path, { recursive: true, force: true });
  });
  const art = artworkClient(helper, path);
  assert.equal(await art.state(), "writable");
  const keys = ["a".repeat(64), "b".repeat(64)];
  const images = [Buffer.alloc(180000, 255), Buffer.from([0, 1, 2])];
  await Promise.all(keys.map((key, i) => art.write(key, images[i])));
  await assert.rejects(art.read("../not-an-image"));
  await assert.rejects(art.write("../not-an-image", images[0]));
  assert.deepEqual(await Promise.all(keys.map(art.read)), images);
});
