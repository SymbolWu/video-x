import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const stateRoot = join(homedir(), "Library/Application Support/video-x");
export const repo = fileURLToPath(new URL("..", import.meta.url));
export const serviceNames = ["db", "api", "worker", "gateway"];
export const artTarget = "/var/lib/video-x/art";
export const dbTarget = "/var/lib/postgresql/data";
const hostLabels = {
  test: "com.video-x.test-playback-reader",
  production: "com.video-x.production-android-lan",
};
export const productionReaderLabel = "com.video-x.production-playback-reader";

export function environmentName(environment) {
  if (environment !== "test" && environment !== "production")
    throw Error("请选择 test 或 production");
  return "video-x-" + environment;
}

export function installedDirectory(environment) {
  environmentName(environment);
  return join(stateRoot, "deploy", environment);
}

export function run(program, args, options = {}) {
  const { capture = false, inputFd, outputFd, ...extra } = options;
  const result = spawnSync(program, args, {
    encoding: "utf8",
    stdio: [
      inputFd ?? "ignore",
      outputFd ?? (capture ? "pipe" : "inherit"),
      "inherit",
    ],
    maxBuffer: 16 * 1024 * 1024,
    ...extra,
  });
  if (result.error || result.status !== 0)
    throw Error(
      `${program} ${args[0] ?? ""} failed (${result.error?.code ?? result.status})`,
    );
  if (Buffer.isBuffer(result.stdout)) return result.stdout;
  return result.stdout?.trim() ?? "";
}
export const capture = (command, args) => run(command, args, { capture: true });
export const readJSON = (file) => JSON.parse(readFileSync(file, "utf8"));

