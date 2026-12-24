import type {
  DirectoryWrite,
  DirectoryResult,
} from "../imports/create-directory.js";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../../platform/db.js";
import { openVideo, rootMarker } from "../imports/files.js";
import type {
  ReadOperation,
  ReadRequest,
  ReadResult,
} from "../imports/media-operations.js";
import { sendVideo } from "./video-response.js";

export const playbackMediaHeader = "x-video-x-playback-media";
export const playbackErrorHeader = "x-video-x-playback-error";

export type MediaSource = {
  mount_path: string;
  expected_marker: string;
  relative_path: string;
  size_bytes: string;
  mtime_ns: string;
  container_format: string;
};

export const fileUnavailable = () =>
  new AppError(
    409,
    "FILE_UNAVAILABLE",
    "视频离线或文件已变更，请在录入工作台核对。",
  );
export const mediaOffline = () =>
  new AppError(409, "MEDIA_ROOT_OFFLINE", "媒体盘离线，重新挂载后可继续播放。");
const readerUnavailable = () =>
  new AppError(
    409,
    "PLAYBACK_READER_UNAVAILABLE",
    "媒体读取服务暂不可用，请重试。",
  );
export const videoMime = (file: MediaSource) =>
  file.container_format === "mp4" ? "video/mp4" : "video/x-matroska";

export async function openCheckedMedia(file: MediaSource, root?: string) {
  const mount = root ?? file.mount_path;
  const marker = await rootMarker(mount).catch(() => null);
  if (root && !marker) throw mediaOffline();
  if (marker !== file.expected_marker) throw fileUnavailable();
  const opened = await openVideo(mount, file.relative_path).catch(() => {
    throw fileUnavailable();
  });
  if (opened.size !== file.size_bytes || opened.mtime !== file.mtime_ns) {
    await opened.file.close();
    throw fileUnavailable();
  }
  return opened.file;
}

export class PlaybackMedia {
  private endpoint?: URL;
  private token?: string;
  private roots = new Set<string>();

  constructor(env = process.env) {
    const url = env.VIDEO_X_PLAYBACK_READER_URL;
    if (!url) return;
    this.endpoint = new URL("/media", url);
    this.token = env.VIDEO_X_PLAYBACK_READER_TOKEN;
    const roots: unknown = JSON.parse(
      env.VIDEO_X_PLAYBACK_READER_ROOTS ?? "[]",
    );
    if (
      !["http:", "https:"].includes(this.endpoint.protocol) ||
      this.endpoint.username ||
      this.endpoint.password ||
      !this.token ||
      !Array.isArray(roots) ||
      !roots.length ||
      !roots.every((root) => typeof root === "string" && root.startsWith("/"))
    )
      throw Error("Invalid playback reader configuration");
    this.roots = new Set(roots);
  }

  get hasHostReader() {
    return this.endpoint !== undefined;
  }

  usesHostReader(root: string) {
    return this.roots.has(root);
  }

  async readStorage<K extends ReadOperation>(
    operation: K,
    input: ReadRequest,
  ): Promise<ReadResult<K>> {
    return this.storageRequest<ReadResult<K>>(
      "/storage/read",
      { operation, ...input },
      ["probe", "summary", "frame"].includes(operation) ? 35000 : 5000,
    );
  }

  createDirectory(input: DirectoryWrite) {
    return this.storageRequest<DirectoryResult>(
      "/storage/target-directories",
      input,
      15000,
    );
  }

  private async storageRequest<T>(
    route: string,
    body: object,
    timeout: number,
  ): Promise<T> {
    try {
      const response = await fetch(new URL(route, this.endpoint!), {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
        redirect: "error",
      });
      if (response.ok) {
        const { result } = (await response.json()) as { result: T };
        return result;
      }
      if (response.status === 409 || response.status === 503) {
        const { code, message } = await response.json();
        if (typeof code === "string" && typeof message === "string")
          throw new AppError(response.status, code, message);
      }
      await response.body?.cancel().catch(() => {});
      throw readerUnavailable();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw readerUnavailable();
    }
  }

  async check(source: MediaSource) {
    if (this.usesHostReader(source.mount_path)) {
      await this.request(source, "HEAD", undefined, new AbortController());
    } else {
      const file = await openCheckedMedia(source);
      await file.close();
    }
  }

  private async request(
    source: MediaSource,
    method: "HEAD" | "GET",
    range: string | undefined,
    abort: AbortController,
  ) {
    const {
      mount_path,
      expected_marker,
      relative_path,
      size_bytes,
      mtime_ns,
      container_format,
    } = source;
    const headers = {
      authorization: `Bearer ${this.token}`,
      [playbackMediaHeader]: Buffer.from(
        JSON.stringify({
          mount_path,
          expected_marker,
          relative_path,
          size_bytes,
          mtime_ns,
          container_format,
        }),
      ).toString("base64url"),
      ...(range ? { range } : {}),
    };
    const timeout = setTimeout(() => abort.abort(), 5000);
    try {
      const response = await fetch(this.endpoint!, {
        method,
        headers,
        signal: abort.signal,
        redirect: "error",
      });
      if ([200, 206, 416].includes(response.status)) return response;
      await response.body?.cancel();
      const code = response.headers.get(playbackErrorHeader);
      if (code === "MEDIA_ROOT_OFFLINE") throw mediaOffline();
      if (code === "FILE_UNAVAILABLE") throw fileUnavailable();
      throw readerUnavailable();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw readerUnavailable();
    } finally {
      clearTimeout(timeout);
    }
  }

  async send(req: FastifyRequest, reply: FastifyReply, source: MediaSource) {
    const mime = videoMime(source);
    if (!this.usesHostReader(source.mount_path)) {
      const file = await openCheckedMedia(source);
      return sendVideo(req, reply, {
        file,
        size: Number(source.size_bytes),
        mime,
      });
    }
    const abort = new AbortController();
    reply.raw.once("close", () => abort.abort());
    const response = await this.request(
      source,
      req.method === "HEAD" ? "HEAD" : "GET",
      req.headers.range,
      abort,
    );
    reply
      .code(response.status)
      .type(mime)
      .header("X-Content-Type-Options", "nosniff");
    for (const header of ["accept-ranges", "content-length", "content-range"]) {
      const value = response.headers.get(header);
      if (value !== null) reply.header(header, value);
    }
    if (req.method === "HEAD" || response.status === 416) {
      await response.body?.cancel();
      return reply.send();
    }
    return reply.send(response.body);
  }
}
