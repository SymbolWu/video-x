import assert from "node:assert/strict";
import { test } from "node:test";
import { testStorageLayout, verifyTestMounts } from "./restore-test.mjs";
import {
  installedConfig,
  productionApiWithoutMediaMounts,
  stateRoot,
  verifyVolumes,
} from "./deployment-layout.mjs";
import {
  relocateRestoredConfig,
  stageRestoredMediaJobs,
} from "./deployment-data.mjs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const runtime = "/project/.runtime/environments/test";
const snapshot = "/host/storage-status";
const bind = (source, target, read_only = false) => ({
  type: "bind",
  source,
  target,
  read_only,
});
const common = [
  bind(`${runtime}/media`, "/media/library", true),
  bind(`${runtime}/art`, "/var/lib/video-x/art"),
];
const api = {
  volumes: [...common, bind(snapshot, "/run/video-x/storage-status", true)],
};
const worker = {
  volumes: [
    ...common,
    bind(`${runtime}/media/Download`, "/media/library/Download"),
    bind(`${runtime}/media/Library`, "/media/library/Library"),
  ],
};

test("test keeps its own intake and target paths and excludes old external roots", () => {
  const local = {
    key: "library",
    label: "影片目录",
    dir: "Library",
    limit: 50,
  };
  assert.deepEqual(
    testStorageLayout({
      inbox: "ExternalInbox",
      readRoots: ["/legacy/disk"],
      pickerOnly: true,
      targets: [local, { ...local, key: "external", root: "/legacy/disk" }],
    }),
    { inbox: "Download", readRoots: [], pickerOnly: true, targets: [local] },
  );
});

test("a gateway deployment can run before the API and Worker mounts are switched", () => {
  const services = {
    api: {
      volumes: [...api.volumes, bind("/Volumes/disk", "/legacy/disk", true)],
    },
    gateway: {},
  };
  verifyTestMounts(services, ["gateway"], runtime, snapshot);
  assert.throws(
    () => verifyTestMounts(services, ["api"], runtime, snapshot),
    /test api/,
  );
});

test("only the Worker can write to the isolated Download and Library directories", () => {
  verifyTestMounts({ api, worker }, ["api", "worker"], runtime, snapshot);
  assert.throws(
    () => verifyTestMounts({ api: worker }, ["api"], runtime, snapshot),
    /test api/,
  );
  const external = {
    volumes: worker.volumes.map((volume) =>
      volume.target === "/media/library/Library"
        ? { ...volume, source: "/Volumes/real/Library" }
        : volume,
    ),
  };
  assert.throws(
    () => verifyTestMounts({ worker: external }, ["worker"], runtime, snapshot),
    /test worker/,
  );
});

test("host-owned media jobs leave the test Worker with a read-only mount", () => {
  const hostWorker = {
    volumes: common,
    environment: { VIDEO_X_MEDIA_JOB_OWNER: "host" },
  };
  verifyTestMounts(
    { api, worker: hostWorker },
    ["api", "worker"],
    runtime,
    snapshot,
  );
  assert.throws(
    () =>
      verifyTestMounts(
        { worker: { ...hostWorker, volumes: worker.volumes } },
        ["worker"],
        runtime,
        snapshot,
      ),
    /test worker/,
  );
});

test("a recovery drill leaves the live media relay port alone", () => {
  const config = {
    networks: { default: {} },
    volumes: { postgres: {}, artwork: {} },
    services: {
      api: { environment: {} },
      "media-db-relay": { ports: [{ published: "15433" }] },
      gateway: { ports: [{}] },
    },
  };
  const restored = structuredClone(config);
  relocateRestoredConfig(restored, "drill", "/drill/media", 18380, true);
  relocateRestoredConfig(config, "production", "/live/media", 8380, false);
  assert.equal(restored.services["media-db-relay"], undefined);
  assert.equal(config.services["media-db-relay"].ports[0].published, "15433");
});