export function writeJSON(file, value) {
  const temp = file + "." + randomUUID();
  writeFileSync(temp, JSON.stringify(value, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(temp, file);
}

export function composeAt(directory, args, options) {
  return run(
    "docker",
    ["compose", "-f", join(directory, "compose.json"), ...args],
    options,
  );
}

export async function lock(directory, work) {
  const file = join(directory, "release.lock");
  mkdirSync(file, { mode: 0o700 });
  try {
    return await work();
  } finally {
    rmdirSync(file);
  }
}

export function verifyVolumes(config, name, names = {}) {
  if (config.name !== name) throw Error("Compose 项目名称不符");
  for (const key of ["postgres", "artwork"]) {
    const volume = config.volumes[key];
    if (!volume?.external || volume.name !== (names[key] ?? `${name}_${key}`))
      throw Error(`错误的 ${key} 卷配置`);
  }
  for (const [service, key, target] of [
    ["db", "postgres", dbTarget],
    ["api", "artwork", artTarget],
    ["worker", "artwork", artTarget],
  ]) {
    const volume = config.services[service].volumes?.find(
      (v) => v.target === target,
    );
    if (volume?.type !== "volume" || volume.source !== key)
      throw Error(`${service} 未正确挂载 ${key} 卷`);
  }
}

export function productionApiWithoutMediaMounts(config) {
  verifyVolumes(config, environmentName("production"));
  const api = config.services.api;
  const env = api.environment;
  const roots = JSON.parse(env.VIDEO_X_PLAYBACK_READER_ROOTS ?? "[]");
  const layout = JSON.parse(env.VIDEO_X_STORAGE_LAYOUT ?? "{}");
  const primary = env.VIDEO_X_MEDIA_ROOT ?? "/media/library";
  const registered = [
    ...(layout.readRoots ?? []),
    ...(layout.targets ?? []).map((target) => target.root ?? primary),
  ];
  if (
    !env.VIDEO_X_PLAYBACK_READER_URL ||
    !env.VIDEO_X_PLAYBACK_READER_TOKEN ||
    !Array.isArray(roots) ||
    !roots.length ||
    !registered.every((root) => root === primary || roots.includes(root))
  )
    throw Error("生产 API 配置的外置盘必须由 macOS 媒体服务读取");
  const volumes = api.volumes.filter((mount) => {
    if (mount.type !== "bind") return true;
    const mapped = roots.some(
      (root) => mount.target === root || mount.target.startsWith(root + "/"),
    );
    if (!mapped && mount.source.startsWith("/Volumes/"))
      throw Error(`生产 API 有未登记的外置盘挂载 ${mount.target}`);
    return !mapped;
  });
  return {
    ...config,
    services: { ...config.services, api: { ...api, volumes } },
  };
}

export function installedConfig(
  config,
  environment,
  legacy,
  directory,
  images,
) {
  const name = environmentName(environment);
  if (config.name !== name) throw Error("旧配置的环境名称不符");
  const next = structuredClone(config);
  delete next["x-media"];
  delete next["x-runtime"];
  for (const [service, spec] of Object.entries(next.services)) {
    delete spec.build;
    delete spec.env_file;
    if (images[service]) spec.image = images[service];
    if (service === "migrate") spec.image = images.api;
    spec.volumes = (spec.volumes ?? []).map((mount) => {
      if (mount.target === artTarget)
        return { type: "volume", source: "artwork", target: artTarget };
      if (mount.type !== "bind") return mount;
      const { source } = mount;
      if (
        source === join(legacy, "media") ||
        source.startsWith(join(legacy, "media") + "/")
      ) {
        return {
          ...mount,
          source: relative(
            directory,
            join(
              stateRoot,
              "workspaces",
              environment,
              source.slice(legacy.length),
            ),
          ),
        };
      }
      if (source === join(stateRoot, "storage-status"))
        return { ...mount, source: relative(directory, source) };
      if (
        environment !== "production" ||
        !source.startsWith("/Volumes/") ||
        !mount.target.startsWith("/legacy/")
      ) {
        throw Error(`未识别的 ${service} 挂载 ${mount.target}`);
      }
      return mount;
    });
  }
  next.volumes = Object.fromEntries(
    ["postgres", "artwork"].map((key) => [
      key,
      { external: true, name: `${name}_${key}` },
    ]),
  );
  // Compose config returns resolved values. Escape dollar signs on re-entry.
  for (const { environment: vars } of Object.values(next.services)) {
    for (const [key, value] of Object.entries(vars ?? {}))
      if (typeof value === "string")
        vars[key] = value.replaceAll("$", () => "$$");
  }
  verifyVolumes(next, name);
  return next;
}

function legacyCompose(environment) {
  return join(repo, ".runtime/environments", environment, "compose");
}

function runningImages(wrapper) {
  return Object.fromEntries(
    serviceNames.map((service) => {
      const ids = capture(wrapper, ["ps", "-q", service]).split(/\s+/);
      if (ids.length !== 1 || !ids[0]) throw Error(`${service} 必须正常运行`);
      return [
        service,
        capture("docker", ["inspect", "--format", "{{.Config.Image}}", ids[0]]),
      ];
    }),
  );
}

export function assertIdle(compose) {
  const sql = `SELECT
    (SELECT count(*) FROM video_x.import_move_runs WHERE state IN ('queued','running','cleanup')) +
    (SELECT count(*) FROM video_x.import_batches WHERE finished_at IS NULL) +
    (SELECT count(*) FROM pgboss.job WHERE name IN ('media.move','media.scan') AND state IN ('created','retry','active'))`;
  const count = compose(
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
      sql,
    ],
    { capture: true },
  );
  if (count !== "0") throw Error("存在待处理的文件任务，请等该环境的任务完成");
}

const helper = "postgres:16.14-alpine";
export const volumeRun = (mounts, args, options) =>
  run(
    "docker",
    [
      "run",
      "--rm",
      "--pull=never",
      "--network=none",
      "--read-only",
      ...(options?.inputFd === undefined ? [] : ["-i"]),
      ...mounts.flatMap((mount) => ["--mount", mount]),
      "--entrypoint",
      "/bin/sh",
      helper,
      ...args,
    ],
    options,
  );
export const artMount = (name, writable = false) =>
  `type=volume,source=${name},target=/art,volume-nocopy${writable ? "" : ",readonly"}`;

export function applyArtworkOwner(volume, services) {
  const user = services.api.user ?? "1000:1000";
  if (!/^\d+:\d+$/.test(user) || (services.worker.user ?? "1000:1000") !== user)
    throw Error("API 和 Worker 必须使用相同的数字 UID:GID 访问图片卷");
  volumeRun(
    [artMount(volume, true)],
    ["-ec", 'chown -R "$1" /art', "sh", user],
  );
}

function preflightProduction(config) {
  const mounts = new Set();
  for (const name of ["api", "worker"]) {
    for (const entry of config.services[name].volumes ?? []) {
      if (entry.type === "bind" && entry.source.startsWith("/Volumes/"))
        mounts.add(entry.source);
    }
  }
  const sources = [...mounts].map(
    (source, n) => `type=bind,source=${source},target=/probe-${n},readonly`,
  );
  if (sources.length) volumeRun(sources, ["-ec", "true"]);
}

function prepare(environment) {
  const name = environmentName(environment);
  const directory = installedDirectory(environment);
  if (existsSync(join(directory, "installed.json")))
    throw Error("该环境已完成部署目录迁移");
  const legacy = dirname(legacyCompose(environment));
  const wrapper = legacyCompose(environment);
  const config = installedConfig(
    JSON.parse(
      capture(wrapper, ["--profile", "tools", "config", "--format", "json"]),
    ),
    environment,
    legacy,
    directory,
    runningImages(wrapper),
  );
  if (environment === "production") preflightProduction(config);
  mkdirSync(directory, { mode: 0o700, recursive: true });
  const workspace = join(stateRoot, "workspaces", environment);
  mkdirSync(workspace, { mode: 0o700, recursive: true });
  const media = join(workspace, "media");
  if (!existsSync(media))
    cpSync(join(legacy, "media"), media, {
      recursive: true,
      preserveTimestamps: true,
      verbatimSymlinks: true,
    });

  copyFileSync(join(legacy, "login.json"), join(directory, "login.json"));
  const component = environment === "test" ? "playback-reader" : "android-lan";
  const componentDir = join(directory, component);
  mkdirSync(componentDir, { mode: 0o700, recursive: true });
  if (environment === "test") {
    const entry = join(componentDir, "app/dist/entrypoints/playback-reader.js");
    if (!existsSync(entry))
      throw Error("请先用 pnpm deploy --prod 安装独立的 test 播放服务");
    for (const file of ["active-host.json", "host.json"])
      copyFileSync(join(legacy, component, file), join(componentDir, file));
  } else {
    // Existing LAN credentials and allow-list stay paired with the installed proxy.
    const source = join(legacy, component);
    for (const file of readdirSync(source))
      if (!file.endsWith(".log"))
        cpSync(join(source, file), join(componentDir, file), {
          recursive: true,
        });
  }
  const launchPath = join(
    homedir(),
    "Library/LaunchAgents",
    hostLabels[environment] + ".plist",
  );
  const oldLaunch = capture("/usr/bin/plutil", [
    "-convert",
    "json",
    "-o",
    "-",
    launchPath,
  ]);
  const launch = JSON.parse(oldLaunch);
  launch.ProgramArguments = launch.ProgramArguments.map((arg) =>
    arg.startsWith(join(legacy, component))
      ? componentDir + arg.slice(join(legacy, component).length)
      : arg,
  );
  if (environment === "test")
    launch.ProgramArguments[1] = join(
      componentDir,
      "app/dist/entrypoints/playback-reader.js",
    );
  for (const key of ["StandardOutPath", "StandardErrorPath"]) {
    if (launch[key])
      launch[key] = join(
        componentDir,
        key === "StandardOutPath" ? "stdout.log" : "stderr.log",
      );
  }
  writeJSON(join(directory, "launch.json"), launch);
  writeJSON(join(directory, "compose.json"), config);
  for (const file of ["deployment-data.mjs", "deployment-layout.mjs"])
    copyFileSync(join(repo, "tooling", file), join(directory, file));
  const runner =
    '#!/bin/sh\nset -eu\nhere=$(CDPATH="" cd -- "$(dirname -- "$0")" && pwd)\nexec docker compose -f "$here/compose.json" "$@"\n';
  writeFileSync(join(directory, "compose"), runner, { mode: 0o700 });
  verifyVolumes(
    JSON.parse(
      composeAt(directory, ["config", "--format", "json"], { capture: true }),
    ),
    name,
  );
  console.log("已准备 " + directory);
}

export function startHostService(directory) {
  const launch = readJSON(join(directory, "launch.json"));
  const name = launch.Label;
  if (![...Object.values(hostLabels), productionReaderLabel].includes(name))
    throw Error("无法识别的 LaunchAgent");
  const domain = "gui/" + process.getuid();
  const path = join(homedir(), "Library/LaunchAgents", name + ".plist");
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const xml = capture("/usr/bin/plutil", [
    "-convert",
    "xml1",
    "-o",
    "-",
    join(directory, "launch.json"),
  ]);
  const previous = existsSync(path) ? readFileSync(path) : null;
  if (
    spawnSync("/bin/launchctl", ["print", domain + "/" + name], {
      stdio: "ignore",
    }).status === 0
  )
    run("/bin/launchctl", ["bootout", domain + "/" + name]);
  writeFileSync(path, xml + "\n", { mode: 0o600 });
  try {
    run("/bin/launchctl", ["bootstrap", domain, path]);
  } catch (error) {
    if (previous) {
      writeFileSync(path, previous, { mode: 0o600 });
      run("/bin/launchctl", ["bootstrap", domain, path]);
    } else rmSync(path, { force: true });
    throw error;
  }
  return () => {
    run("/bin/launchctl", ["bootout", domain + "/" + name]);
    if (previous) {
      writeFileSync(path, previous, { mode: 0o600 });
      run("/bin/launchctl", ["bootstrap", domain, path]);
    } else rmSync(path, { force: true });
  };
}

export function waitReady(environment) {
  const port = environment === "test" ? 8280 : 8380;
  run("curl", [
    "--fail",
    "--silent",
    "--show-error",
    "--retry",
    "20",
    "--retry-delay",
    "1",
    "--retry-connrefused",
    "--max-time",
    "5",
    `http://127.0.0.1:${port}/api/health/ready`,
  ]);
}

function cutover(environment) {
  const name = environmentName(environment);
  const directory = installedDirectory(environment);
  if (existsSync(join(directory, "installed.json")))
    throw Error("该环境已完成部署目录迁移");
  const wrapper = legacyCompose(environment);
  const old = (args, options) => run(wrapper, args, options);
  const config = readJSON(join(directory, "compose.json"));
  verifyVolumes(config, name);
  if (environment === "production") preflightProduction(config);
  assertIdle(old);
  const art = join(dirname(wrapper), "art");
  const mounts = [
    `type=bind,source=${art},target=/source,readonly`,
    artMount(name + "_artwork", true),
  ];
  const copyArtwork =
    "set -o pipefail; tar -cf - -C /source . | tar -xpf - -C /art";
  const verifyArtwork =
    "set -o pipefail; (cd /source; find . -type f -exec sha256sum {} +) | (cd /art; sha256sum -cs -) >/dev/null 2>&1";
  // Do the bulk copy and hash comparison before interrupting existing requests.
  volumeRun(mounts, ["-ec", copyArtwork + "; " + verifyArtwork]);
  const services = ["api", "worker", "gateway"];
  const up = [
    "up",
    "-d",
    "--wait",
    "--wait-timeout",
    "75",
    "--no-build",
    "--pull",
    "never",
    "--no-deps",
  ];
  let revertHost;
  try {
    old(["stop", "api"]);
    assertIdle(old);
    old(["stop", "worker"]);
    // Art keys are immutable content hashes. Recheck the file set while writers are stopped.
    const inventory = (path) =>
      volumeRun(
        mounts,
        [
          "-ec",
          'cd "$1"; find . -type f | grep -v "^./[.]migration-check$" | sort',
          "sh",
          path,
        ],
        { capture: true },
      );
    if (inventory("/source") !== inventory("/art"))
      volumeRun(mounts, ["-ec", copyArtwork + "; " + verifyArtwork]);
    applyArtworkOwner(name + "_artwork", config.services);
    const media = join(stateRoot, "workspaces", environment, "media");
    run("/usr/bin/rsync", [
      "-a",
      join(dirname(wrapper), "media") + "/",
      media + "/",
    ]);
    revertHost = startHostService(directory);
    composeAt(directory, [...up, ...services]);
    composeAt(directory, ["exec", "-T", "gateway", "nginx", "-s", "reload"]);
    waitReady(environment);
    writeJSON(join(directory, "installed.json"), { environment });
    console.log("\n已切换 " + name);
  } catch (error) {
    console.error("切换失败，恢复原容器配置。");
    if (revertHost) revertHost();
    old([...up, ...services]);
    old(["exec", "-T", "gateway", "nginx", "-s", "reload"]);
    throw error;
  }
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { env: { type: "string" } },
  });
  const [operation] = positionals;
  const environment = values.env;
  environmentName(environment);
  if (operation === "prepare") prepare(environment);
  else if (operation === "cutover")
    await lock(installedDirectory(environment), () => cutover(environment));
  else
    throw Error(
      "用法: node tooling/deployment-layout.mjs prepare|cutover --env test|production",
    );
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
