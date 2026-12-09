import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  timingSafeEqual,
  randomBytes,
  randomUUID,
} from "node:crypto";
import {
  closeSync,
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  applyArtworkOwner,
  artMount,
  assertIdle,
  capture,
  composeAt,
  environmentName,
  installedDirectory,
  lock,
  readJSON,
  run,
  serviceNames,
  startHostService,
  stateRoot,
  verifyVolumes,
  volumeRun,
  waitReady,
  writeJSON,
} from "./deployment-layout.mjs";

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
const deployment = "deployment.tar.gz.enc";
const scripts = ["deployment-data.mjs", "deployment-layout.mjs"];
const payloads = [
  "db.dump",
  "art.tar",
  "workspace.tar",
  "images.tar",
  deployment,
  ...scripts,
];
const tar = "/usr/bin/tar";
const filePattern = /^[a-f0-9]{64}$/;
const dumpCommand = [
  "exec",
  "-T",
  "db",
  "pg_dump",
  "-U",
  "video_x",
  "-d",
  "video_x",
  "-Fc",
];

async function checksum(file) {
  const hash = createHash("sha256");
  for await (const bytes of createReadStream(file)) hash.update(bytes);
  return hash.digest("hex");
}

function secret(keyFile) {
  const data = readFileSync(keyFile);
  if (data.length !== 32) throw Error("备份密钥必须为 32 字节");
  return data;
}

function seal(data, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}

function unseal(data, key) {
  const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
}

function writeStream(path, fn) {
  const fd = openSync(path, "wx", 0o600);
  try {
    return fn(fd);
  } finally {
    closeSync(fd);
  }
}

function readStream(path, fn) {
  const fd = openSync(path, "r");
  try {
    return fn(fd);
  } finally {
    closeSync(fd);
  }
}

