import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  composeAt,
  environmentName,
  installedDirectory,
  readJSON,
  verifyVolumes,
} from "./deployment-layout.mjs";
import { withFrameSession } from "./stills-session.mjs";

// One row per published video. The browser and the API recheck this snapshot
// before saving. No filenames, titles or image data leave the inventory query.
export const inventorySql = `
SELECT json_build_object(
  'id', m.id, 'kind', m.kind, 'revision', m.revision,
  'edition', e.id, 'editionRevision', e.revision,
  'status', CASE
    WHEN EXISTS (SELECT 1 FROM video_x.media_images i
                 WHERE i.media_id=m.id AND i.purpose='still') THEN '已有剧照'
    WHEN e.id IS NULL OR p.id IS NULL THEN '缺默认版本或首段'
    WHEN r.archived_at IS NOT NULL OR r.status IN ('offline','identity_mismatch')
      OR f.availability IS DISTINCT FROM 'present' THEN '文件离线或缺失'
    WHEN (p.bound_content_revision=f.content_revision AND f.file_kind='video'
      AND f.probe_status='succeeded' AND f.duration_ms>0
      AND f.container_format IN ('mp4','matroska')) IS NOT TRUE THEN '文件未就绪'
    WHEN NOT EXISTS (SELECT 1 FROM video_x.media_identifiers i
                     WHERE i.media_id=m.id AND i.is_primary AND btrim(i.value)<>'') THEN '缺主编号'
    ELSE '可生成' END
)
FROM video_x.media_items m
LEFT JOIN video_x.editions e ON e.media_id=m.id AND e.is_default AND e.archived_at IS NULL
LEFT JOIN video_x.edition_parts p ON p.edition_id=e.id AND p.part_no=1
LEFT JOIN video_x.media_files f ON f.id=p.file_id
LEFT JOIN video_x.storage_roots r ON r.id=f.root_id
WHERE m.archived_at IS NULL AND m.published_at IS NOT NULL
  AND m.kind IN ('movie','episode','video')
ORDER BY m.id`;

function inventory(directory) {
  const output = composeAt(
    directory,
    [
      "exec",
      "-T",
      "-e",
      "PGOPTIONS=-c default_transaction_read_only=on",
      "db",
      "psql",
      "-XAt",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "video_x",
      "-d",
      "video_x",
      "-c",
      inventorySql,
    ],
    { capture: true },
  );
  return output ? output.split("\n").map((line) => JSON.parse(line)) : [];
}

export function options(args) {
  const { values } = parseArgs({
    args,
    options: {
      env: { type: "string" },
      apply: { type: "boolean" },
      limit: { type: "string" },
      after: { type: "string" },
    },
  });
  environmentName(values.env);
  const limit = Number(values.limit ?? Number.MAX_SAFE_INTEGER);
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw Error("--limit 需要正整数");
  const after = values.after?.toLowerCase() ?? "";
  if (
    values.after !== undefined &&
    !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/.test(after)
  )
    throw Error("--after 需要上次处理的完整影片 UUID");
  return { env: values.env, apply: values.apply === true, limit, after };
}

export function plan(rows, { limit, after }) {
  return rows
    .filter((row) => row.status === "可生成" && row.id > after)
    .slice(0, limit);
}

function report(rows, link) {
  const kinds = { movie: "影片", episode: "分集", video: "独立视频" };
  for (const [kind, label] of [...Object.entries(kinds), [null, "合计"]]) {
    const group = kind ? rows.filter((row) => row.kind === kind) : rows;
    const existing = group.filter((row) => row.status === "已有剧照").length;
    const ready = group.filter((row) => row.status === "可生成").length;
    console.log(
      `${label} 共 ${group.length}，已有 ${existing}，缺少 ${group.length - existing}，可生成 ${ready}`,
    );
  }
  for (const row of rows) {
    if (row.status !== "可生成" && row.status !== "已有剧照")
      console.log(`跳过 ${row.status}  ${link(row.id)}`);
  }
}

