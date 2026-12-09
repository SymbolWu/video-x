import path from "node:path";
import { layout } from "./layout.js";
import type { MediaFilesystem } from "./media-reader.js";
import { problem } from "./storage-paths.js";

function absolutePath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    path.isAbsolute(value) &&
    path.normalize(value) === value
  );
}

function contains(parent: string, child: string) {
  const relative = path.relative(parent, child);
  return (
    !path.isAbsolute(relative) &&
    relative !== ".." &&
    !relative.startsWith("../")
  );
}

function loopbackDatabase(connection: string) {
  try {
    const url = new URL(connection);
    return (
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      url.searchParams.getAll("host").every(absolutePath)
    );
  } catch {
    return false;
  }
}

export function configureHostMediaJobs(
  input: unknown,
  readerRoots: Record<string, string>,
  ffprobe?: string,
) {
  if (typeof input !== "object" || input === null)
    throw Error("Invalid host media job configuration");
  const {
    environment,
    databaseUrl,
    primaryRoot,
    workspace,
    writableRoots,
    storageLayout,
  } = input as Record<string, unknown>;
  if (
    (environment !== "test" && environment !== "production") ||
    typeof databaseUrl !== "string" ||
    !loopbackDatabase(databaseUrl) ||
    !absolutePath(primaryRoot) ||
    !absolutePath(workspace) ||
    workspace === "/" ||
    contains("/Volumes", workspace) ||
    Object.hasOwn(readerRoots, primaryRoot) ||
    Object.values(readerRoots).some(
      (root) => contains(root, workspace) || contains(workspace, root),
    ) ||
    !Array.isArray(writableRoots) ||
    !writableRoots.length ||
    writableRoots.some(
      (alias) =>
        typeof alias !== "string" ||
        (alias !== primaryRoot &&
          (environment === "test" || !Object.hasOwn(readerRoots, alias))),
    ) ||
    typeof storageLayout !== "object" ||
    storageLayout === null
  )
    throw Error("Invalid host media job configuration");

  const roots = new Map(Object.entries(readerRoots));
  roots.set(primaryRoot, workspace);
  const writable = new Set<string>(writableRoots);
  const filesystem: MediaFilesystem = {
    ffprobe,
    root(alias, mode) {
      const mount = roots.get(alias);
      if (!mount || (mode === "write" && !writable.has(alias)))
        throw problem("此环境未登记该媒体盘，或没有对应的写入权限。");
      return mount;
    },
  };

  const layoutJson = JSON.stringify(storageLayout);
  const config = layout(primaryRoot, layoutJson);
  if (
    !config ||
    config.readRoots.some((root) => !roots.has(root)) ||
    config.targets.some((target) => !writable.has(target.root))
  )
    throw Error(
      "Host media jobs require all configured roots and writable targets",
    );
  return { databaseUrl, primaryRoot, filesystem, layoutJson };
}