function query(compose, sql) {
  return compose(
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
}

function databaseInventory(compose) {
  const assets = query(
    compose,
    "SELECT storage_key FROM video_x.assets WHERE state='ready' ORDER BY storage_key",
  )
    .split("\n")
    .filter(Boolean);
  if (!assets.every((key) => filePattern.test(key)))
    throw Error("数据库含无效的图片存储键");
  const counts = JSON.parse(
    query(
      compose,
      `SELECT json_build_object(
    'media', (SELECT count(*) FROM video_x.media_items),
    'artLinks', (SELECT count(*) FROM video_x.media_images),
    'assets', (SELECT count(*) FROM video_x.assets WHERE state='ready')
  )`,
    ),
  );
  return {
    assets,
    counts,
    digest: createHash("sha256").update(assets.join("\n")).digest("hex"),
  };
}

function verifyArtwork(volume, assets, hashFiles = false) {
  const files = volumeRun(
    [artMount(volume)],
    [
      "-ec",
      hashFiles
        ? "cd /art; find . -maxdepth 1 -type f -exec sha256sum {} +"
        : "cd /art; find . -maxdepth 1 -type f",
    ],
    { capture: true },
  )
    .split("\n")
    .filter(Boolean);
  const names = new Set(
    files.map((line) => {
      if (!hashFiles) return line.replace(/^\.\//, "");
      const [hash, path] = line.split(/\s+/, 2);
      const name = path.replace(/^\.\//, "");
      if (filePattern.test(name) && name !== hash)
        throw Error("图片校验和与存储键不符");
      return name;
    }),
  );
  const missing = assets.filter((key) => !names.has(key)).length;
  if (missing) throw Error(`数据库引用的图片中有 ${missing} 张缺失`);
}

function inspectVolumes(compose, name, names) {
  const config = JSON.parse(
    compose(["config", "--format", "json"], { capture: true }),
  );
  verifyVolumes(config, name, names);
  const inspectMount = (service, target, volume) => {
    const cid = compose(["ps", "-q", service], { capture: true });
    if (!cid) throw Error(`${service} 未运行`);
    const mounts = JSON.parse(
      capture("docker", ["inspect", "--format", "{{json .Mounts}}", cid]),
    );
    if (
      !mounts.some(
        (mount) =>
          mount.Type === "volume" &&
          mount.Name === volume &&
          mount.Destination === target,
      )
    )
      throw Error(`${service} 没有使用指定的数据卷`);
  };
  inspectMount(
    "db",
    "/var/lib/postgresql/data",
    names?.postgres ?? name + "_postgres",
  );
  return { config, inspectMount };
}

function imageInfo(compose, config) {
  const images = {};
  const running = config.services["media-db-relay"]
    ? [...serviceNames, "media-db-relay"]
    : serviceNames;
  for (const service of running) {
    const cid = compose(["ps", "-q", service], { capture: true });
    if (!cid) throw Error(`${service} 未运行`);
    const image = config.services[service].image;
    const actual = capture("docker", [
      "inspect",
      "--format",
      "{{.Image}}",
      cid,
    ]);
    if (
      capture("docker", ["image", "inspect", "--format", "{{.Id}}", image]) !==
      actual
    )
      throw Error(`${service} 运行镜像与已安装配置不符`);
    images[image] = actual;
  }
  return images;
}

async function backup(environment, destination, keyFile) {
  const name = environmentName(environment);
  const directory = installedDirectory(environment);
  const compose = (args, options) => composeAt(directory, args, options);
  const key = secret(keyFile);
  const { config, inspectMount } = inspectVolumes(compose, name);
  inspectMount("api", "/var/lib/video-x/art", name + "_artwork");
  inspectMount("worker", "/var/lib/video-x/art", name + "_artwork");
  const images = imageInfo(compose, config);
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const base = join(destination, environment);
  mkdirSync(base, { mode: 0o700, recursive: true });
  const pending = mkdtempSync(join(base, ".incomplete-"));
  const components =
    environment === "test"
      ? ["playback-reader"]
      : ["android-lan", "playback-reader"];
  for (const component of components)
    if (!existsSync(join(directory, component)))
      throw Error("缺少宿主程序 " + component);
  // The source services remain up while capturing the immutable images and installation files.
  writeStream(join(pending, "images.tar"), (outputFd) =>
    run("docker", ["image", "save", ...Object.keys(images)], { outputFd }),
  );
  const tarArgs = [
    "-C",
    directory,
    "--exclude",
    "*.log",
    "--exclude",
    ".DS_Store",
    "-czf",
    "-",
    "compose.json",
    "compose",
    "deployment-layout.mjs",
    "deployment-data.mjs",
    "launch.json",
    "login.json",
    ...components,
  ];
  const packed = run(tar, tarArgs, {
    capture: true,
    encoding: null,
    maxBuffer: 128 * 1024 * 1024,
  });
  writeFileSync(join(pending, deployment), seal(packed, key), {
    mode: 0o600,
    flag: "wx",
  });

  let inventory;
  assertIdle(compose);
  try {
    compose(["stop", "api"]);
    assertIdle(compose);
    compose(["stop", "worker"]);
    inventory = databaseInventory(compose);
    verifyArtwork(name + "_artwork", inventory.assets);
    writeStream(join(pending, "db.dump"), (outputFd) =>
      compose(dumpCommand, { outputFd }),
    );
    writeStream(join(pending, "art.tar"), (outputFd) =>
      volumeRun([artMount(name + "_artwork")], ["-ec", "tar -cf - -C /art ."], {
        outputFd,
      }),
    );
    writeStream(join(pending, "workspace.tar"), (outputFd) =>
      run(
        tar,
        ["-C", join(stateRoot, "workspaces", environment), "-cf", "-", "media"],
        { outputFd },
      ),
    );
  } finally {
    compose(["start", "--wait", "--wait-timeout", "75", "api", "worker"]);
    compose(["exec", "-T", "gateway", "nginx", "-s", "reload"]);
    waitReady(environment);
  }
  for (const file of scripts)
    copyFileSync(join(directory, file), join(pending, file));
  const hashes = {};
  for (const file of payloads)
    hashes[file] = await checksum(join(pending, file));
  const manifest = {
    format: 1,
    environment,
    timestamp,
    images,
    counts: inventory.counts,
    assetDigest: inventory.digest,
    hashes,
  };
  writeJSON(join(pending, "manifest.json"), {
    ...manifest,
    signature: createHmac("sha256", key)
      .update(JSON.stringify(manifest))
      .digest("hex"),
  });
  const result = join(base, timestamp);
  renameSync(pending, result);
  console.log("\n备份完成 " + result);
}

async function validatedManifest(archive, environment, key) {
  const { signature, ...manifest } = readJSON(join(archive, "manifest.json"));
  const expected = createHmac("sha256", key)
    .update(JSON.stringify(manifest))
    .digest();
  if (
    typeof signature !== "string" ||
    !filePattern.test(signature) ||
    !timingSafeEqual(expected, Buffer.from(signature, "hex"))
  )
    throw Error("备份清单认证失败，请核对恢复密钥");

  if (manifest.format !== 1 || manifest.environment !== environment)
    throw Error("备份格式或环境不符");
  for (const file of payloads) {
    if ((await checksum(join(archive, file))) !== manifest.hashes[file])
      throw Error(`${file} 校验和不符`);
  }
  return manifest;
}

function restoreImages(archive, expected) {
  const list = Object.entries(expected);
  let needsLoad = false;
  for (const [image, digest] of list) {
    const found = spawnImageId(image);
    if (found && found !== digest)
      throw Error("本机镜像标签与备份冲突 " + image);
    if (!found) needsLoad = true;
  }
  if (needsLoad)
    run("docker", ["image", "load", "-i", join(archive, "images.tar")]);
  for (const [image, digest] of list)
    if (spawnImageId(image) !== digest)
      throw Error("恢复后的镜像摘要不符 " + image);
}

function spawnImageId(image) {
  try {
    return capture("docker", [
      "image",
      "inspect",
      "--format",
      "{{.Id}}",
      image,
    ]);
  } catch {
    return "";
  }
}

export function relocateRestoredConfig(config, name, media, port, drill) {
  config.name = name;
  config.networks.default.name = name + "_default";
  if (drill) delete config.services["media-db-relay"];
  for (const key of ["postgres", "artwork"])
    config.volumes[key].name = name + "_" + key;
  for (const spec of Object.values(config.services)) {
    spec.volumes = (spec.volumes ?? [])
      .filter(
        (mount) =>
          !(
            drill &&
            mount.type === "bind" &&
            (mount.source.startsWith("/Volumes/") ||
              mount.target === "/run/video-x/storage-status")
          ),
      )
      .map((mount) => {
        if (
          mount.type === "bind" &&
          (mount.target === "/media/library" ||
            mount.target.startsWith("/media/library/"))
        )
          mount.source = media + mount.target.slice("/media/library".length);
        return mount;
      });
  }
  config.services.gateway.ports[0].published = String(port);
  config.services.api.environment.ALLOWED_ORIGINS = `http://localhost:${port},http://127.0.0.1:${port}`;
}

function restoreHostService(directory, component, configDirectory = directory) {
  const launchFile = join(configDirectory, "launch.json");
  const launch = readJSON(launchFile);
  const componentStart = launch.ProgramArguments[1].lastIndexOf(
    "/" + component + "/",
  );
  if (componentStart < 0) throw Error("无法定位备份内的宿主程序");
  const old = launch.ProgramArguments[1].slice(0, componentStart);
  const relocate = (path) =>
    path?.startsWith(old + "/") ? directory + path.slice(old.length) : path;
  for (const key of ["StandardOutPath", "StandardErrorPath"])
    if (launch[key]) launch[key] = relocate(launch[key]);
  launch.ProgramArguments = launch.ProgramArguments.map((argument, i) =>
    i === 0 ? process.execPath : relocate(argument),
  );
  writeJSON(launchFile, launch);
  startHostService(configDirectory);
}

export function stageRestoredMediaJobs(directory, media, environment) {
  const reader = join(directory, "playback-reader");
  const active = join(reader, "active-host.json");
  const staged = join(reader, "active-host.with-media-jobs.json");
  const { mediaJobs, ...readOnly } = readJSON(
    existsSync(staged) ? staged : active,
  );
  if (mediaJobs?.environment !== environment)
    throw Error("恢复的媒体任务配置与环境不符");
  const full = { ...readOnly, mediaJobs: { ...mediaJobs, workspace: media } };
  writeJSON(staged, full);
  if (existsSync(join(reader, "host.json")))
    writeJSON(join(reader, "host.json"), full);
  writeJSON(active, readOnly);
}

async function restore(environment, archive, keyFile, drill) {
  const original = environmentName(environment);
  const key = secret(keyFile);
  const manifest = await validatedManifest(archive, environment, key);
  const decrypted = unseal(
    readFileSync(join(archive, deployment)),
    secret(keyFile),
  );
  const port = (environment === "test" ? 8280 : 8380) + (drill ? 10000 : 0);
  const name = drill
    ? `${original}-restore-${randomUUID().slice(0, 8)}`
    : original;
  const rehearsal = join(stateRoot, "rehearsals", name);
  const directory = drill
    ? join(rehearsal, "deploy")
    : installedDirectory(environment);
  const workspace = drill
    ? join(rehearsal, "workspace")
    : join(stateRoot, "workspaces", environment);
  const liveNames = capture("docker", [
    "compose",
    "ls",
    "--all",
    "--format",
    "json",
  ]);
  if (
    JSON.parse(liveNames).some((entry) => entry.Name === name) ||
    existsSync(directory) ||
    existsSync(workspace)
  )
    throw Error("恢复目标已存在，请选择全新的恢复目标");
  const volumes = capture("docker", [
    "volume",
    "ls",
    "--format",
    "{{.Name}}",
  ]).split("\n");
  for (const key of ["postgres", "artwork"])
    if (volumes.includes(name + "_" + key))
      throw Error("恢复目标卷已存在，停止以保留现有数据");
  mkdirSync(dirname(directory), { mode: 0o700, recursive: true });
  mkdirSync(directory, { mode: 0o700 });
  mkdirSync(workspace, { mode: 0o700, recursive: true });
  const plain = join(directory, ".restore-" + randomUUID());
  try {
    writeFileSync(plain, decrypted, { mode: 0o600, flag: "wx" });
    run(tar, ["-xzf", plain, "-C", directory]);
  } finally {
    rmSync(plain, { force: true });
  }
  run(tar, ["-xf", join(archive, "workspace.tar"), "-C", workspace]);
  const file = join(directory, "compose.json");
  const config = readJSON(file);
  verifyVolumes(config, original);
  if (
    Object.values(config.services).some((spec) => !manifest.images[spec.image])
  )
    throw Error("部署引用了备份以外的镜像");
  relocateRestoredConfig(config, name, join(workspace, "media"), port, drill);
  for (const service of ["api", "worker", "migrate"])
    if (config.services[service]?.user)
      config.services[service].user = `${process.getuid()}:${process.getgid()}`;
  verifyVolumes(config, name);
  writeJSON(file, config);
  restoreImages(archive, manifest.images);

  for (const key of ["postgres", "artwork"])
    run("docker", [
      "volume",
      "create",
      "--label",
      `io.video-x.environment=${name}`,
      name + "_" + key,
    ]);
  const compose = (args, options) => composeAt(directory, args, options);
  compose([...up, "db"]);
  readStream(join(archive, "db.dump"), (inputFd) =>
    compose(
      [
        "exec",
        "-T",
        "db",
        "pg_restore",
        "--single-transaction",
        "--exit-on-error",
        "-U",
        "video_x",
        "-d",
        "video_x",
      ],
      { inputFd },
    ),
  );
  readStream(join(archive, "art.tar"), (inputFd) =>
    volumeRun(
      [artMount(name + "_artwork", true)],
      ["-ec", "tar -xf - -C /art"],
      { inputFd },
    ),
  );
  applyArtworkOwner(name + "_artwork", config.services);
  const inventory = databaseInventory(compose);
  if (
    inventory.digest !== manifest.assetDigest ||
    JSON.stringify(inventory.counts) !== JSON.stringify(manifest.counts)
  )
    throw Error("恢复后的数据库清单与备份不一致");
  verifyArtwork(name + "_artwork", inventory.assets, true);

  const hostOwned = Boolean(config.services["media-db-relay"]);
  if (!drill) {
    if (hostOwned) {
      stageRestoredMediaJobs(directory, join(workspace, "media"), environment);
      compose([...up, "media-db-relay"]);
    }
    if (environment === "test")
      restoreHostService(directory, "playback-reader");
    else {
      restoreHostService(directory, "android-lan");
      if (config.services.api.environment.VIDEO_X_PLAYBACK_READER_URL)
        restoreHostService(
          directory,
          "playback-reader",
          join(directory, "playback-reader"),
        );
    }
  }
  compose([...up, "api", "gateway"]);
  if (drill)
    run("curl", [
      "--fail",
      "--silent",
      "--show-error",
      "--retry",
      "15",
      "--retry-connrefused",
      `http://127.0.0.1:${port}/api/health/ready`,
    ]);
  else {
    waitReady(environment);
    writeJSON(join(directory, "installed.json"), { environment });
  }
  console.log(
    `\n恢复通过 ${JSON.stringify(inventory.counts)} · http://127.0.0.1:${port} · ${directory}`,
  );
  console.log("Worker 暂未启动，检查待处理任务和文件后再启动。");
  if (hostOwned)
    console.log(
      "恢复的媒体盘服务暂以只读模式运行。按部署手册核对待处理任务后启用写盘。",
    );
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      env: { type: "string" },
      to: { type: "string" },
      from: { type: "string" },
      key: { type: "string" },
      drill: { type: "boolean" },
      install: { type: "boolean" },
    },
  });
  const [operation] = positionals;
  if (operation === "keygen" && values.key) {
    const key = resolve(values.key);
    mkdirSync(dirname(key), { mode: 0o700, recursive: true });
    writeFileSync(key, randomBytes(32), { mode: 0o600, flag: "wx" });
    return;
  }
  const environment = values.env;
  if (!values.key) throw Error("请指定 --key <备份密钥>");
  environmentName(environment);
  const key = resolve(values.key);
  if (operation === "backup" && values.to) {
    await lock(installedDirectory(environment), () =>
      backup(environment, resolve(values.to), key),
    );
  } else if (
    operation === "restore" &&
    values.from &&
    !!values.drill !== !!values.install
  ) {
    await restore(environment, resolve(values.from), key, !!values.drill);
  } else
    throw Error(
      "用法: backup --env ... --to ... --key ... 或 restore --env ... --from ... --key ... [--drill | --install]",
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
