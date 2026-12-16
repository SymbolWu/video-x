import { randomBytes } from "node:crypto";
import { devArtwork } from "./dev-artwork.mjs";
import { installedDevConfig } from "./dev-config.mjs";
import { pendingDevMigrations } from "./dev-preflight.mjs";

if (process.env.VIDEO_X_DEV_DATABASE === "local") {
  await import("../apps/server/src/entrypoints/http.ts");
} else {
  const dev = installedDevConfig();
  Object.assign(process.env, dev.env);
  // The source API and the read-only media reader share this process.
  // Never start a second consumer of the test database's media jobs.
  const { createHostPlaybackReader } = await import(
    "../apps/server/src/modules/playback/host-reader.ts"
  );
  const token = randomBytes(32).toString("hex");
  const reader = createHostPlaybackReader(dev.roots, token, dev.ffprobe);
  process.env.VIDEO_X_PLAYBACK_READER_URL = await reader.listen({
    host: "127.0.0.1",
    port: 0,
  });
  process.env.VIDEO_X_PLAYBACK_READER_TOKEN = token;
  process.env.VIDEO_X_PLAYBACK_READER_ROOTS = JSON.stringify(
    Object.keys(dev.roots),
  );

  const { config } = await import("../apps/server/src/platform/config.ts");
  config.artwork = await devArtwork(dev);
  const { Database } = await import("../apps/server/src/platform/db.ts");
  const { startHttp } = await import("../apps/server/src/http.ts");
  const db = new Database(config.databaseUrl, false, {
    schedule: false,
    registerInstance: false,
  });
  const pending = await pendingDevMigrations(db.pool);
  if (pending.length)
    console.warn(
      `共享测试库缺少迁移 ${pending.join("、")}，相关接口可能不可用。请按部署手册单独更新测试库，开发启动不会自动迁移。`,
    );
  await startHttp(db);
  console.log(
    `本地 API ${config.port} → test PostgreSQL 127.0.0.1:15432。保存会修改共享测试数据。`,
  );
}