function skipReason(row, detail) {
  if (detail.id !== row.id || detail.revision !== row.revision)
    return "资料已变化";
  if (!Array.isArray(detail.stillIds)) return "无法确认剧照状态";
  if (detail.stillIds.length) return "已有剧照";
  if (!detail.identifier?.trim()) return "缺主编号";
  if (detail.pendingEdition || detail.pendingReplacementId) return "版本处理中";
  const edition = detail.editions?.find((item) => item.isDefault);
  if (
    !edition ||
    edition.id !== row.edition ||
    edition.revision !== row.editionRevision ||
    edition.availability !== "present"
  )
    return "默认版本已变化或不可用";
}

export async function backfillOne(row, session) {
  const reason = skipReason(row, await session.detail(row.id));
  if (reason) return { skip: reason };
  const ids = await session.generate({
    kind: "edition",
    id: row.edition,
    revision: row.editionRevision,
    part: 1,
  });
  if (!ids.length || ids.length > 12 || new Set(ids).size !== ids.length)
    throw Error("生成的剧照数量异常");
  const changed = skipReason(row, await session.detail(row.id));
  if (changed) return { skip: changed };
  // Never retry a conflict with a newer revision. A concurrent manual edit wins.
  const saved = await session.save(row.id, {
    expectedRevision: row.revision,
    stillIds: ids,
  });
  if (
    saved.stillIds?.length !== ids.length ||
    ids.some((id, i) => saved.stillIds[i] !== id)
  )
    throw Error("保存结果不一致，请核对");
  return { count: ids.length };
}

export async function runBatch(rows, session, signal, link = (id) => id) {
  const result = { saved: 0, images: 0, skipped: 0, failed: 0 };
  for (const [index, row] of rows.entries()) {
    if (signal.aborted) break;
    const label = `[${index + 1}/${rows.length}] ${link(row.id)}`;
    console.log(label, "开始");
    try {
      const { skip, count } = await backfillOne(row, session);
      if (skip) {
        result.skipped++;
        console.log(label, "跳过", skip);
      } else {
        result.saved++;
        result.images += count;
        console.log(label, `已保存 ${count} 张`);
      }
    } catch (error) {
      result.failed++;
      console.error(label, "失败", error.message.split("\n")[0]);
      if (error.fatal) break;
    }
  }
  console.log(
    `已保存 ${result.saved} 条，共 ${result.images} 张。跳过 ${result.skipped} 条，失败 ${result.failed} 条，未处理 ${rows.length - result.saved - result.skipped - result.failed} 条。`,
  );
  return result;
}

async function main(args) {
  const settings = options(args);
  const { env, apply } = settings;
  const directory = installedDirectory(env);
  const config = readJSON(join(directory, "compose.json"));
  verifyVolumes(config, environmentName(env));
  const port = env === "production" ? "8380" : "8280";
  if (
    !config.services.gateway.ports?.some(
      (p) =>
        p.host_ip === "127.0.0.1" && p.published === port && p.target === 8080,
    )
  )
    throw Error("网关端口与环境不符");
  const origin = "http://127.0.0.1:" + port;
  const link = (id) => origin + "/manage/#media/" + id;
  const all = inventory(directory);
  console.log(env, apply ? "执行补图" : "只读预览");
  report(all, link);
  const rows = plan(all, settings);
  console.log(`本次选中 ${rows.length} 条，最多生成 ${rows.length * 12} 张。`);
  if (!apply) {
    for (const row of rows.slice(0, 5)) console.log("待补图", link(row.id));
    return;
  }
  if (!rows.length) return;
  const stop = new AbortController();
  process.once("SIGINT", () => {
    console.log("当前视频处理完后停止。");
    stop.abort();
  });
  let login;
  try {
    login = readJSON(join(directory, "login.json"));
  } catch {
    throw Error("无法读取当前环境的 login.json，请检查本机部署配置");
  }
  const result = await withFrameSession(origin, login, (session) =>
    runBatch(rows, session, stop.signal, link),
  );
  if (result.failed) process.exitCode = 1;
  else if (stop.signal.aborted) process.exitCode = 130;
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
