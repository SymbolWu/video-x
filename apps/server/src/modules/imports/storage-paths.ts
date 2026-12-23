import path from "node:path";
import { lstat, realpath, readdir } from "node:fs/promises";
import { AppError } from "../../platform/db.js";
import { mediaExtension, sameFilePath } from "./files.js";

export const problem = (s: string) => new AppError(409, "STORAGE_CONFLICT", s);
export function relative(value: string, allowEmpty = false) {
  if (value === "" && allowEmpty) return value;
  if (
    !value ||
    Buffer.byteLength(value) > 2048 ||
    value.includes("\\") ||
    // oxlint-disable-next-line no-control-regex -- 存储路径禁止包含控制字符。
    /[\u0000-\u001f]/.test(value) ||
    value.split("/").some((s) => !s || s.startsWith("."))
  )
    throw problem("目录或文件路径无效。");
  return value;
}
export async function directory(root: string, sub: string) {
  relative(sub, true);
  const base = await realpath(root),
    abs = path.join(base, sub);
  if (!(await sameFilePath(base, abs)) || !(await lstat(abs)).isDirectory())
    throw problem("目录不可用或为符号链接。");
  return abs;
}
export async function listDirectory(root: string, sub: string) {
  const dir = await directory(root, sub);
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter(
      (e) =>
        !e.name.startsWith(".") &&
        !e.name.includes("\\") &&
        (e.isDirectory() || (e.isFile() && mediaExtension.test(e.name))),
    )
    .map((e) => ({ name: e.name, folder: e.isDirectory() }))
    .sort(
      (a, b) =>
        Number(b.folder) - Number(a.folder) ||
        a.name.localeCompare(b.name, "zh", { numeric: true }),
    );
}
export async function maybeStat(file: string) {
  try {
    return await lstat(file, { bigint: true });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}
