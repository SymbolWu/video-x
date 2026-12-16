import { once } from "node:events";
import { createServer } from "node:net";
import journal from "../apps/server/migrations/meta/_journal.json" with { type: "json" };

export const apiHost = "127.0.0.1";
export const apiPort = 5120;

export async function checkDevPort(port = apiPort) {
  const probe = createServer();
  try {
    await once(probe.listen(port, apiHost), "listening");
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
    throw Error(
      `本地 API 端口 ${apiHost}:${port} 已被占用。请先关闭之前的开发服务，再执行 pnpm dev。可用 lsof -nP -iTCP:${port} -sTCP:LISTEN 查看占用进程。`,
    );
  } finally {
    if (probe.listening) probe.close();
  }
}

export async function pendingDevMigrations(pool) {
  const { rows } = await pool.query(
    "SELECT created_at FROM drizzle.__drizzle_migrations",
  );
  const applied = new Set(rows.map((row) => Number(row.created_at)));
  return journal.entries
    .filter((entry) => !applied.has(entry.when))
    .map((entry) => entry.tag);
}

// Run before tsx watch, which otherwise stays alive after a failed bind.
if (import.meta.main) {
  try {
    await checkDevPort();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
