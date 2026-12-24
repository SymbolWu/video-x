import { lstat, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { AppError } from "../../platform/db.js";
import { rootMarker } from "./files.js";
import type { MediaFilesystem } from "./media-reader.js";
import { directory, problem, relative } from "./storage-paths.js";

export type DirectoryWrite = {
  target: string;
  root: string;
  parent: string;
  name: string;
  marker: string;
};
export type DirectoryResult = { name: string; created: boolean };

export function childName(name: string) {
  if (
    !name ||
    name.trim() !== name ||
    /[/:]/.test(name) ||
    Buffer.byteLength(name) > 255
  )
    throw problem("请输入有效的单层子目录名称。");
  return relative(name);
}

export async function createChildDirectory(
  fs: MediaFilesystem,
  { root, parent, name, marker }: DirectoryWrite,
): Promise<DirectoryResult> {
  const child = relative(path.join(relative(parent, true), childName(name)));
  const mount = fs.root(root, "write", child);
  try {
    if (
      !(await lstat(mount)).isDirectory() ||
      (await rootMarker(mount)) !== marker
    )
      throw problem("已挂载磁盘与登记卷标识不符。");
    const base = await directory(mount, parent);
    const dest = path.join(base, name);
    let created = true;
    try {
      await mkdir(dest);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      created = false;
    }
    const stat = await lstat(dest, { bigint: true });
    if (!stat.isDirectory())
      throw problem("已有同名文件或符号链接，请换个名称。");
    // Use the spelling returned by the volume, including on case-insensitive macOS disks.
    const names = await readdir(base);
    let actual = names.includes(name) ? name : undefined;
    if (!actual) {
      const key = name.normalize("NFC").toLowerCase();
      for (const entry of names) {
        if (entry.normalize("NFC").toLowerCase() !== key) continue;
        const item = await lstat(path.join(base, entry), { bigint: true });
        if (item.dev === stat.dev && item.ino === stat.ino) {
          actual = entry;
          break;
        }
      }
    }
    if (!actual) throw problem("目录已变化，请重新读取父目录。");
    await directory(mount, path.join(parent, actual));
    return { name: actual, created };
  } catch (err) {
    if (err instanceof AppError) throw err;
    switch ((err as NodeJS.ErrnoException).code) {
      case "ENOENT":
      case "ENOTDIR":
        throw problem("父目录不存在或已移动，请重新选择。");
      case "EPERM":
      case "EACCES":
      case "EROFS":
        throw problem("没有写入权限或磁盘为只读，请更换目录。");
      case "ENOSPC":
      case "EDQUOT":
        throw problem("磁盘可用空间不足。");
      case "ENAMETOOLONG":
        throw problem("目录名称或路径过长。");
      default:
        throw problem("无法创建或读取目录，请检查磁盘后重试。");
    }
  }
}
