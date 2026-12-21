import { spawn } from "node:child_process";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { installedDirectory, environmentName } from "./deployment-layout.mjs";

const {
  values: { env, follow, json },
} = parseArgs({
  options: {
    env: { type: "string" },
    follow: { type: "boolean" },
    json: { type: "boolean" },
  },
});
if (!env) throw Error("请用 --env test 或 --env production 指定环境");
const project = environmentName(env);
const file = join(installedDirectory(env), "playback-reader", "stdout.log");
const phases = {
  lock: "等锁",
  preflight: "预检",
  prepare: "文件准备",
  publish: "入库",
  cleanup: "清理",
  finish: "收尾",
};
const results = {
  queued: "已入队",
  inProgress: "已在处理",
  published: "已发布",
  done: "已完成",
  skipped: "跳过",
  cleanupPending: "待清理",
  failed: "失败",
};

function print(record) {
  if (json) {
    console.log(JSON.stringify(record));
    return;
  }
  const id = (record.runId ?? record.itemId).slice(0, 8);
  const current = record.kind === "move";
  const parts = [
    new Date(record.at).toLocaleString("zh-CN", { hour12: false }),
    id,
    current ? "整理" : "提交",
    results[record.outcome],
  ];
  if (record.errorCode)
    parts.push(phases[record.failedPhase], record.errorCode);
  if (record.queueMs != null) parts.push("排队 " + record.queueMs + "ms");
  parts.push("处理 " + record.durationMs + "ms");
  if (record.totalMs != null) parts.push("合计 " + record.totalMs + "ms");
  if (current)
    parts.push(
      "同卷移动 " + record.fastMoves + " 个",
      "复用目标 " + record.reusedTargets + " 个",
      "复制 " + record.copiedBytes + " B",
    );
  console.log(parts.join(" · "));
  console.log(
    "  " +
      Object.entries(record.phasesMs)
        .map(([k, v]) => phases[k] + " " + v + "ms")
        .join("  "),
  );
  const ops = Object.entries(record.operationsMs).map(
    ([k, v]) => k + " ×" + record.counts[k] + " " + v + "ms",
  );
  if (ops.length) console.log("  " + ops.join("  "));
}

if (follow && !json)
  console.log(
    "正在监听 " + env + " 新完成的发布请求和整理任务，按 Ctrl+C 结束。",
  );
const children = [];
const history = [];
async function watch(cmd, args) {
  const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
  children.push(child);
  child.stderr.resume();
  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(Error(cmd + " 日志读取失败，请检查服务和日志路径")),
    );
  });
  const lines = createInterface({ input: child.stdout });
  lines.on("line", (line) => {
    if (!line.includes('"import.publish"')) return;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      return;
    }
    if (record.event !== "import.publish") return;
    if (follow) print(record);
    else history.push(record);
  });
  await done;
}
try {
  await Promise.all([
    watch("docker", [
      "logs",
      "--tail",
      follow ? "0" : "1000",
      ...(follow ? ["--follow"] : []),
      project + "-api-1",
    ]),
    watch("tail", [
      "-n",
      follow ? "0" : "100",
      ...(follow ? ["-F"] : []),
      file,
    ]),
  ]);
  if (!follow) {
    if (!history.length && !json) console.log("当前日志中还没有发布计时记录。");
    for (const line of history
      .sort((a, b) => a.at.localeCompare(b.at))
      .slice(-40))
      print(line);
  }
} finally {
  for (const child of children) if (child.exitCode === null) child.kill();
}
