import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import {
  access,
  mkdir,
  readFile,
  readlink,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";

const repo = fileURLToPath(new URL("..", import.meta.url));
const runtime = join(repo, ".runtime/environments/test");
const reader = join(runtime, "playback-reader");
const label = "com.video-x.test-playback-reader";
const gateway = "http://localhost:8280";
const up = [
  "up",
  "-d",
  "--wait",
  "--wait-timeout",
  "60",
  "--no-build",
  "--pull",
  "never",
];
const localDirs = {
  VIDEO_X_MEDIA_HOST_DIR: "media",
  VIDEO_X_INBOX_HOST_DIR: "media/Download",
  VIDEO_X_LIBRARY_HOST_DIR: "media/Library",
};
const markerPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function execute(command, args, { quiet = false, input } = {}) {
  return spawnSync(command, args, {
    cwd: repo,
    encoding: "utf8",
    ...(input !== undefined ? { input } : {}),
    stdio: quiet ? "pipe" : "inherit",
  });
}

function run(command, args, message, options) {
  const result = execute(command, args, options);
  if (result.status !== 0) throw Error(message, { cause: result.error });
  return result.stdout?.trim() ?? "";
}

const composeArgs = [
  "compose",
  "--project-name",
  "video-x-test",
  "--env-file",
  join(runtime, "compose.env"),
  ...[
    join(repo, "compose.yaml"),
    join(repo, "compose.media.yaml"),
    join(repo, "compose.organizer.yaml"),
    join(runtime, "mounts.json"),
  ].flatMap((file) => ["-f", file]),
];
const compose = (args, message, options) =>
  run("docker", [...composeArgs, ...args], message, options);
const quiet = { quiet: true };

async function readRequired(path) {
  return readFile(path, "utf8").catch(() => {
    throw Error(`请先恢复 ${path}`);
  });
}

function parseConfig(text, name) {
  try {
    return JSON.parse(text);
  } catch {
    throw Error(`${name} 格式不正确`);
  }
}

async function install(path, content, mode = 0o600) {
  const next = Buffer.from(content);
  const previous = await readFile(path).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (previous?.equals(next)) return false;
  const stage = path + "." + randomUUID();
  try {
    await writeFile(stage, next, { mode, flag: "wx" });
    await rename(stage, path);
  } finally {
    await rm(stage, { force: true });
  }
  return true;
}

export function relocatePath(path, previousRuntime, nextRuntime) {
  if (path === previousRuntime) return nextRuntime;
  return path.startsWith(previousRuntime + "/")
    ? nextRuntime + path.slice(previousRuntime.length)
    : path;
}

async function configure() {
  const envPath = join(runtime, "compose.env");
  const envText = await readRequired(envPath);
  const env = parseEnv(envText);
  const mountsPath = join(runtime, "mounts.json");
  const mountsText = await readRequired(mountsPath);
  const mounts = parseConfig(mountsText, "test mounts.json");
  const originalMounts = JSON.stringify(mounts);
  const art = mounts.services?.api?.volumes?.find(
    (volume) => volume.target === "/var/lib/video-x/art",
  )?.source;
  if (
    !art?.endsWith("/.runtime/environments/test/art") ||
    env.VIDEO_X_HTTP_PORT !== "8280" ||
    !env.VIDEO_X_DB_PASSWORD
  )
    throw Error("配置不是本机 8280 test 环境的备份");
  const previousRuntime = dirname(art);
  const relocate = (path) => relocatePath(path, previousRuntime, runtime);
  const hostText = await readRequired(join(reader, "host.json"));
  const host = parseConfig(hostText, "test host.json");
  if (
    !Number.isInteger(host.port) ||
    host.port < 1024 ||
    host.port > 65535 ||
    !/^[0-9a-f]{64}$/i.test(host.token ?? "") ||
    !Object.keys(host.roots ?? {}).length ||
    Object.entries(host.roots).some(
      ([target, path]) =>
        !target.startsWith("/legacy/") ||
        typeof path !== "string" ||
        !path.startsWith("/Volumes/") ||
        !mounts.services.api.volumes.some(
          (volume) =>
            volume.target === target &&
            volume.source === path &&
            volume.read_only === true,
        ),
    )
  )
    throw Error("请恢复 test 直读原盘的 host.json 与对应只读挂载配置");

  const snapshotDir = join(
    homedir(),
    "Library/Application Support/video-x/storage-status",
  );
  for (const kind of ["api", "worker"]) {
    const service = mounts.services[kind];
    service.user = `${process.getuid()}:${process.getgid()}`;
    for (const volume of service.volumes) {
      if (volume.type !== "bind") continue;
      if (volume.target === "/run/video-x/storage-status") {
        service.environment.VIDEO_X_HOST_STORAGE_SNAPSHOT =
          "/run/video-x/storage-status/storage.json";
        volume.source = snapshotDir;
      } else {
        volume.source = relocate(volume.source);
        await access(volume.source, constants.R_OK).catch(() => {
          throw Error(`请先恢复或挂载 ${volume.source}`);
        });
      }
    }
  }

  const envFile = join(reader, "api.env");
  const envFiles = [].concat(mounts.services.api.env_file ?? []);
  mounts.services.api.env_file = [
    ...envFiles
      .map(relocate)
      .filter((path) => path !== envFile && path !== "playback-reader/api.env"),
    envFile,
  ];

  let nextEnv = envText;
  for (const [key, relative] of Object.entries(localDirs)) {
    const path = env[key] && relocate(env[key]);
    if (path !== join(runtime, relative))
      throw Error(`请检查 test 配置中的 ${key}`);
    await access(path, constants.R_OK).catch(() => {
      throw Error(`请先恢复 ${path}`);
    });
    if (path !== env[key]) {
      const value = "'" + path.replaceAll("'", "\\'") + "'";
      nextEnv = nextEnv.replace(
        new RegExp(`^${key}=.*$`, "m"),
        () => `${key}=${value}`,
      );
      if (parseEnv(nextEnv)[key] !== path)
        throw Error(`无法自动调整 ${key}，请更新 compose.env`);
    }
  }

  await mkdir(snapshotDir, { recursive: true, mode: 0o700 });
  await install(envPath, nextEnv);
  // Keep the restored file untouched when all paths and values already match.
  if (JSON.stringify(mounts) !== originalMounts)
    await install(mountsPath, JSON.stringify(mounts, null, 2) + "\n");
  await install(
    envFile,
    `VIDEO_X_PLAYBACK_READER_URL=http://host.docker.internal:${host.port}\n` +
      `VIDEO_X_PLAYBACK_READER_TOKEN=${host.token}\n` +
      `VIDEO_X_PLAYBACK_READER_ROOTS=${JSON.stringify(Object.keys(host.roots))}\n`,
  );
  await install(
    join(runtime, "compose"),
    `#!/bin/sh\nset -eu\nlocal_dir=$(CDPATH='' cd -- "$(dirname -- "$0")" && pwd)\nrepo_dir=$(CDPATH='' cd -- "$local_dir/../../.." && pwd)\nexec docker compose --project-name video-x-test --env-file "$local_dir/compose.env" -f "$repo_dir/compose.yaml" -f "$repo_dir/compose.media.yaml" -f "$repo_dir/compose.organizer.yaml" -f "$local_dir/mounts.json" "$@"\n`,
    0o700,
  );
  return { host, hostText };
}

async function verifyDiskMarkers() {
  const host = parseConfig(
    await readRequired(join(reader, "host.json")),
    "test host.json",
  );
  const registered = JSON.parse(
    compose(
      [
        "exec",
        "-T",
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
        "SELECT coalesce(json_object_agg(mount_path, expected_marker), '{}') FROM video_x.storage_roots WHERE archived_at IS NULL;",
      ],
      "test 数据库尚未恢复，请先导入备份再运行恢复命令",
      quiet,
    ),
  );
  for (const [source, path] of Object.entries(host.roots)) {
    const marker = (await readRequired(join(path, ".video-x-root")))
      .trim()
      .toLowerCase();
    if (!markerPattern.test(marker) || registered[source] !== marker)
      throw Error(`test 数据库的盘标识与 ${path} 不匹配`);
  }
  return host.port;
}

async function waitFor(test, message) {
  for (let attempt = 0; attempt < 20; attempt++) {
    if (await test().catch(() => false)) return;
    await setTimeout(500);
  }
  throw Error(message);
}

async function verifyReader(port) {
  await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/media`, {
      method: "HEAD",
      signal: AbortSignal.timeout(1500),
    });
    return response.status === 401;
  }, "macOS 只读服务未就绪，请查看 playback-reader/reader.stderr.log");
}

async function verifyGateway() {
  compose(
    [
      "exec",
      "-T",
      "api",
      "node",
      "-e",
      `const url = new URL('/media', process.env.VIDEO_X_PLAYBACK_READER_URL); fetch(url, { method:'HEAD', signal:AbortSignal.timeout(3000), headers:{authorization:'Bearer '+process.env.VIDEO_X_PLAYBACK_READER_TOKEN} }).then(r=>process.exitCode=r.status===400?0:1).catch(()=>process.exitCode=1);`,
    ],
    "test API 无法用配对密钥访问 macOS 只读服务",
    quiet,
  );
  await waitFor(async () => {
    const response = await fetch(gateway + "/api/health/ready", {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok && (await response.json()).status === "ok";
  }, "test 网关 8280 未就绪，请检查 test Compose 状态");
  console.log(
    "test 就绪，盘标识、宿主只读服务、API 鉴权和 8280 网关均通过检查。",
  );
}

async function registerReader(config) {
  run(
    "pnpm",
    ["--filter", "@video-x/server", "build"],
    "宿主机程序构建失败，请先安装项目依赖",
  );
  const program = join(reader, "playback-reader.mjs");
  const configPath = join(reader, "active-host.json");
  const modules = join(reader, "node_modules");
  const target = "../../../../apps/server/node_modules";
  const current = await readlink(modules).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw Error(`请移走 ${modules}，恢复工具会创建依赖链接`);
  });
  if (current !== target) {
    const stage = modules + "." + randomUUID();
    try {
      await symlink(target, stage);
      await rename(stage, modules);
    } finally {
      await rm(stage, { force: true });
    }
  }
  const programChanged = await install(
    program,
    await readFile(
      join(repo, "apps/server/dist/entrypoints/playback-reader.js"),
    ),
  );
  const configChanged = await install(configPath, config.hostText);
  const launchDir = join(homedir(), "Library/LaunchAgents");
  await mkdir(launchDir, { recursive: true });
  const plist = join(launchDir, label + ".plist");
  const launchConfig = {
    Label: label,
    ProgramArguments: [process.execPath, program, configPath],
    RunAtLoad: true,
    KeepAlive: true,
    ThrottleInterval: 5,
    StandardOutPath: join(reader, "reader.stdout.log"),
    StandardErrorPath: join(reader, "reader.stderr.log"),
  };
  const plistText = run(
    "/usr/bin/plutil",
    ["-convert", "xml1", "-o", "-", "-"],
    "无法生成 test LaunchAgent",
    { quiet: true, input: JSON.stringify(launchConfig) },
  );
  const plistChanged = await install(plist, plistText + "\n");
  const domain = `gui/${process.getuid()}`;
  const service = `${domain}/${label}`;
  const loaded =
    execute("/bin/launchctl", ["print", service], quiet).status === 0;
  if (!loaded || plistChanged) {
    if (loaded)
      run("/bin/launchctl", ["bootout", service], "无法卸载旧 test 启动项");
    run(
      "/bin/launchctl",
      ["bootstrap", domain, plist],
      "请在登录 macOS 图形桌面后注册 test 启动项",
    );
  } else if (programChanged || configChanged) {
    run(
      "/bin/launchctl",
      ["kickstart", "-k", service],
      "无法重载 test 只读服务",
    );
  }
}

async function publishViewer() {
  run("pnpm", ["--filter", "@video-x/web", "build"], "test 观看端构建失败");
  const build = "apps/web/dist";
  const copy = (file, target) =>
    compose(
      ["cp", `${build}/${file}`, `gateway:/usr/share/nginx/html/${target}`],
      "无法复制 test 观看端产物",
    );
  copy("assets/.", "assets/");
  copy("index.html", "index.next");
  compose(
    [
      "exec",
      "-T",
      "gateway",
      "mv",
      "/usr/share/nginx/html/index.next",
      "/usr/share/nginx/html/index.html",
    ],
    "无法切换 test 观看端入口",
  );
  compose(
    ["exec", "-T", "gateway", "nginx", "-s", "reload"],
    "无法重载 test 网关",
  );
}

async function buildTestImages() {
  const release = "test-local-" + randomUUID().slice(0, 8);
  const api = "video-x-api:" + release;
  const web = "video-x-gateway:" + release;
  for (const [target, image] of [
    ["runtime", api],
    ["gateway", web],
  ])
    run(
      "docker",
      ["build", "--target", target, "-t", image, repo],
      `test ${target} 镜像构建失败`,
    );

  const file = join(runtime, "mounts.json");
  const previous = await readRequired(file);
  const mounts = parseConfig(previous, "test mounts.json");
  mounts.services.api.image = api;
  mounts.services.worker.image = api;
  mounts.services.gateway.image = web;
  await install(join(runtime, "mounts.before-deploy.json"), previous);
  await install(file, JSON.stringify(mounts, null, 2) + "\n");
}

async function main() {
  const { values } = parseArgs({
    options: {
      images: { type: "string" },
      prepare: { type: "boolean" },
      check: { type: "boolean" },
      deploy: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(
      "pnpm restore:test [--images /绝对路径/test-images.tar] [--prepare | --check]",
    );
    console.log("pnpm deploy:test  从当前工作区构建并发布到 8280");
    return;
  }
  if (values.check && (values.prepare || values.images))
    throw Error("--check 请单独使用");
  if (values.deploy && (values.prepare || values.check || values.images))
    throw Error("pnpm deploy:test 请单独使用");
  if (process.platform !== "darwin" || process.getuid() === 0)
    throw Error("请用部署 test 的 macOS 登录用户运行");
  const engine = run(
    "docker",
    ["info", "--format", "{{.OperatingSystem}}"],
    "请先启动 Docker Desktop",
    quiet,
  );
  if (engine !== "Docker Desktop") throw Error("请切换到本机 Docker Desktop");
  if (values.check) {
    const port = await verifyDiskMarkers();
    await verifyReader(port);
    return verifyGateway();
  }
  const config = await configure();
  if (values.deploy) {
    await verifyDiskMarkers();
    await buildTestImages();
  }
  const expectedImages = compose(
    ["config", "--images"],
    "test Compose 配置无效",
    quiet,
  ).split("\n");
  if (values.images) {
    const archive = resolve(values.images);
    await access(archive, constants.R_OK);
    const manifest = JSON.parse(
      run(
        "/usr/bin/tar",
        ["-xOf", archive, "manifest.json"],
        "请提供 docker image save 生成的镜像归档",
        quiet,
      ),
    );
    const tags = manifest.flatMap((entry) => entry.RepoTags ?? []);
    if (!tags.length || tags.some((tag) => !expectedImages.includes(tag)))
      throw Error("镜像归档包含 test Compose 清单之外的标签");
    run("docker", ["image", "load", "--input", archive], "test 镜像导入失败");
  }
  for (const image of expectedImages)
    run(
      "docker",
      ["image", "inspect", image],
      `缺少 ${image}，请加载 test 镜像备份`,
      quiet,
    );
  compose([...up, "--no-recreate", "db"], "test PostgreSQL 启动失败");
  if (values.prepare) {
    console.log(
      "test 数据库已启动。请按运行说明核对目标数据库并导入备份，再运行 pnpm restore:test。",
    );
    return;
  }
  if (!values.deploy) await verifyDiskMarkers();
  await registerReader(config);
  await verifyReader(config.host.port);
  compose(
    [...up, "--no-deps", "api", "worker", "gateway"],
    "test Compose 启动失败",
  );
  if (!values.deploy) await publishViewer();
  await verifyGateway();
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
