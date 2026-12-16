import { spawn } from "node:child_process";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { artworkDirectory } from "../apps/server/src/platform/artwork.ts";

// Docker Desktop keeps named volumes inside its VM. Only this local process
// sees the volume. It has no network, database connection or published port.
async function serve(path) {
  const directory = artworkDirectory(path);
  for await (const line of createInterface({ input: process.stdin })) {
    let result;
    try {
      const [op, key, data] = JSON.parse(line);
      if (op === "state") result = await directory.state();
      if (op === "read")
        result = (await directory.read(key)).toString("base64");
      if (op === "write") {
        await directory.write(key, Buffer.from(data, "base64"));
        result = true;
      }
    } catch {
      result = null;
    }
    if (!process.stdout.write(JSON.stringify(result ?? null) + "\n"))
      await once(process.stdout, "drain");
  }
}

export function artworkClient(child, path) {
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  child.stdin.on("error", () => child.stdout.destroy());
  async function request(op, key, data) {
    if (!child.stdin.writable) throw Error("图片卷连接已关闭");
    child.stdin.write(JSON.stringify([op, key, data]) + "\n");
    // The helper processes one request at a time in stdin order.
    const reply = await lines.next();
    if (reply.done) throw Error("图片卷连接已关闭");
    const value = JSON.parse(reply.value);
    if (value === null) throw Error("无法访问图片文件");
    return value;
  }
  return {
    path,
    state: () => request("state").catch(() => "unavailable"),
    read: async (key) => Buffer.from(await request("read", key), "base64"),
    write: (key, bytes) => request("write", key, bytes.toString("base64")),
  };
}

export async function devArtwork({ volume, image, user }) {
  const { capture, repo } = await import("./deployment-layout.mjs");
  // Docker would otherwise silently create an empty volume if it went missing.
  capture("docker", ["volume", "inspect", "--format", "{{.Name}}", volume]);
  const files = [
    "tooling/dev-artwork.mjs",
    "apps/server/src/platform/artwork.ts",
  ];
  const child = spawn(
    "docker",
    [
      "run",
      "--rm",
      "-i",
      "--pull=never",
      "--network=none",
      "--read-only",
      "--user",
      user,
      "--entrypoint",
      "node",
      "--mount",
      "type=volume,source=" + volume + ",target=/art,volume-nocopy",
      ...files.flatMap((file) => [
        "--mount",
        "type=bind,source=" +
          join(repo, file) +
          ",target=/dev-api/" +
          file +
          ",readonly",
      ]),
      image,
      "/dev-api/tooling/dev-artwork.mjs",
      "/art",
    ],
    { stdio: ["pipe", "pipe", "inherit"] },
  );
  await once(child, "spawn");
  const client = artworkClient(child, volume);
  if ((await client.state()) !== "writable") {
    child.stdin.end();
    throw Error("无法读写 test 图片卷，请检查 Docker Desktop 和卷权限");
  }
  return client;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await serve(process.argv[2]);
