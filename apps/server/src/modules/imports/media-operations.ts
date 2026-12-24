import path from "node:path";
import { spawn } from "node:child_process";
import { lstat, readdir, statfs } from "node:fs/promises";
import { AppError } from "../../platform/db.js";
import { readVideoFrame, type FrameOptions } from "./video-frame.js";
import { openVideo, probeVideo, rootMarker } from "./files.js";
import {
  directory,
  listDirectory,
  maybeStat,
  problem,
} from "./storage-paths.js";

export type FileVersion = { size: string; mtime: string };
export type ReadRequest = {
  root: string;
  relative: string;
  marker?: string;
  version?: FileVersion;
  frame?: FrameOptions;
};

const missing = (error: unknown) =>
  (error as NodeJS.ErrnoException).code === "ENOENT";

// macOS exposes the folder addition date separately from birthtime and mtime.
// Pass only the verified open descriptor, never a user path or script argument.
function folderDate(fd: number): Promise<string | null> {
  if (process.platform !== "darwin") return Promise.resolve(null);
  const script = `
    ObjC.import("Foundation")
    const url = $.NSURL.fileURLWithPath("/dev/fd/3")
    const value = Ref()
    if (url.getResourceValueForKeyError(value, $.NSURLAddedToDirectoryDateKey, null) && value[0])
      String(value[0].timeIntervalSince1970)
  `;
  return new Promise((resolve) => {
    const child = spawn(
      "/usr/bin/osascript",
      ["-l", "JavaScript", "-e", script],
      {
        stdio: ["ignore", "pipe", "ignore", fd],
        timeout: 2500,
      },
    );
    let output = "";
    child.stdout!.setEncoding("utf8").on("data", (s) => (output += s));
    child.on("error", () => resolve(null));
    child.on("close", (code) => {
      const date = new Date(Number(output.trim()) * 1000);
      resolve(
        code === 0 && date.getTime() > 0 && date.getUTCFullYear() <= 2500
          ? date.toISOString()
          : null,
      );
    });
  });
}

async function readFileVersion(
  root: string,
  { relative, version }: ReadRequest,
  operation: "file" | "probe" | "addedAt",
  ffprobe?: string,
) {
  const opened = await openVideo(root, relative).catch((error) => {
    if (missing(error))
      throw new AppError(409, "MEDIA_FILE_MISSING", "找不到这个视频文件。");
    throw new AppError(409, "MEDIA_FILE_UNREADABLE", "无法读取这个视频文件。");
  });
  const { file, size, mtime } = opened;
  const changed = () =>
    new AppError(409, "FILE_CHANGED", "文件已改变或仍在写入，请重新核对。");
  try {
    if (version && (version.size !== size || version.mtime !== mtime))
      throw changed();
    const addedAt = operation === "addedAt" ? await folderDate(file.fd) : null;
    const facts =
      operation === "probe"
        ? await probeVideo(file, relative, ffprobe).catch((error) => {
            if (missing(error))
              throw new AppError(503, "NO_PROBE", "媒体读取服务缺少 FFprobe。");
            return null;
          })
        : null;
    const after = await file.stat({ bigint: true });
    if (after.size.toString() !== size || after.mtimeNs.toString() !== mtime)
      throw changed();
    return { size, mtime, facts, addedAt };
  } finally {
    await file.close();
  }
}

function parent(relative: string) {
  const dir = path.dirname(relative);
  return dir === "." ? "" : dir;
}

export const mediaOperations = {
  frame: readVideoFrame,
  marker: (root: string) => rootMarker(root),
  directory: async (root: string, input: ReadRequest) => {
    await directory(root, input.relative);
    return true;
  },
  entries: (root: string, input: ReadRequest) =>
    listDirectory(root, input.relative),
  summary: async (root: string, input: ReadRequest) => {
    const entries = await listDirectory(root, input.relative);
    const folders = entries.filter((entry) => entry.folder);
    const used = entries.length - folders.length;
    const pending = folders.map((entry) =>
      path.join(input.relative, entry.name),
    );
    let totalVideoCount = used;
    while (pending.length) {
      const folder = pending.pop()!;
      for (const entry of await listDirectory(root, folder)) {
        if (entry.folder) pending.push(path.join(folder, entry.name));
        else totalVideoCount++;
      }
    }
    return { used, totalVideoCount };
  },
  space: async (root: string, input: ReadRequest) => {
    const fs = await statfs(await directory(root, input.relative), {
      bigint: true,
    });
    return {
      total: String(fs.blocks * fs.bsize),
      used: String((fs.blocks - fs.bfree) * fs.bsize),
      available: String(fs.bavail * fs.bsize),
    };
  },
  exists: async (root: string, input: ReadRequest) => {
    const dir = await directory(root, parent(input.relative)).catch((error) => {
      if (missing(error)) return null;
      throw error;
    });
    return (
      !!dir &&
      !!(await maybeStat(path.join(dir, path.basename(input.relative))))
    );
  },
  nameExists: async (root: string, input: ReadRequest) => {
    const key = (name: string) => name.normalize("NFC").toLowerCase();
    const name = key(path.basename(input.relative));
    const entries = await readdir(
      await directory(root, parent(input.relative)),
    );
    return entries.some((entry) => key(entry) === name);
  },
  file: async (root: string, input: ReadRequest): Promise<FileVersion> => {
    const { size, mtime } = await readFileVersion(root, input, "file");
    return { size, mtime };
  },
  addedAt: async (root: string, input: ReadRequest) =>
    (await readFileVersion(root, input, "addedAt")).addedAt,
  probe: async (root: string, input: ReadRequest, ffprobe?: string) => {
    const { size, mtime, facts } = await readFileVersion(
      root,
      input,
      "probe",
      ffprobe,
    );
    return { size, mtime, facts };
  },
};

export type ReadOperation = keyof typeof mediaOperations;
export type ReadResult<K extends ReadOperation> = Awaited<
  ReturnType<(typeof mediaOperations)[K]>
>;

export async function runMediaOperation<K extends ReadOperation>(
  operation: K,
  root: string,
  input: ReadRequest,
  ffprobe?: string,
  host = false,
): Promise<ReadResult<K>> {
  if (host && !(await lstat(root).catch(() => null))?.isDirectory())
    throw new AppError(409, "ROOT_OFFLINE", "媒体目录未挂载。");
  if ((host && operation !== "marker") || input.marker) {
    const marker = await rootMarker(root);
    if (input.marker && marker !== input.marker)
      throw problem("已挂载磁盘与登记卷标识不符。");
  }
  return (await mediaOperations[operation](
    root,
    input,
    ffprobe,
  )) as ReadResult<K>;
}