test("a restored host serves reads before the operator resumes media jobs", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "vx-restore-media-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const reader = join(directory, "playback-reader");
  await mkdir(reader);
  const active = join(reader, "active-host.json");
  const readOnly = { port: 5276, roots: { "/legacy/disk": "/Volumes/disk" } };
  const mediaJobs = { environment: "test", workspace: "/old/media" };
  await writeFile(active, JSON.stringify({ ...readOnly, mediaJobs }));
  assert.throws(() =>
    stageRestoredMediaJobs(directory, "/new/media", "production"),
  );
  stageRestoredMediaJobs(directory, "/new/media", "test");
  assert.deepEqual(JSON.parse(await readFile(active, "utf8")), readOnly);
  const staged = join(reader, "active-host.with-media-jobs.json");
  assert.deepEqual(JSON.parse(await readFile(staged, "utf8")), {
    ...readOnly,
    mediaJobs: { ...mediaJobs, workspace: "/new/media" },
  });
});

test("installed test uses fixed external volumes and paths outside the checkout", () => {
  const name = "video-x-test";
  const directory = join(stateRoot, "deploy/test");
  const services = {
    api: { ...api, volumes: common, build: { context: "/project" } },
    worker,
    db: {
      volumes: [
        {
          type: "volume",
          source: "postgres",
          target: "/var/lib/postgresql/data",
        },
      ],
    },
    gateway: {},
  };
  const config = installedConfig(
    { name, services },
    "test",
    runtime,
    directory,
    { api: "test-api" },
  );
  verifyVolumes(config, name);
  assert.equal(config.services.api.build, undefined);
  assert.equal(config.services.api.image, "test-api");
  assert.equal(
    config.services.api.volumes[0].source,
    "../../workspaces/test/media",
  );
  assert.deepEqual(config.volumes, {
    postgres: { external: true, name: "video-x-test_postgres" },
    artwork: { external: true, name: "video-x-test_artwork" },
  });
  config.volumes.artwork.name = "video-x-production_artwork";
  assert.throws(() => verifyVolumes(config, name), /错误的 artwork 卷配置/);
});

test("production keeps its macOS playback connection and intake mounts", () => {
  const name = "video-x-production";
  const legacy = "/project/.runtime/environments/production";
  const directory = join(stateRoot, "deploy/production");
  const reader = {
    VIDEO_X_PLAYBACK_READER_URL: "http://host.docker.internal:5376",
    VIDEO_X_PLAYBACK_READER_ROOTS: '["/legacy/disk"]',
    VIDEO_X_PLAYBACK_READER_TOKEN: "test-only",
    VIDEO_X_STORAGE_LAYOUT: '{"readRoots":["/legacy/disk"]}',
  };
  const download = bind(
    "/Volumes/disk/Download",
    "/legacy/disk/Download",
    true,
  );
  const media = bind("/Volumes/disk", "/legacy/disk");
  const artwork = bind(join(legacy, "art"), "/var/lib/video-x/art");
  const config = installedConfig(
    {
      name,
      services: {
        api: { environment: reader, volumes: [download, artwork] },
        worker: { volumes: [media, artwork] },
        db: {
          volumes: [
            {
              type: "volume",
              source: "postgres",
              target: "/var/lib/postgresql/data",
            },
          ],
        },
        gateway: {},
      },
    },
    "production",
    legacy,
    directory,
    {},
  );
  verifyVolumes(config, name);
  assert.deepEqual(config.services.api.environment, reader);
  assert.deepEqual(config.services.api.volumes[0], download);
  assert.deepEqual(config.services.worker.volumes[0], media);
  const next = productionApiWithoutMediaMounts(config);
  verifyVolumes(next, name);
  assert.equal(next.services.api.volumes.length, 1);
  assert.deepEqual(next.services.api.environment, reader);
  assert.deepEqual(next.services.worker, config.services.worker);
  assert.deepEqual(config.services.api.volumes[0], download);
  config.services.api.environment.VIDEO_X_PLAYBACK_READER_ROOTS =
    '["/legacy/other"]';
  assert.throws(() => productionApiWithoutMediaMounts(config), /macOS/);
});
