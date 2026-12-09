import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { constants, existsSync } from "node:fs";
import {
  access,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readlink,
  realpath,
  rename,
  rm,
  rmdir,
  symlink,
  writeFile,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { installedDirectory, stateRoot } from "./deployment-layout.mjs";

const repo = fileURLToPath(new URL("..", import.meta.url));
const installed = installedDirectory("test");
const independent = existsSync(join(installed, "installed.json"));
const runtime = independent
  ? installed
  : join(repo, ".runtime/environments/test");
const workspace = independent ? join(stateRoot, "workspaces/test") : runtime;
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
const snapshotDir = join(
  homedir(),
  "Library/Application Support/video-x/storage-status",
);
const scopes = {
  all: ["api", "worker", "gateway"],
  backend: ["api", "worker"],
  gateway: ["gateway"],
  api: ["api"],
  worker: ["worker"],
  reader: [],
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

const composeArgs = independent
  ? ["compose", "-f", join(runtime, "compose.json")]
  : [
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

const containerMedia = "/media/library";

export function testStorageLayout(config) {
  return {
    ...config,
    inbox: "Download",
    readRoots: [],
    targets: (config.targets ?? []).filter(
      ({ root, dir }) =>
        (!root || root === containerMedia) && dir === "Library",
    ),
  };
}

export function verifyTestMounts(
  services,
  names,
  directory,
  snapshot,
  namedArtwork = false,
) {
  const paths = new Map([
    ["/media/library", [join(directory, "media"), true]],
    ["/media/library/Download", [join(directory, "media/Download"), false]],
    ["/media/library/Library", [join(directory, "media/Library"), false]],
    ["/var/lib/video-x/art", [join(directory, "art"), false]],
    ["/run/video-x/storage-status", [snapshot, true]],
  ]);
  for (const name of names) {
    const containerOwnsMedia =
      name === "worker" &&
      services[name].environment?.VIDEO_X_MEDIA_JOB_OWNER !== "host";
    const binds = (services[name].volumes ?? []).filter(
      ({ type }) => type === "bind",
    );
    const required = name === "gateway" ? [] : ["/media/library"];
    if (name !== "gateway") {
      if (!namedArtwork) required.push("/var/lib/video-x/art");
      else if (
        !services[name].volumes?.some(
          (volume) =>
            volume.type === "volume" &&
            volume.target === "/var/lib/video-x/art" &&
            volume.source === "artwork",
        )
      )
        throw Error(`test ${name} 未挂载专用图片卷`);
    }
    if (containerOwnsMedia)
      required.push("/media/library/Download", "/media/library/Library");
    if (
      required.some(
        (target) => !binds.some((bind) => bind.target === target),
      ) ||
      binds.some(({ target, source, read_only }) => {
        const expected = paths.get(target);
        return (
          name === "gateway" ||
          !expected ||
          (namedArtwork && target === "/var/lib/video-x/art") ||
          (!containerOwnsMedia && target.startsWith("/media/library/")) ||
          source !== expected[0] ||
          Boolean(read_only) !== expected[1]
        );
      })
    )
      throw Error(`test ${name} 的挂载与独立测试目录配置不符`);
  }
}

async function loadReaderConfig() {
  const hostText = await readRequired(join(reader, "host.json"));
  const host = parseConfig(hostText, "test host.json");
  if (
    host.mediaJobs !== undefined &&
    (host.mediaJobs?.environment !== "test" ||
      host.mediaJobs.workspace !== join(workspace, "media"))
  )
    throw Error("test 媒体盘服务只允许使用独立测试工作区");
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
        !path.startsWith("/Volumes/"),
    )
  )
    throw Error("请恢复 test 播放服务的 host.json");
  return { host, hostText };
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
  const { host, hostText } = await loadReaderConfig();

  const storage = testStorageLayout(
    parseConfig(env.VIDEO_X_STORAGE_LAYOUT ?? "{}", "test 存储配置"),
  );
  if (!storage.targets.length)
    throw Error("test 存储配置缺少本地 Library 整理目标");
  for (const kind of ["api", "worker"]) {
    const service = mounts.services[kind];
    service.user = `${process.getuid()}:${process.getgid()}`;
    service.environment ??= {};
    service.environment.VIDEO_X_STORAGE_LAYOUT = JSON.stringify(storage);
    service.volumes = service.volumes.filter(
      (volume) => !volume.target.startsWith("/legacy/"),
    );
    for (const volume of service.volumes) {
      if (volume.type !== "bind") continue;
      if (volume.target === "/run/video-x/storage-status") {
        service.environment.VIDEO_X_HOST_STORAGE_SNAPSHOT =
          "/run/video-x/storage-status/storage.json";
        volume.source = snapshotDir;
      } else {
        volume.source = relocate(volume.source);
        if (volume.source !== join(runtime, "art"))
          throw Error(`test ${kind} 包含额外的挂载 ${volume.target}`);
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
    if ((await realpath(path).catch(() => null)) !== path)
      throw Error(`请恢复独立测试目录 ${path}`);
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
  const artPath = join(runtime, "art");
  if ((await realpath(artPath).catch(() => null)) !== artPath)
    throw Error(`请恢复独立测试目录 ${artPath}`);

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

function registeredMarkers() {
  return JSON.parse(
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
}

async function verifyTestMedia() {
  const path = join(workspace, "media/.video-x-root");
  const marker = (await readRequired(path)).trim().toLowerCase();
  const expected = registeredMarkers()[containerMedia];
  if (!markerPattern.test(marker) || (expected && expected !== marker))
    throw Error("test 样片目录标识与数据库登记不符");
}

async function verifyDiskMarkers() {
  const host = parseConfig(
    await readRequired(join(reader, "host.json")),
    "test host.json",
  );
  const registered = registeredMarkers();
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

function verifyPlaybackAccess() {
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
}

async function verifyGateway() {
  await waitFor(async () => {
    const response = await fetch(gateway + "/api/health/ready", {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok && (await response.json()).status === "ok";
  }, "test 网关 8280 未就绪，请检查 test Compose 状态");
  console.log("test 网关 8280 就绪。");
}

async function registerReader(config) {
  if (independent) return updateInstalledReader();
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

async function updateInstalledReader() {
  const scratch = await mkdtemp(join(tmpdir(), "vx-reader-package-"));
  const current = join(reader, "app");
  const next = join(reader, "app." + randomUUID());
  const previous = join(reader, "app." + randomUUID());
  try {
    run("pnpm", ["--filter", "@video-x/server", "build"], "宿主机程序构建失败");
    run(
      "pnpm",
      ["--filter", "@video-x/server", "deploy", "--prod", join(scratch, "app")],
      "无法打包独立宿主机程序",
    );
    await cp(join(scratch, "app"), next, {
      recursive: true,
      verbatimSymlinks: true,
    });
    await rename(current, previous);
    try {
      await rename(next, current);
      run(
        "/bin/launchctl",
        ["kickstart", "-k", `gui/${process.getuid()}/${label}`],
        "无法重载播放服务",
      );
      const { host } = await loadReaderConfig();
      await verifyReader(host.port);
    } catch (error) {
      await rm(current, { recursive: true, force: true });
      await rename(previous, current);
      run(
        "/bin/launchctl",
        ["kickstart", "-k", `gui/${process.getuid()}/${label}`],
        "无法回退播放服务",
      );
      throw error;
    }
    await rm(previous, { recursive: true });
  } finally {
    await rm(scratch, { recursive: true, force: true });
    await rm(next, { recursive: true, force: true });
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

function buildTestImages(services) {
  const release = "test-local-" + randomUUID().slice(0, 8);
  const revision = run("git", ["rev-parse", "HEAD"], "无法读取源码提交", quiet);
  const dirty = Boolean(
    run("git", ["status", "--porcelain"], "无法读取工作区状态", quiet),
  );
  const images = Object.fromEntries(
    services.map((name) => [
      name,
      `video-x-${name === "gateway" ? "gateway" : "api"}:${release}`,
    ]),
  );
  for (const image of new Set(Object.values(images))) {
    const target = image === images.gateway ? "gateway" : "runtime";
    run(
      "docker",
      [
        "build",
        "--target",
        target,
        "--label",
        `org.opencontainers.image.revision=${revision}`,
        "--label",
        `io.video-x.workspace.dirty=${dirty}`,
        "-t",
        image,
        repo,
      ],
      `test ${target} 镜像构建失败`,
    );
  }
  console.log(`源码 ${revision}${dirty ? "（包含工作区改动）" : ""}`);
  return images;
}

function checkComposeMounts(names) {
  const { services, volumes } = parseConfig(
    compose(["config", "--format", "json"], "test Compose 配置无效", quiet),
    "test Compose 配置",
  );
  if (
    independent &&
    (!volumes.artwork?.external ||
      volumes.artwork.name !== "video-x-test_artwork")
  )
    throw Error("test 图片卷名称不符");
  verifyTestMounts(services, names, workspace, snapshotDir, independent);
}

function imageExists(image) {
  run("docker", ["image", "inspect", image], `缺少本地镜像 ${image}`, quiet);
}

function serviceImages(services, includeStopped = false) {
  return Object.fromEntries(
    services.map((name) => {
      const id = compose(
        ["ps", ...(includeStopped ? ["--all"] : []), "-q", name],
        `无法找到 test ${name}`,
        quiet,
      );
      if (!id) throw Error(`test ${name} 未运行，请先恢复 test 环境`);
      const image = run(
        "docker",
        ["inspect", "--format", "{{.Config.Image}}", id],
        `无法读取 test ${name} 正在运行的镜像`,
        quiet,
      );
      imageExists(image);
      return [name, image];
    }),
  );
}

async function startRelease(services, images) {
  const file = join(runtime, independent ? "compose.json" : "mounts.json");
  const mounts = parseConfig(await readRequired(file), "test mounts.json");
  for (const name of services) mounts.services[name].image = images[name];
  await install(file, JSON.stringify(mounts, null, 2) + "\n");
  compose([...up, "--no-deps", ...services], "test 服务启动失败");
  if (services.includes("api")) {
    if (!services.includes("gateway"))
      compose(
        ["exec", "-T", "gateway", "nginx", "-s", "reload"],
        "无法重载 test 网关",
      );
    verifyPlaybackAccess();
  }
  await verifyGateway();
  const running = serviceImages(services);
  for (const name of services) {
    if (running[name] !== images[name])
      throw Error(`test ${name} 运行的镜像与发布镜像不同`);
    console.log(`test ${name} ${running[name]}`);
  }
}

async function deploy(scope, rollback) {
  const services = scopes[scope];
  if (scope === "reader") {
    const config = await loadReaderConfig();
    const active = parseConfig(
      await readRequired(join(reader, "active-host.json")),
      "test 播放服务运行配置",
    );
    if (
      config.host.port !== active.port ||
      config.host.token !== active.token ||
      JSON.stringify(config.host.roots) !== JSON.stringify(active.roots) ||
      JSON.stringify(config.host.mediaJobs) !== JSON.stringify(active.mediaJobs)
    )
      throw Error(
        "播放服务连接配置已改变，请用 pnpm restore:test 同步 API 和宿主服务",
      );
    await registerReader(config);
    await verifyReader(config.host.port);
    verifyPlaybackAccess();
    return;
  }
  if (scope !== "gateway") {
    if (!independent) await configure();
    await verifyTestMedia();
  }
  checkComposeMounts(services);
  const previous = serviceImages(services, rollback);
  const history = join(runtime, "images.before-deploy.json");
  const saved = parseConfig(
    await readFile(history, "utf8").catch((error) => {
      if (error.code === "ENOENT") return "{}";
      throw error;
    }),
    "test 镜像回滚记录",
  );
  if (rollback) {
    for (const name of services) {
      if (!saved[name]) throw Error(`没有 test ${name} 的上一版镜像记录`);
      imageExists(saved[name]);
    }
  }
  const images = rollback ? saved : buildTestImages(services);
  await install(
    history,
    JSON.stringify({ ...saved, ...previous }, null, 2) + "\n",
  );
  try {
    await startRelease(services, images);
  } catch (error) {
    console.error(`${error.message}，正在恢复发布前的镜像。`);
    await startRelease(services, previous);
    await install(history, JSON.stringify(saved, null, 2) + "\n");
    throw error;
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      images: { type: "string" },
      prepare: { type: "boolean" },
      check: { type: "boolean" },
      deploy: { type: "boolean" },
      scope: { type: "string" },
      rollback: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(
      "pnpm restore:test [--images /绝对路径/test-images.tar] [--prepare | --check]",
    );
    console.log(
      "pnpm deploy:test [--scope all|gateway|api|worker|backend|reader] [--rollback]",
    );
    return;
  }
  if (values.check && (values.prepare || values.images))
    throw Error("--check 请单独使用");
  if (values.deploy && (values.prepare || values.check || values.images))
    throw Error("pnpm deploy:test 请单独使用");
  const scope = values.scope ?? "all";
  if (
    (!values.deploy && (values.scope || values.rollback)) ||
    !Object.hasOwn(scopes, scope)
  )
    throw Error("请用 pnpm deploy:test --help 查看发布范围");
  if (scope === "reader" && values.rollback)
    throw Error("请用对应版本的源码发布 reader");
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
    await verifyTestMedia();
    if (independent) checkComposeMounts(scopes.all);
    await verifyReader(port);
    verifyPlaybackAccess();
    await verifyGateway();
    console.log("test 样片目录、真实盘标识和 macOS 播放服务检查通过。");
    return;
  }
  const lock = join(runtime, "release.lock");
  await mkdir(lock).catch((error) => {
    if (error.code === "EEXIST") throw Error("test 已有发布或恢复操作在进行");
    throw error;
  });
  try {
    if (values.deploy) await deploy(scope, values.rollback);
    else if (independent)
      throw Error(
        "独立部署请用 pnpm restore:deployment 恢复备份，或用 --check 核对已运行环境",
      );
    else await restore(values);
  } finally {
    await rmdir(lock);
  }
}

async function restore(values) {
  const config = await configure();
  checkComposeMounts(scopes.all);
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
  await verifyTestMedia();
  await registerReader(config);
  await verifyReader(config.host.port);
  compose(
    [...up, "--no-deps", "api", "worker", "gateway"],
    "test Compose 启动失败",
  );
  await publishViewer();
  verifyPlaybackAccess();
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
