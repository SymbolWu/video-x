import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";

// Docker 构建上下文不含 .git，也不要求镜像安装 Git。
if (process.env.CI || !existsSync(".git")) process.exit(0);

const configured = spawnSync("git", ["config", "--get", "core.hooksPath"], {
  encoding: "utf8",
});
if (configured.status === 0 && configured.stdout.trim() === ".githooks")
  process.exit(0);

const hooks = execFileSync("git", ["rev-parse", "--git-path", "hooks"], {
  encoding: "utf8",
}).trim();
if (
  configured.status !== 1 ||
  (existsSync(hooks) &&
    readdirSync(hooks).some((name) => !name.endsWith(".sample")))
) {
  console.warn("保留已有 Git 钩子配置。请在 pre-push 中调用 pnpm check:push。");
} else {
  execFileSync("git", ["config", "--local", "core.hooksPath", ".githooks"]);
  console.log("已为本仓库启用 pre-push 检查。");
}
