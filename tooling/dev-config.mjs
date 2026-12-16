import { join } from "node:path";
import { apiHost, apiPort } from "./dev-preflight.mjs";
import {
  installedDirectory,
  readJSON,
  verifyVolumes,
} from "./deployment-layout.mjs";

export function devConfig(compose, host) {
  verifyVolumes(compose, "video-x-test");
  const { api, "media-db-relay": relay } = compose.services;
  const { mediaJobs, roots, ffprobe } = host;
  const port = relay?.ports?.find(
    (p) => p.target === 5432 && p.protocol === "tcp",
  );
  if (
    port?.host_ip !== "127.0.0.1" ||
    port.published !== "15432" ||
    mediaJobs?.environment !== "test"
  )
    throw Error("请检查 test 数据库转发配置，应为 127.0.0.1:15432");

  // Build the connection from the verified test project, never a shell/.env URL.
  const env = api.environment;
  let db;
  try {
    db = new URL(env.DATABASE_URL);
  } catch {
    throw Error("test 数据库连接配置无效");
  }
  if (
    !["postgres:", "postgresql:"].includes(db.protocol) ||
    db.host !== "db:5432" ||
    !db.password ||
    db.search ||
    db.hash
  )
    throw Error("test 数据库必须连接项目内的 db:5432");
  db.host = port.host_ip + ":" + port.published;
  if (db.href !== mediaJobs.databaseUrl)
    throw Error("test 数据库与本机转发的连接配置不一致");

  return {
    env: {
      DATABASE_URL: db.href,
      HOST: apiHost,
      PORT: String(apiPort),
      COOKIE_SECURE: "false",
      ALLOWED_ORIGINS: [5180, 5181]
        .flatMap((p) => ["http://localhost:" + p, "http://127.0.0.1:" + p])
        .join(","),
      VIDEO_X_SOURCE_SECRET_KEY: env.VIDEO_X_SOURCE_SECRET_KEY ?? "",
      VIDEO_X_JAVDB_BASE_URL: env.VIDEO_X_JAVDB_BASE_URL ?? "",
      VIDEO_X_MEDIA_ROOT: mediaJobs.primaryRoot,
      VIDEO_X_STORAGE_LAYOUT: JSON.stringify(mediaJobs.storageLayout),
    },
    roots: { ...roots, [mediaJobs.primaryRoot]: mediaJobs.workspace },
    ffprobe,
    image: api.image,
    user: api.user ?? "node",
    volume: compose.volumes.artwork.name,
  };
}

export function installedDevConfig() {
  const directory = installedDirectory("test");
  const load = (name) => {
    try {
      return readJSON(join(directory, name));
    } catch {
      throw Error(
        "无法读取 test 的 " + name + "，使用独立开发库请运行 pnpm dev:isolated",
      );
    }
  };
  return devConfig(
    load("compose.json"),
    load("playback-reader/active-host.json"),
  );
}
