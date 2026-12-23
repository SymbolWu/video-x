import Fastify from "fastify";
import {
  createChildDirectory,
  type DirectoryWrite,
} from "../imports/create-directory.js";
import type { configureHostMediaJobs } from "../imports/host-media-jobs.js";
import { timingSafeEqual } from "node:crypto";
import { isAbsolute, normalize } from "node:path";
import { AppError } from "../../platform/db.js";
import {
  mediaOperations,
  runMediaOperation,
  type ReadOperation,
  type ReadRequest,
} from "../imports/media-operations.js";
import {
  openCheckedMedia,
  playbackErrorHeader,
  playbackMediaHeader,
  videoMime,
  type MediaSource,
} from "./media-source.js";
import { sendVideo } from "./video-response.js";

export function createHostPlaybackReader(
  roots: Record<string, string>,
  token: string,
  ffprobe?: string,
  jobs?: Pick<
    ReturnType<typeof configureHostMediaJobs>,
    "targets" | "filesystem" | "primaryRoot"
  >,
) {
  const allowed = new Map(Object.entries(roots));
  const authorization = Buffer.from(`Bearer ${token}`);
  if (
    token.length < 32 ||
    !allowed.size ||
    [...allowed].some(
      ([id, path]) =>
        !isAbsolute(id) || !isAbsolute(path) || normalize(path) !== path,
    )
  )
    throw Error("Invalid host playback reader configuration");
  const app = Fastify({ exposeHeadRoutes: false });
  function authorized(header?: string) {
    const supplied = Buffer.from(header ?? "");
    return (
      supplied.length === authorization.length &&
      timingSafeEqual(supplied, authorization)
    );
  }
  // Playback-only installations never register a write endpoint.
  if (jobs)
    app.post<{ Body: DirectoryWrite }>(
      "/storage/target-directories",
      {
        bodyLimit: 16384,
        onRequest: async (req, reply) => {
          if (!authorized(req.headers.authorization))
            return reply.code(401).send();
        },
      },
      async (req, reply) => {
        const input = req.body;
        const t = jobs.targets.find((t) => t.key === input?.target);
        if (
          !t ||
          t.root !== input.root ||
          (input.root !== jobs.primaryRoot && !allowed.has(input.root)) ||
          typeof input.parent !== "string" ||
          typeof input.name !== "string" ||
          typeof input.marker !== "string" ||
          (t.dir &&
            input.parent !== t.dir &&
            !input.parent.startsWith(t.dir + "/"))
        )
          return reply.code(403).send();
        try {
          return { result: await createChildDirectory(jobs.filesystem, input) };
        } catch (error) {
          if (error instanceof AppError)
            return reply
              .code(error.statusCode)
              .send({ code: error.code, message: error.message });
          throw error;
        }
      },
    );
  app.post<{ Body: ReadRequest & { operation: ReadOperation } }>(
    "/storage/read",
    {
      bodyLimit: 16384,
      onRequest: async (req, reply) => {
        if (!authorized(req.headers.authorization))
          return reply.code(401).send();
      },
    },
    async (req, reply) => {
      const input = req.body;
      if (
        typeof input?.operation !== "string" ||
        !Object.hasOwn(mediaOperations, input.operation) ||
        typeof input.root !== "string" ||
        typeof input.relative !== "string" ||
        Buffer.byteLength(input.relative) > 2048 ||
        // oxlint-disable-next-line no-control-regex -- 读取请求的路径禁止包含控制字符。
        /[\\\u0000-\u001f]/.test(input.relative) ||
        (input.relative &&
          input.relative
            .split("/")
            .some((part) => !part || part === "." || part === "..")) ||
        (["file", "addedAt", "probe", "frame", "exists", "nameExists"].includes(
          input.operation,
        ) &&
          !input.relative) ||
        (input.marker !== undefined &&
          (typeof input.marker !== "string" ||
            !/^[0-9a-f-]{36}$/.test(input.marker))) ||
        (input.version !== undefined &&
          (typeof input.version?.size !== "string" ||
            !/^\d{1,20}$/.test(input.version.size) ||
            typeof input.version.mtime !== "string" ||
            !/^-?\d{1,20}$/.test(input.version.mtime)))
      )
        return reply.code(400).send();
      const root = allowed.get(input.root);
      if (!root) return reply.code(403).send();
      reply.header("Cache-Control", "no-store");
      try {
        const result = await runMediaOperation(
          input.operation,
          root,
          input,
          ffprobe,
          true,
        );
        return { result };
      } catch (error) {
        if (error instanceof AppError)
          return reply
            .code(error.statusCode)
            .send({ code: error.code, message: error.message });
        return reply.code(409).send({
          code: "MEDIA_DIRECTORY_UNAVAILABLE",
          message: "媒体目录无法读取。",
        });
      }
    },
  );
  app.route({
    method: ["GET", "HEAD"],
    url: "/media",
    async handler(req, reply) {
      if (!authorized(req.headers.authorization)) return reply.code(401).send();
      const encoded = req.headers[playbackMediaHeader];
      if (typeof encoded !== "string" || encoded.length > 4800)
        return reply.code(400).send();
      let file: MediaSource;
      try {
        file = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
        if (
          typeof file?.mount_path !== "string" ||
          typeof file.relative_path !== "string" ||
          isAbsolute(file.relative_path) ||
          file.relative_path
            .split("/")
            .some((part) => !part || part === "." || part === "..") ||
          file.relative_path.includes("\\") ||
          Buffer.byteLength(file.relative_path) > 2048 ||
          typeof file.expected_marker !== "string" ||
          !/^[0-9a-f-]{36}$/.test(file.expected_marker) ||
          typeof file.size_bytes !== "string" ||
          !/^\d+$/.test(file.size_bytes) ||
          !Number.isSafeInteger(Number(file.size_bytes)) ||
          typeof file.mtime_ns !== "string" ||
          !/^-?\d+$/.test(file.mtime_ns) ||
          !["mp4", "matroska"].includes(file.container_format)
        )
          return reply.code(400).send();
      } catch {
        return reply.code(400).send();
      }
      const root = allowed.get(file.mount_path);
      if (!root) return reply.code(403).send();
      reply.header("Cache-Control", "no-store");
      try {
        const opened = await openCheckedMedia(file, root);
        return sendVideo(req, reply, {
          file: opened,
          size: Number(file.size_bytes),
          mime: videoMime(file),
        });
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        return reply
          .code(error.statusCode)
          .header(playbackErrorHeader, error.code)
          .send();
      }
    },
  });
  return app;
}
