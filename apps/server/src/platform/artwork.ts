import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import {
  access,
  mkdir,
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

export function artworkDirectory(path: string) {
  function file(key: string) {
    if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid artwork key");
    return join(path, key);
  }
  return {
    path,
    read: (key: string) => readFile(file(key)),
    async write(key: string, bytes: Buffer) {
      const target = file(key);
      await mkdir(path, { recursive: true });
      const tmp = join(path, randomUUID() + ".tmp");
      try {
        await writeFile(tmp, bytes, { flag: "wx", mode: 0o600 });
        await rename(tmp, target);
      } finally {
        await unlink(tmp).catch(() => {});
      }
    },
    async state() {
      const exists = await stat(path).then(
        (s) => s.isDirectory(),
        () => false,
      );
      if (!exists) return "unavailable";
      return access(path, constants.W_OK).then(
        () => "writable",
        () => "readonly",
      );
    },
  };
}
