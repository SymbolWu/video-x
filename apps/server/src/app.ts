import { Specials } from "./modules/catalog/specials.js";
import Fastify from "fastify";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import type { Static } from "@sinclair/typebox";
import * as C from "@video-x/contracts";
import { Database, AppError, sql } from "./platform/db.js";
import { config } from "./platform/config.js";
import {
  login,
  authenticate,
  getViewerPreferences,
  patchViewerPreferences,
} from "./modules/identity/service.js";
import { Dictionary } from "./modules/catalog/dictionary.js";
import { EditionFiles } from "./modules/catalog/edition-files.js";
import { PlaybackMedia } from "./modules/playback/media-source.js";
import { MediaReader } from "./modules/imports/media-reader.js";
import { Discovery } from "./modules/catalog/discovery.js";
import { Catalog } from "./modules/catalog/service.js";
import { Replacements } from "./modules/imports/replacements.js";
import { importSummary, listImportBatches } from "./modules/imports/batches.js";
import { deleteDrafts } from "./modules/imports/draft-selection.js";
import { Imports } from "./modules/imports/service.js";
import { providers } from "./modules/sources/providers.js";
import { JavdbSession } from "./modules/sources/javdb-session.js";
import { acceptLookup, enqueueLookup } from "./modules/sources/service.js";
import { startScan, manualFile } from "./modules/imports/scan.js";
import {
  selectInbox,
  browse,
  createTargetDirectory,
  setTargets,
} from "./modules/imports/layout.js";
import { readStatus } from "./modules/operations/status.js";
import { frameSource, extractArtworkFrame } from "./modules/catalog/frames.js";
import { registerArt } from "./modules/catalog/art.js";
import { registerPlayback } from "./modules/playback/routes.js";
import { Personal } from "./modules/personal/service.js";
declare module "fastify" {
  interface FastifyRequest {
    viewer: C.ProfileDto & { sessionId: string; deviceId: string };
  }
}
export async function createApp(
  db: Database,
  logger = false,
  mediaRoot = config.mediaRoot,
) {
  const playback = new PlaybackMedia();
  const reader = new MediaReader(playback);
  const app = Fastify({
    logger: logger
      ? {
          redact: [
            "req.headers.authorization",
            "req.headers.cookie",
            "req.body.cookie",
            'res.headers["set-cookie"]',
            "password",
            "token",
          ],
        }
      : false,
    bodyLimit: 128 * 1024,
    ajv: { customOptions: { removeAdditional: false } },
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false });
  await app.register(swagger, {
    refResolver: { buildLocalReference: (json) => String(json.$id) },
    openapi: {
      info: { title: "video-x API", version: "0.1.0" },
      servers: [{ url: "http://127.0.0.1:5120" }],
      components: {
        securitySchemes: {
          sessionCookie: { type: "apiKey", in: "cookie", name: "vx_session" },
          bearerAuth: { type: "http", scheme: "bearer" },
        },
      },
    },
  });
  C.schemas.forEach((s) => app.addSchema(s));
  const bodyValidator = new Ajv({
    coerceTypes: false,
    useDefaults: true,
    allErrors: false,
  });
  addFormats(bodyValidator);
  C.schemas.forEach((s) => bodyValidator.addSchema(s));
  const queryValidator = new Ajv({
    coerceTypes: true,
    useDefaults: true,
    allErrors: false,
  });
  addFormats(queryValidator);
  C.schemas.forEach((s) => queryValidator.addSchema(s));
  app.setValidatorCompiler(({ schema, httpPart }) =>
    (httpPart === "body" ? bodyValidator : queryValidator).compile(
      schema as object,
    ),
  );
  const errors = {
    400: C.T.Ref(C.ErrorResponse),
    401: C.T.Ref(C.ErrorResponse),
    403: C.T.Ref(C.ErrorResponse),
    404: C.T.Ref(C.ErrorResponse),
    409: C.T.Ref(C.ErrorResponse),
    413: C.T.Ref(C.ErrorResponse),
    415: C.T.Ref(C.ErrorResponse),
    429: C.T.Ref(C.ErrorResponse),
    500: C.T.Ref(C.ErrorResponse),
  };
  const response = (s: Parameters<typeof C.T.Ref>[0]) => ({
    200: C.T.Ref(s),
    ...errors,
  });
  const catalog = new Catalog(db),
    specials = new Specials(db),
    personal = new Personal(db);
  app.decorateRequest("viewer");
  app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "no-store");
    if (
      request.url.startsWith("/api/health/") ||
      request.url.split("?")[0] === "/api/auth/login"
    )
      return;
    const bearer = request.headers.authorization?.match(/^Bearer (\S+)$/)?.[1];
    const token = bearer ?? request.cookies.vx_session;
    if (!token) throw new AppError(401, "UNAUTHENTICATED", "请先登录");
    const viewer = await authenticate(db, token);
    if (!viewer)
      throw new AppError(401, "UNAUTHENTICATED", "登录已失效，请重新登录");
    request.viewer = viewer;
    if (
      !bearer &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
      !config.allowedOrigins.has(request.headers.origin ?? "")
    )
      throw new AppError(403, "INVALID_ORIGIN", "请求来源不被允许");
  });
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError)
      return reply
        .code(error.statusCode)
        .send({ code: error.code, message: error.message });
    const err = error as {
      code?: string;
      cause?: { code?: string };
      validation?: unknown;
      statusCode?: number;
    };
    const code = err.code ?? err.cause?.code;
    if (code === "VX409")
      return reply.code(409).send({
        code: "MOVE_BUSY",
        message: "草稿已提交移动发布，请等待或重试任务。",
      });
    if (err.validation)
      return reply
        .code(400)
        .send({ code: "INVALID_INPUT", message: "输入参数不符合接口要求" });
    if (["23505", "23503", "23514", "22001"].includes(code ?? ""))
      return reply.code(code === "23505" ? 409 : 400).send({
        code: "DATA_CONSTRAINT",
        message:
          code === "23505"
            ? "资料已存在或操作重复"
            : "资料不符合约束，请检查关联和字段",
      });
    if (err.statusCode === 429)
      return reply
        .code(429)
        .send({ code: "RATE_LIMITED", message: "请求过于频繁，请稍后再试" });
    // Parser failures are client errors, not server crashes. Keep details private.
    if (
      code?.startsWith("FST_ERR_CTP_") &&
      err.statusCode &&
      err.statusCode >= 400 &&
      err.statusCode < 500
    )
      return reply.code(err.statusCode).send({
        code: "INVALID_REQUEST_BODY",
        message: "请求内容格式或大小不符合接口要求",
      });
    request.log.error({ err: error }, "request failed");
    return reply
      .code(500)
      .send({ code: "INTERNAL_ERROR", message: "服务暂时无法完成请求" });
  });
  app.get(
    "/api/health/live",
    {
      schema: {
        operationId: "healthLive",
        tags: ["Health"],
        response: response(C.Health),
      },
    },
    async () => ({ status: "ok" }),
  );
  app.get(
    "/api/health/ready",
    {
      schema: {
        operationId: "healthReady",
        tags: ["Health"],
        response: { ...response(C.Health), 503: C.T.Ref(C.Health) },
      },
    },
    async (_req, reply) => {
      try {
        await db.query(sql`SELECT id FROM video_x.media_items LIMIT 1`);
        await db.query(sql`SELECT version FROM pgboss.version LIMIT 1`);
        return { status: "ok" };
      } catch {
        return reply.code(503).send({ status: "unavailable" });
      }
    },
  );
  app.post<{ Body: Static<typeof C.Login> }>(
    "/api/auth/login",
    {
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
      schema: {
        operationId: "login",
        tags: ["Identity"],
        body: C.T.Ref(C.Login),
        response: response(C.LoginResult),
      },
    },
    async (req, reply) => {
      if (req.headers.origin && !config.allowedOrigins.has(req.headers.origin))
        throw new AppError(403, "INVALID_ORIGIN", "请求来源不被允许");
      const result = await login(db, req.body);
      if (req.body.clientKind === "web")
        reply.setCookie("vx_session", result.token, {
          httpOnly: true,
          sameSite: "strict",
          secure: config.secureCookie,
          path: "/api",
          maxAge: 7 * 86400,
        });
      return {
        ...result,
        token: req.body.clientKind === "android" ? result.token : null,
      };
    },
  );
  const authSchema: { security: Record<string, string[]>[] } = {
    security: [{ sessionCookie: [] }, { bearerAuth: [] }],
  };
  app.get(
    "/api/auth/me",
    {
      schema: {
        ...authSchema,
        operationId: "getProfile",
        tags: ["Identity"],
        response: response(C.Profile),
      },
    },
    async (req) => ({
      id: req.viewer.id,
      username: req.viewer.username,
      displayName: req.viewer.displayName,
      viewerPreferences: await getViewerPreferences(db, req.viewer.id),
    }),
  );
  app.patch<{ Body: Static<typeof C.ViewerPreferences> }>(
    "/api/auth/me/viewer-preferences",
    {
      schema: {
        ...authSchema,
        operationId: "patchViewerPreferences",
        summary: "更新当前用户的 Web 观看偏好",
        description: "只写入提交的设置，保留其余偏好并返回合并后的结果。",
        tags: ["Identity"],
        body: C.T.Ref(C.ViewerPreferences),
        response: response(C.ViewerPreferences),
      },
    },
    async (req) => patchViewerPreferences(db, req.viewer.id, req.body),
  );
  app.post(
    "/api/auth/logout",
    {
      schema: {
        ...authSchema,
        operationId: "logout",
        tags: ["Identity"],
        response: response(C.Health),
      },
    },
    async (req, reply) => {
      await db.query(
        sql`UPDATE video_x.auth_sessions SET revoked_at=now() WHERE id=${req.viewer.sessionId}`,
      );
      reply.clearCookie("vx_session", { path: "/api" });
      return { status: "ok" };
    },
  );
  app.get(
    "/api/categories",
    {
      schema: {
        ...authSchema,
        operationId: "listCategories",
        tags: ["Catalog"],
        response: { 200: C.T.Array(C.T.Ref(C.Category)), ...errors },
      },
    },
    () => catalog.categories(),
  );
  app.patch<{
    Params: { id: string };
    Body: Static<typeof C.CategoryPatch>;
  }>(
    "/api/categories/:id",
    {
      schema: {
        ...authSchema,
        operationId: "renameCategory",
        summary: "编辑分类名称",
        description: "按版本更新分类名称，保留显示状态、层级和已有的资料关联。",
        tags: ["Catalog"],
        params: C.T.Object(
          { id: C.T.String({ format: "uuid", description: "分类 ID" }) },
          { additionalProperties: false },
        ),
        body: C.T.Ref(C.CategoryPatch),
        response: response(C.Category),
      },
    },
    (req) =>
      catalog.renameCategory(
        req.params.id,
        req.body.expectedRevision,
        req.body.name,
      ),
  );
  app.patch<{
    Params: { id: string };
    Body: Static<typeof C.CategoryVisibility>;
  }>(
    "/api/categories/:id/visibility",
    {
      schema: {
        ...authSchema,
        operationId: "setCategoryVisibility",
        tags: ["Catalog"],
        params: C.IdParams,
        body: C.T.Ref(C.CategoryVisibility),
        response: response(C.Category),
      },
    },
    (req) =>
      catalog.categoryVisibility(
        req.params.id,
        req.body.expectedRevision,
        req.body.isVisible,
      ),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.CollectionPatch> }>(
    "/api/collections/:id",
    {
      schema: {
        ...authSchema,
        operationId: "editCollection",
        tags: ["Personal"],
        params: C.IdParams,
        body: C.T.Ref(C.CollectionPatch),
        response: response(C.Collection),
      },
    },
    async (req) => {
      await personal.renameCollection(req.viewer.id, req.params.id, req.body);
      return (await personal.collections(req.viewer.id, req.params.id))[0]!;
    },
  );
  app.post<{ Body: Static<typeof C.ManualFile> }>(
    "/api/imports/manual",
    {
      schema: {
        ...authSchema,
        operationId: "manualFile",
        tags: ["Imports"],
        body: C.T.Ref(C.ManualFile),
        response: response(C.SelectedImport),
      },
    },
    (req) =>
      manualFile(
        db,
        mediaRoot,
        req.viewer.id,
        req.body.relativePath,
        undefined,
        req.body.expectedInbox,
        req.body.inboxVolumeId,
        reader,
        req.body.batchId,
      ),
  );
  app.post<{ Body: Static<typeof C.CategoryCreate> }>(
    "/api/categories",
    {
      schema: {
        ...authSchema,
        operationId: "createCategory",
        tags: ["Catalog"],
        body: C.T.Ref(C.CategoryCreate),
        response: response(C.Category),
      },
    },
    (req) => catalog.createCategory(req.body.name),
  );
  for (const manage of [false, true]) {
    app.get<{ Querystring: Static<typeof C.SpecialListQuery> }>(
      manage ? "/api/manage/specials" : "/api/specials",
      {
        schema: {
          ...authSchema,
          operationId: manage ? "listManagementSpecials" : "listSpecials",
          summary: manage ? "录入可选特辑" : "观看端特辑列表",
          description: manage
            ? "包含尚无已发布短片的特辑，供录入时追加成员。"
            : "按分类和关键词分页，仅显示已有公开成员的特辑。",
          tags: ["Catalog"],
          querystring: C.SpecialListQuery,
          response: response(C.SpecialPage),
        },
      },
      (req) => specials.list(req.viewer.id, req.query, manage),
    );
  }
  const specialParams = C.T.Object(
    { id: C.T.String({ format: "uuid", description: "特辑 ID" }) },
    { additionalProperties: false },
  );
  app.get<{ Params: { id: string } }>(
    "/api/manage/specials/:id",
    {
      schema: {
        ...authSchema,
        operationId: "manageSpecial",
        summary: "特辑管理详情",
        description:
          "按作品返回已发布内容、待发布草稿和可选封面，分集容器占一个位置。",
        tags: ["Catalog"],
        params: specialParams,
        response: response(C.SpecialManagement),
      },
    },
    (req) => specials.manage(req.viewer.id, req.params.id),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.SpecialEdit> }>(
    "/api/manage/specials/:id",
    {
      schema: {
        ...authSchema,
        operationId: "editSpecial",
        summary: "更新特辑资料与作品顺序",
        description:
          "校验版本后更新特辑本身。封面传空值恢复自动选图。提交排序时须包含全部作品。",
        tags: ["Catalog"],
        params: specialParams,
        body: C.T.Ref(C.SpecialEdit),
        response: response(C.SpecialManagement),
      },
    },
    (req) => specials.edit(req.viewer.id, req.params.id, req.body),
  );
  app.get<{
    Params: { id: string };
    Querystring: Static<typeof C.SpecialViewQuery>;
  }>(
    "/api/specials/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getSpecial",
        summary: "特辑目录",
        description: "按展示顺序返回已发布短片、人物、观看状态和首选播放项。",
        tags: ["Catalog"],
        params: C.T.Object(
          { id: C.T.String({ format: "uuid", description: "特辑 ID" }) },
          { additionalProperties: false },
        ),
        querystring: C.SpecialViewQuery,
        response: response(C.SpecialDetail),
      },
    },
    (req) => specials.detail(req.viewer.id, req.params.id, req.query.grouped),
  );
  app.get<{ Querystring: C.Query }>(
    "/api/media",
    {
      schema: {
        ...authSchema,
        operationId: "listMedia",
        tags: ["Catalog"],
        querystring: C.MediaListQuery,
        response: response(C.MediaPage),
      },
    },
    (req) => catalog.listMedia(req.viewer.id, req.query),
  );
  app.get<{ Querystring: C.ManagementMediaQuery }>(
    "/api/manage/media",
    {
      schema: {
        ...authSchema,
        operationId: "listManagementMedia",
        tags: ["Catalog"],
        querystring: C.ManagementMediaListQuery,
        response: response(C.ManagementMediaPage),
      },
    },
    (req) => catalog.listManagementMedia(req.viewer.id, req.query),
  );
  app.get<{ Params: { id: string } }>(
    "/api/media/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getMedia",
        tags: ["Catalog"],
        params: C.IdParams,
        response: response(C.MediaDetail),
      },
    },
    (req) => catalog.detail(req.viewer.id, req.params.id),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.MediaPatch> }>(
    "/api/media/:id",
    {
      schema: {
        ...authSchema,
        operationId: "updateMedia",
        tags: ["Catalog"],
        params: C.IdParams,
        body: C.T.Ref(C.MediaPatch),
        response: response(C.MediaDetail),
      },
    },
    (req) => catalog.patchMedia(req.viewer.id, req.params.id, req.body),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.MediaStatePatch> }>(
    "/api/media/:id/state",
    {
      schema: {
        ...authSchema,
        operationId: "updateMediaState",
        tags: ["Personal"],
        params: C.IdParams,
        body: C.T.Ref(C.MediaStatePatch),
        response: response(C.MediaDetail),
      },
    },
    async (req) => {
      await personal.state(req.viewer.id, req.params.id, req.body);
      return catalog.detail(req.viewer.id, req.params.id);
    },
  );
  app.get<{ Querystring: C.PersonQuery }>(
    "/api/people",
    {
      schema: {
        ...authSchema,
        operationId: "listPeople",
        tags: ["Catalog"],
        querystring: C.PersonListQuery,
        response: response(C.PersonPage),
      },
    },
    (req) => catalog.listPeople(req.viewer.id, req.query),
  );
  app.put<{ Params: { id: string }; Body: Static<typeof C.PersonFavorite> }>(
    "/api/people/:id/favorite",
    {
      schema: {
        ...authSchema,
        operationId: "setPersonFavorite",
        tags: ["Personal"],
        params: C.IdParams,
        body: C.T.Ref(C.PersonFavorite),
        response: response(C.Person),
      },
    },
    async (req) => {
      await personal.favoritePerson(
        req.viewer.id,
        req.params.id,
        req.body.isFavorite,
      );
      return catalog.person(req.viewer.id, req.params.id);
    },
  );
  const discovery = new Discovery(db);
  app.get(
    "/api/discover/daily",
    {
      schema: {
        ...authSchema,
        operationId: "getDailyPicks",
        summary: "每日推荐",
        description: "返回当前用户本期有序片单和下次换期时间。",
        tags: ["Personal"],
        response: response(C.DailyPicks),
      },
    },
    (req) => discovery.daily(req.viewer.id),
  );
  app.get<{ Querystring: Static<typeof C.HistoryQuery> }>(
    "/api/discover/history",
    {
      schema: {
        ...authSchema,
        operationId: "getWatchHistory",
        summary: "最近观看",
        description: "按作品去重，最近播放的作品排在前面。",
        tags: ["Personal"],
        querystring: C.HistoryQuery,
        response: response(C.HistoryPage),
      },
    },
    (req) => discovery.history(req.viewer.id, req.query),
  );
  app.get<{
    Params: { id: string };
    Querystring: Static<typeof C.HistoryQuery>;
  }>(
    "/api/discover/history/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getFilmVisits",
        summary: "单片播放记录",
        description: "按时间倒序分页读取实际起播的版本和位置。",
        tags: ["Personal"],
        params: C.T.Object(
          { id: C.T.String({ format: "uuid", description: "作品 ID" }) },
          { additionalProperties: false },
        ),
        querystring: C.HistoryQuery,
        response: response(C.PlaybackVisitPage),
      },
    },
    (req) => discovery.visits(req.viewer.id, req.params.id, req.query),
  );
  app.post<{ Body: Static<typeof C.DrawInput> }>(
    "/api/discover/draw",
    {
      schema: {
        ...authSchema,
        operationId: "drawFilms",
        summary: "随机选片",
        description: "首次提交数量和筛选条件，换批时同时传入会话和当前批次。",
        tags: ["Personal"],
        body: C.T.Ref(C.DrawInput),
        response: { ...response(C.DrawResult), 410: C.T.Ref(C.ErrorResponse) },
      },
    },
    (req) => discovery.draw(req.viewer.id, req.body),
  );
  app.get<{ Params: { id: string } }>(
    "/api/discover/draw/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getFilmDraw",
        summary: "查看本轮选片",
        description: "返回最近一次选片结果，不推进批次。",
        tags: ["Personal"],
        params: C.T.Object(
          { id: C.T.String({ format: "uuid", description: "选片会话 ID" }) },
          { additionalProperties: false },
        ),
        response: { ...response(C.DrawResult), 410: C.T.Ref(C.ErrorResponse) },
      },
    },
    (req) => discovery.current(req.viewer.id, req.params.id),
  );
  app.get(
    "/api/discover/recent-franchise",
    {
      schema: {
        ...authSchema,
        operationId: "getRecentFranchise",
        tags: ["Personal"],
        response: response(C.RecentFranchise),
      },
    },
    (req) => catalog.recentFranchise(req.viewer.id),
  );
  app.put<{ Body: Static<typeof C.RecentFranchiseInput> }>(
    "/api/discover/recent-franchise",
    {
      schema: {
        ...authSchema,
        operationId: "setRecentFranchise",
        tags: ["Personal"],
        body: C.T.Ref(C.RecentFranchiseInput),
        response: response(C.RecentFranchise),
      },
    },
    async (req) => {
      await personal.rememberFranchise(req.viewer.id, req.body.franchiseId);
      return catalog.recentFranchise(req.viewer.id);
    },
  );
  app.post<{ Body: Static<typeof C.PersonCreate> }>(
    "/api/people",
    {
      schema: {
        ...authSchema,
        operationId: "createPerson",
        tags: ["Catalog"],
        body: C.T.Ref(C.PersonCreate),
        response: response(C.Person),
      },
    },
    (req) => catalog.createPerson(req.viewer.id, req.body),
  );
  app.get<{ Params: { id: string } }>(
    "/api/people/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getPersonProfile",
        tags: ["Catalog"],
        params: C.IdParams,
        response: response(C.PersonProfile),
      },
    },
    async (req) => ({
      record: await catalog.person(req.viewer.id, req.params.id),
      ...(await catalog.filmographyFacts("person", req.params.id)),
    }),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.PersonPatch> }>(
    "/api/people/:id",
    {
      schema: {
        ...authSchema,
        operationId: "updatePerson",
        tags: ["Catalog"],
        params: C.IdParams,
        body: C.T.Ref(C.PersonPatch),
        response: response(C.Person),
      },
    },
    (req) => catalog.patchPerson(req.viewer.id, req.params.id, req.body),
  );
  app.get<{ Querystring: C.Query }>(
    "/api/franchises",
    {
      schema: {
        ...authSchema,
        operationId: "listFranchises",
        tags: ["Catalog"],
        querystring: C.RelatedListQuery,
        response: response(C.FranchisePage),
      },
    },
    (req) => catalog.listFranchises(req.query),
  );
  app.post<{ Body: Static<typeof C.FranchiseCreate> }>(
    "/api/franchises",
    {
      schema: {
        ...authSchema,
        operationId: "createFranchise",
        tags: ["Catalog"],
        body: C.T.Ref(C.FranchiseCreate),
        response: response(C.Franchise),
      },
    },
    (req) => catalog.createFranchise(req.body),
  );
  app.get<{ Params: { id: string } }>(
    "/api/franchises/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getFranchiseProfile",
        tags: ["Catalog"],
        params: C.IdParams,
        response: response(C.FranchiseProfile),
      },
    },
    async (req) => ({
      record: await catalog.franchise(req.params.id),
      ...(await catalog.filmographyFacts("franchise", req.params.id)),
    }),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.FranchisePatch> }>(
    "/api/franchises/:id",
    {
      schema: {
        ...authSchema,
        operationId: "updateFranchise",
        tags: ["Catalog"],
        params: C.IdParams,
        body: C.T.Ref(C.FranchisePatch),
        response: response(C.Franchise),
      },
    },
    (req) => catalog.patchFranchise(req.params.id, req.body),
  );
  const collectionMediaParams = C.T.Object(
    { id: C.T.String({ format: "uuid", description: "当前影片 ID" }) },
    { additionalProperties: false },
  );
  app.get<{ Params: { id: string } }>(
    "/api/media/:id/collections",
    {
      schema: {
        ...authSchema,
        operationId: "listCollectionOptions",
        summary: "读取加入收藏夹选项",
        description:
          "一次返回全部有效收藏夹的摘要和当前影片的选中状态，不包含成员列表。",
        tags: ["Personal"],
        params: collectionMediaParams,
        response: { 200: C.T.Array(C.T.Ref(C.CollectionOption)), ...errors },
      },
    },
    (req) => personal.collectionOptions(req.viewer.id, req.params.id),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.MembershipPatch> }>(
    "/api/media/:id/collections",
    {
      schema: {
        ...authSchema,
        operationId: "updateMediaCollections",
        summary: "修改当前影片所属的收藏夹",
        description:
          "只提交勾选有变化的收藏夹。原子校验版本并更新，返回当前影片所属的收藏夹。",
        tags: ["Personal"],
        params: collectionMediaParams,
        body: C.T.Ref(C.MembershipPatch),
        response: { 200: C.T.Array(C.T.Ref(C.CollectionRef)), ...errors },
      },
    },
    (req) =>
      personal.updateMediaCollections(req.viewer.id, req.params.id, req.body),
  );
  app.get<{ Querystring: C.ManagementCollectionQuery }>(
    "/api/manage/collections",
    {
      schema: {
        ...authSchema,
        operationId: "listManagementCollections",
        summary: "分页查询我的收藏夹",
        description:
          "按名称或说明搜索，支持按创建时间或可见影片数量排序，默认按创建时间降序。",
        tags: ["Personal"],
        querystring: C.ManagementCollectionListQuery,
        response: response(C.ManagementCollectionPage),
      },
    },
    (req) => personal.managementCollections(req.viewer.id, req.query),
  );
  const collectionParams = C.T.Object(
    { id: C.T.String({ format: "uuid", description: "收藏夹 ID" }) },
    { additionalProperties: false },
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.CollectionPatch> }>(
    "/api/manage/collections/:id",
    {
      schema: {
        ...authSchema,
        operationId: "updateManagementCollection",
        summary: "编辑收藏夹资料",
        description: "校验版本后更新名称与说明，返回更新后的收藏夹摘要。",
        tags: ["Personal"],
        params: collectionParams,
        body: C.T.Ref(C.CollectionPatch),
        response: response(C.ManagementCollection),
      },
    },
    async (req) => {
      await personal.renameCollection(req.viewer.id, req.params.id, req.body);
      return personal.managementCollection(req.viewer.id, req.params.id);
    },
  );
  app.get<{ Params: { id: string } }>(
    "/api/manage/collections/:id",
    {
      schema: {
        ...authSchema,
        operationId: "getManagementCollection",
        summary: "读取我的收藏夹资料",
        description:
          "返回收藏夹名称、说明、版本、封面和可见影片数量，影片列表按收藏夹 ID 另行查询。",
        tags: ["Personal"],
        params: collectionParams,
        response: response(C.ManagementCollection),
      },
    },
    (req) => personal.managementCollection(req.viewer.id, req.params.id),
  );
  app.get(
    "/api/collections",
    {
      schema: {
        ...authSchema,
        operationId: "listCollections",
        tags: ["Personal"],
        response: { 200: C.T.Array(C.T.Ref(C.Collection)), ...errors },
      },
    },
    (req) => personal.collections(req.viewer.id),
  );
  app.post<{ Body: Static<typeof C.CollectionCreate> }>(
    "/api/collections",
    {
      schema: {
        ...authSchema,
        operationId: "createCollection",
        tags: ["Personal"],
        body: C.T.Ref(C.CollectionCreate),
        response: response(C.Collection),
      },
    },
    (req) => personal.createCollection(req.viewer.id, req.body),
  );
  app.put<{ Params: { id: string }; Body: Static<typeof C.CollectionItems> }>(
    "/api/collections/:id/items",
    {
      schema: {
        ...authSchema,
        operationId: "setCollectionItems",
        tags: ["Personal"],
        params: C.IdParams,
        body: C.T.Ref(C.CollectionItems),
        response: response(C.Collection),
      },
    },
    (req) =>
      personal.setCollectionItems(req.viewer.id, req.params.id, req.body),
  );
  const status = readStatus(db, mediaRoot, reader);
  app.get(
    "/api/system/status",
    {
      schema: {
        operationId: "readRuntimeStatus",
        tags: ["Operations"],
        response: response(C.RuntimeStatus),
      },
    },
    async () => status(),
  );
  const imports = new Imports(db, mediaRoot, reader);
  const operation = (operationId: string) => ({
    ...authSchema,
    operationId,
    tags: ["Imports"],
  });
  app.get<{ Querystring: Static<typeof C.BrowseDirectory> }>(
    "/api/storage/browse",
    {
      schema: {
        ...operation("browseStorageDirectory"),
        querystring: C.BrowseDirectory,
        response: response(C.DirectoryView),
      },
    },
    (r) => browse(db, mediaRoot, r.query, reader),
  );
  app.put<{ Body: Static<typeof C.DownloadDirectory> }>(
    "/api/storage/inbox",
    {
      schema: {
        ...operation("setDownloadDirectory"),
        body: C.T.Ref(C.DownloadDirectory),
        response: response(C.DirectoryView),
      },
    },
    (r) => selectInbox(db, mediaRoot, r.body, reader),
  );
  app.post<{ Body: Static<typeof C.CreateTargetDirectory> }>(
    "/api/storage/target-directories",
    {
      schema: {
        ...operation("createTargetDirectory"),
        summary: "在已登记的整理位置立即创建或选用一个子目录",
        description:
          "只创建一层目录。已存在时返回实际名称，不修改草稿或移动文件。",
        body: C.T.Ref(C.CreateTargetDirectory),
        response: response(C.TargetDirectoryResult),
      },
    },
    (r) => createTargetDirectory(db, mediaRoot, r.body, reader),
  );
  app.post<{ Body: Static<typeof C.TargetPlan> }>(
    "/api/imports/targets",
    {
      schema: {
        ...operation("planStorageTargets"),
        body: C.T.Ref(C.TargetPlan),
        response: response(C.PlanCount),
      },
    },
    (r) => setTargets(db, mediaRoot, r.body, reader),
  );
  app.get(
    "/api/sources",
    {
      schema: {
        ...operation("listSourceProviders"),
        response: { 200: C.T.Array(C.T.Ref(C.SourceProvider)), ...errors },
      },
    },
    async () =>
      [...providers.values()].map(({ code, name }) => ({ code, name })),
  );
  const javdbSession = new JavdbSession(db);
  app.get(
    "/api/sources/javdb/session",
    {
      schema: {
        ...operation("readJavdbSession"),
        summary: "读取 JavDB 登录状态",
        description: "返回当前环境已有的状态与凭据来源，不返回 Cookie。",
        response: response(C.JavdbSessionStatus),
      },
    },
    () => javdbSession.status(),
  );
  const javdbProbeLimit = { rateLimit: { max: 10, timeWindow: "1 minute" } };
  app.post(
    "/api/sources/javdb/session/check",
    {
      config: javdbProbeLimit,
      schema: {
        ...operation("checkJavdbSession"),
        summary: "检测 JavDB 登录",
        description: "从服务端验证当前 Cookie 并返回新的登录状态。",
        response: response(C.JavdbSessionStatus),
      },
    },
    () => javdbSession.check(),
  );
  app.put<{ Body: Static<typeof C.JavdbCookie> }>(
    "/api/sources/javdb/session",
    {
      config: javdbProbeLimit,
      schema: {
        ...operation("saveJavdbSession"),
        summary: "验证并保存 JavDB Cookie",
        description: "只有确认登录后才替换当前环境的已保存凭据。",
        body: C.T.Ref(C.JavdbCookie),
        response: response(C.JavdbSessionStatus),
      },
    },
    (request) => javdbSession.save(request.body?.cookie ?? ""),
  );
  app.post<{ Body: Static<typeof C.NewDraft> }>(
    "/api/imports/drafts",
    {
      schema: {
        ...operation("createFilelessDraft"),
        body: C.T.Ref(C.NewDraft),
        response: response(C.ImportRow),
      },
    },
    (r) => imports.createDraft(r.viewer.id, r.body),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.BindFile> }>(
    "/api/imports/:id/file",
    {
      schema: {
        ...operation("bindDraftFile"),
        params: C.IdParams,
        body: C.T.Ref(C.BindFile),
        response: response(C.ImportRow),
      },
    },
    async (r) => {
      await manualFile(
        db,
        mediaRoot,
        r.viewer.id,
        r.body.relativePath,
        {
          id: r.params.id,
          revision: r.body.expectedRevision,
        },
        r.body.expectedInbox,
        r.body.inboxVolumeId,
        reader,
      );
      return imports.get(r.params.id);
    },
  );
  app.put<{ Params: { id: string }; Body: Static<typeof C.DraftJavdbUrl> }>(
    "/api/imports/:id/javdb-url",
    {
      schema: {
        ...operation("saveDraftJavdbUrl"),
        summary: "保存或清除草稿的 JavDB 详情页链接",
        description:
          "仅供后续查询预填，传入 null 清除链接。保存不会触发抓取或修改已确认的资料。",
        params: C.T.Object(
          { id: C.T.String({ format: "uuid", description: "未发布草稿 ID" }) },
          { additionalProperties: false },
        ),
        body: C.T.Ref(C.DraftJavdbUrl),
        response: response(C.ImportRow),
      },
    },
    (r) => imports.saveJavdbUrl(r.params.id, r.body),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.RunLookup> }>(
    "/api/imports/:id/lookup",
    {
      schema: {
        ...operation("lookupDraftMetadata"),
        params: C.IdParams,
        body: C.T.Ref(C.RunLookup),
        response: response(C.ScanResult),
      },
    },
    (r) => enqueueLookup(db, r.params.id, r.body),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.ApplyLookup> }>(
    "/api/imports/:id/lookup/apply",
    {
      schema: {
        ...operation("applyDraftCandidate"),
        params: C.IdParams,
        body: C.T.Ref(C.ApplyLookup),
        response: response(C.ImportRow),
      },
    },
    async (r) => {
      await acceptLookup(db, r.params.id, r.body);
      return imports.get(r.params.id);
    },
  );
  app.post<{ Body: Static<typeof C.DeleteDrafts> }>(
    "/api/imports/delete",
    {
      schema: {
        ...operation("deleteDrafts"),
        summary: "删除未发布草稿",
        description:
          "按版本整批删除所选草稿及其录入关联，保留特辑和原文件。分集容器必须整组选中。",
        body: C.T.Ref(C.DeleteDrafts),
        response: response(C.PlanCount),
      },
    },
    (req) => deleteDrafts(db, req.body),
  );
  app.post<{ Body: Static<typeof C.RemoveSpecialDrafts> }>(
    "/api/imports/specials/remove",
    {
      schema: {
        ...operation("removeSpecialDrafts"),
        summary: "从特辑移出草稿",
        description: "校验整个选择范围并解除草稿归属，保留文件和编号。",
        body: C.T.Ref(C.RemoveSpecialDrafts),
        response: response(C.PlanCount),
      },
    },
    (req) => specials.removeDrafts(req.body),
  );
  app.post<{ Body: Static<typeof C.SpecialInput> }>(
    "/api/imports/specials",
    {
      schema: {
        ...operation("assignSpecial"),
        summary: "批量加入特辑",
        description: "新建或选择已有特辑，按提交顺序追加短片，可补齐缺失编号。",
        body: C.T.Ref(C.SpecialInput),
        response: response(C.SpecialRef),
      },
    },
    (req) => specials.assign(req.body),
  );
  app.post<{ Body: Static<typeof C.GroupInput> }>(
    "/api/imports/groups",
    {
      schema: {
        ...operation("groupDrafts"),
        body: C.T.Ref(C.GroupInput),
        response: response(C.ScanResult),
      },
    },
    (r) => imports.group(r.body),
  );
  app.put<{ Params: { id: string }; Body: Static<typeof C.GroupInput> }>(
    "/api/imports/groups/:id",
    {
      schema: {
        ...operation("updateDraftGroup"),
        params: C.IdParams,
        body: C.T.Ref(C.GroupInput),
        response: response(C.ScanResult),
      },
    },
    (r) => imports.group(r.body, r.params.id),
  );
  app.delete<{ Params: { id: string } }>(
    "/api/imports/groups/:id",
    {
      schema: {
        ...operation("ungroupDrafts"),
        params: C.IdParams,
        response: response(C.ScanResult),
      },
    },
    (r) => imports.ungroup(r.params.id),
  );
  app.get<{ Querystring: Static<typeof C.ImportSummaryQuery> }>(
    "/api/imports/summary",
    {
      schema: {
        ...operation("importSummary"),
        summary: "读取录入进度",
        description:
          "提供批次标识时统计整个批次，省略时仅统计未完成记录，包含仍需整理的已发布文件。",
        querystring: C.ImportSummaryQuery,
        response: response(C.ImportSummary),
      },
    },
    (req) => importSummary(db, req.query.batchId),
  );
  app.get<{ Querystring: Static<typeof C.ImportBatchQuery> }>(
    "/api/imports/batches",
    {
      schema: {
        ...operation("listImportBatches"),
        summary: "分页查询录入批次",
        description:
          "默认查询未完成的批次。历史只包含已全部发布并结束整理的批次。起始时间包含在内，结束时间不包含在内。",
        querystring: C.ImportBatchQuery,
        response: response(C.ImportBatches),
      },
    },
    (req) => listImportBatches(db, req.query),
  );
  app.get<{ Querystring: Static<typeof C.ImportQuery> }>(
    "/api/imports",
    {
      schema: {
        ...operation("listImports"),
        querystring: C.ImportQuery,
        response: response(C.ImportQueue),
      },
    },
    (req) => imports.list(req.query),
  );
  app.post(
    "/api/imports/scan",
    {
      schema: {
        ...operation("scanLocalFiles"),
        response: response(C.ScanResult),
      },
    },
    (req) => startScan(db, mediaRoot, req.viewer.id, reader),
  );
  app.get<{ Params: { id: string } }>(
    "/api/imports/:id",
    {
      schema: {
        ...operation("getImport"),
        params: C.IdParams,
        response: response(C.ImportRow),
      },
    },
    (req) => imports.get(req.params.id),
  );
  const draftParams = C.T.Object(
    { id: C.T.String({ format: "uuid", description: "录入草稿 ID" }) },
    { additionalProperties: false },
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.RevisionInput> }>(
    "/api/imports/:id/local-identifier/preview",
    {
      schema: {
        ...operation("previewDraftIdentifier"),
        summary: "生成草稿编号候选",
        description: "返回一个可填入编辑器的 VX 编号。保存草稿时再次查重。",
        params: draftParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.LocalIdentifierPreview),
      },
    },
    (req) =>
      imports.previewIdentifier(req.params.id, req.body.expectedRevision),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.RevisionInput> }>(
    "/api/imports/:id/local-identifier",
    {
      schema: {
        ...operation("generateSpecialIdentifier"),
        summary: "为草稿补本地编号",
        description:
          "只为没有编号的普通或特辑草稿生成并保存编号，不触发抓取或发布。",
        params: draftParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.ImportRow),
      },
    },
    (req) => imports.fillIdentifier(req.params.id, req.body.expectedRevision),
  );
  app.post<{
    Params: { id: string };
    Body: Static<typeof C.FillDraftMetadata>;
  }>(
    "/api/imports/:id/fill-metadata",
    {
      schema: {
        ...operation("fillDraftMetadata"),
        summary: "更新草稿的单项资料",
        description:
          "每次选择修改标题、补空白日期、追加不重复的演员、设置中文支持或保存视频封面中的一项。仅在明确覆盖时替换已有封面。",
        params: draftParams,
        body: C.T.Ref(C.FillDraftMetadata),
        response: response(C.ImportRow),
      },
    },
    (req) => imports.fillMetadata(req.params.id, req.body),
  );
  app.get<{
    Params: { id: string };
    Querystring: Static<typeof C.ImportFileDateQuery>;
  }>(
    "/api/imports/:id/file-date",
    {
      schema: {
        ...operation("getImportFileDate"),
        summary: "读取草稿的视频文件添加时间",
        description:
          "优先返回文件加入当前文件夹的时间，无法读取时返回平台首次扫描时间。",
        params: draftParams,
        querystring: C.ImportFileDateQuery,
        response: response(C.ImportFileDate),
      },
    },
    (req) => imports.fileDate(req.params.id, req.query.expectedRevision),
  );
  app.put<{ Params: { id: string }; Body: Static<typeof C.GeneratedStills> }>(
    "/api/imports/:id/generated-stills",
    {
      schema: {
        ...operation("saveGeneratedStills"),
        summary: "为无剧照草稿保存自动选帧结果",
        description:
          "校验修订号和空剧照列表，一次保存该视频的全部剧照并重置核对状态。",
        params: draftParams,
        body: C.T.Ref(C.GeneratedStills),
        response: response(C.ImportRow),
      },
    },
    (req) => imports.saveGeneratedStills(req.params.id, req.body),
  );
  app.put<{ Params: { id: string }; Body: Static<typeof C.ImportEdit> }>(
    "/api/imports/:id",
    {
      schema: {
        ...operation("editImport"),
        params: C.IdParams,
        body: C.T.Ref(C.ImportEdit),
        response: response(C.ImportRow),
      },
    },
    (req) => imports.edit(req.params.id, req.body),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.RevisionInput> }>(
    "/api/imports/:id/review",
    {
      schema: {
        ...operation("reviewImport"),
        params: C.IdParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.ImportRow),
      },
    },
    (req) =>
      imports.decide(
        req.params.id,
        req.body.expectedRevision,
        req.viewer.id,
        false,
      ),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.RevisionInput> }>(
    "/api/imports/:id/publish",
    {
      schema: {
        ...operation("publishImport"),
        params: C.IdParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.ImportRow),
      },
    },
    (req) =>
      imports.decide(
        req.params.id,
        req.body.expectedRevision,
        req.viewer.id,
        true,
      ),
  );
  app.get(
    "/api/browse/facts",
    {
      schema: {
        ...authSchema,
        operationId: "getBrowseFacts",
        tags: ["Catalog"],
        response: response(C.BrowseFacts),
      },
    },
    (req) => catalog.facts(req.viewer.id),
  );
  const replacements = new Replacements(db, mediaRoot, reader);
  app.post<{ Params: { id: string }; Body: Static<typeof C.PublishEdition> }>(
    "/api/imports/:id/publish-edition",
    {
      schema: {
        ...operation("publishImportAsEdition"),
        params: C.IdParams,
        body: C.T.Ref(C.PublishEdition),
        response: response(C.ImportRow),
      },
    },
    (r) =>
      r.body.destination
        ? replacements.retargetAppend(r.params.id, r.viewer.id, r.body)
        : imports.decide(
            r.params.id,
            r.body.expectedRevision,
            r.viewer.id,
            true,
            r.body,
          ),
  );
  const editionFiles = new EditionFiles(db, mediaRoot, reader);
  const editionParams = C.T.Object({
    id: C.T.String({ format: "uuid", description: "作品 ID" }),
    editionId: C.T.String({ format: "uuid", description: "播放版本 ID" }),
  });
  app.post<{
    Params: { id: string; editionId: string };
    Body: Static<typeof C.RevisionInput>;
  }>(
    "/api/media/:id/editions/:editionId/default",
    {
      schema: {
        ...authSchema,
        operationId: "setDefaultEdition",
        summary: "设置默认播放版本",
        description: "更改作品的默认播放标记，保留各版本的播放进度。",
        tags: ["Catalog"],
        params: editionParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.MediaDetail),
      },
    },
    async (r) => {
      await editionFiles.setDefault(
        r.params.id,
        r.params.editionId,
        r.body.expectedRevision,
      );
      return catalog.detail(r.viewer.id, r.params.id);
    },
  );
  app.post<{
    Params: { id: string; editionId: string };
    Body: Static<typeof C.RevisionInput>;
  }>(
    "/api/media/:id/editions/:editionId/check",
    {
      schema: {
        ...authSchema,
        operationId: "checkEditionFile",
        summary: "重新检测版本文件",
        description: "检查登记路径上的原文件，并返回检测结果。",
        tags: ["Catalog"],
        params: editionParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.EditionCheck),
      },
    },
    (r) =>
      editionFiles.check(
        r.params.id,
        r.params.editionId,
        r.body.expectedRevision,
      ),
  );
  app.post<{
    Params: { id: string; editionId: string };
    Body: Static<typeof C.RevisionInput>;
  }>(
    "/api/media/:id/editions/:editionId/restore",
    {
      schema: {
        ...authSchema,
        operationId: "restoreEditionFile",
        summary: "恢复被替换的版本",
        description: "检测原文件通过后，将原版本恢复到播放列表。",
        tags: ["Catalog"],
        params: editionParams,
        body: C.T.Ref(C.RevisionInput),
        response: response(C.EditionRestore),
      },
    },
    (r) =>
      editionFiles.restore(
        r.params.id,
        r.params.editionId,
        r.body.expectedRevision,
      ),
  );
  app.route<{ Params: { id: string } }>({
    method: ["GET", "HEAD"],
    url: "/api/imports/:id/edition-preview",
    schema: { hide: true, params: C.IdParams },
    handler: async (req, reply) => {
      reply.header("Cache-Control", "private, no-store");
      return playback.send(req, reply, await imports.preview(req.params.id));
    },
  });
  const appendParams = C.T.Object({
    id: C.T.String({ format: "uuid", description: "作品 ID" }),
  });
  app.post<{
    Params: { id: string };
    Body: Static<typeof C.InspectAppendEdition>;
  }>(
    "/api/media/:id/editions/inspect",
    {
      schema: {
        ...operation("inspectAppendEdition"),
        summary: "检查追加版本的下载文件",
        description: "核对下载文件并返回默认版本所在目录下的入库路径。",
        params: appendParams,
        body: C.T.Ref(C.InspectAppendEdition),
        response: response(C.AppendEditionFile),
      },
    },
    (r) => replacements.inspectAppend(r.params.id, r.body),
  );
  app.post<{
    Params: { id: string };
    Body: Static<typeof C.SubmitAppendEdition>;
  }>(
    "/api/media/:id/editions",
    {
      schema: {
        ...operation("submitAppendEdition"),
        summary: "从下载目录追加播放版本",
        description: "确认后安排文件整理和版本发布，保留下载源。",
        params: appendParams,
        body: C.T.Ref(C.SubmitAppendEdition),
        response: response(C.ImportRow),
      },
    },
    (r) => replacements.append(r.params.id, r.viewer.id, r.body),
  );
  const replacementPath = "/api/media/:id/editions/:editionId/replacement";
  const replacementOperation = (
    operationId: string,
    summary: string,
    input: Parameters<typeof C.T.Ref>[0],
    output: Parameters<typeof C.T.Ref>[0],
  ) => ({
    ...operation(operationId),
    summary,
    description: summary,
    params: editionParams,
    body: C.T.Ref(input),
    response: response(output),
  });
  app.post<{
    Params: { id: string; editionId: string };
    Body: Static<typeof C.InspectReplacement>;
  }>(
    replacementPath + "/inspect",
    {
      schema: replacementOperation(
        "inspectReplacement",
        "检测下载文件",
        C.InspectReplacement,
        C.ReplacementFileInfo,
      ),
    },
    (r) => replacements.inspect(r.params.id, r.params.editionId, r.body),
  );
  app.post<{
    Params: { id: string; editionId: string };
    Body: Static<typeof C.CheckReplacementName>;
  }>(
    replacementPath + "/name",
    {
      schema: replacementOperation(
        "checkReplacementName",
        "检查替换文件名",
        C.CheckReplacementName,
        C.ReplacementNameCheck,
      ),
    },
    (r) => replacements.check(r.params.id, r.params.editionId, r.body),
  );
  app.post<{
    Params: { id: string; editionId: string };
    Body: Static<typeof C.SubmitReplacement>;
  }>(
    replacementPath,
    {
      schema: replacementOperation(
        "submitReplacement",
        "在原目录替换播放文件",
        C.SubmitReplacement,
        C.ImportRow,
      ),
    },
    (r) =>
      replacements.submit(r.params.id, r.params.editionId, r.viewer.id, r.body),
  );
  app.route<{ Querystring: Static<typeof C.ReplacementPreviewQuery> }>({
    method: ["GET", "HEAD"],
    url: "/api/storage/replacement-preview",
    schema: { hide: true, querystring: C.ReplacementPreviewQuery },
    handler: async (r, reply) => {
      reply.header("Cache-Control", "private, no-store");
      return playback.send(
        r,
        reply,
        await replacements.preview(
          r.query,
          r.query.fileVersion,
          r.query.format,
        ),
      );
    },
  });
  registerArt(app, db);
  app.post<{ Body: Static<typeof C.ArtworkFrameRequest> }>(
    "/api/art/frame",
    {
      schema: {
        ...authSchema,
        operationId: "extractArtworkFrame",
        tags: ["Catalog"],
        summary: "从已绑定的草稿或版本提取单帧，不写入素材或播放记录",
        description:
          "缩略图按文件段相对位置取样，高清图按微秒时间点定位。逐帧操作使用上次返回的实际帧时间。",
        body: C.T.Ref(C.ArtworkFrameRequest),
        response: {
          ...response(C.ArtworkFrame),
          503: C.T.Ref(C.ErrorResponse),
        },
      },
    },
    (req) => extractArtworkFrame(db, reader, mediaRoot, req.body),
  );
  app.route<{ Querystring: Static<typeof C.FrameVideoQuery> }>({
    method: ["GET", "HEAD"],
    url: "/api/art/video",
    schema: { hide: true, querystring: C.FrameVideoQuery },
    handler: async (req, reply) =>
      playback.send(
        req,
        reply,
        await frameSource(db, reader, mediaRoot, req.query),
      ),
  });
  registerPlayback(app, db, mediaRoot, authSchema, playback);
  app.get(
    "/api/catalog/archive",
    {
      schema: {
        ...authSchema,
        operationId: "listArchive",
        tags: ["Catalog"],
        response: { 200: C.T.Array(C.T.Ref(C.ArchiveEntry)), ...errors },
      },
    },
    (req) => catalog.archive(req.viewer.id),
  );
  const dictionary = new Dictionary(db);
  app.get<{ Querystring: Static<typeof C.ManagementStudioListQuery> }>(
    "/api/manage/organizations",
    {
      schema: {
        ...authSchema,
        operationId: "listManagementStudios",
        summary: "分页查询片商",
        description:
          "按名称或说明搜索，按是否关联作品筛选，支持创建时间和作品数量排序。",
        tags: ["Catalog"],
        querystring: C.ManagementStudioListQuery,
        response: response(C.ManagementStudioPage),
      },
    },
    (req) => dictionary.studios(req.query),
  );
  app.get(
    "/api/tag-topics",
    {
      schema: {
        ...authSchema,
        operationId: "listTagTopics",
        tags: ["Catalog"],
        summary: "列出各分类下的标签主题",
        description: "包括空主题和已禁用的主题。",
        response: { 200: C.T.Array(C.T.Ref(C.TagTopic)), ...errors },
      },
    },
    () => dictionary.topics(),
  );
  app.post<{ Body: Static<typeof C.TagTopicCreate> }>(
    "/api/tag-topics",
    {
      schema: {
        ...authSchema,
        operationId: "createTagTopic",
        tags: ["Catalog"],
        summary: "新增标签主题",
        description: "在指定分类下创建一个空主题。",
        body: C.T.Ref(C.TagTopicCreate),
        response: response(C.TagTopic),
      },
    },
    (req) => dictionary.createTopic(req.body),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.TagTopicEdit> }>(
    "/api/tag-topics/:id",
    {
      schema: {
        ...authSchema,
        operationId: "editTagTopic",
        tags: ["Catalog"],
        summary: "编辑标签主题",
        description: "修改名称或启用状态，保留标签及影片关联。",
        params: C.T.Object(
          { id: C.T.String({ format: "uuid", description: "主题 ID" }) },
          { additionalProperties: false },
        ),
        body: C.T.Ref(C.TagTopicEdit),
        response: response(C.TagTopic),
      },
    },
    (req) => dictionary.editTopic(req.params.id, req.body),
  );
  app.get<{ Querystring: Static<typeof C.DictionaryChoiceQuery> }>(
    "/api/dictionary/choices",
    {
      schema: {
        ...authSchema,
        operationId: "listDictionaryChoices",
        tags: ["Catalog"],
        querystring: C.DictionaryChoiceQuery,
        response: response(C.DictionaryChoicePage),
      },
    },
    (r) => dictionary.choices(r.query),
  );
  app.get(
    "/api/dictionary",
    {
      schema: {
        ...authSchema,
        operationId: "listDictionary",
        tags: ["Catalog"],
        response: { 200: C.T.Array(C.T.Ref(C.DictionaryEntry)), ...errors },
      },
    },
    () => dictionary.list(),
  );
  app.post<{ Body: Static<typeof C.DictionaryWrite> }>(
    "/api/dictionary",
    {
      schema: {
        ...authSchema,
        operationId: "createDictionaryEntry",
        tags: ["Catalog"],
        body: C.T.Ref(C.DictionaryWrite),
        response: response(C.ScanResult),
      },
    },
    (req) => dictionary.save(req.body),
  );
  app.patch<{ Params: { id: string }; Body: Static<typeof C.DictionaryEdit> }>(
    "/api/dictionary/:id",
    {
      schema: {
        ...authSchema,
        operationId: "editDictionaryEntry",
        tags: ["Catalog"],
        params: C.IdParams,
        body: C.T.Ref(C.DictionaryEdit),
        response: response(C.ScanResult),
      },
    },
    (req) =>
      dictionary.save(req.body, req.params.id, req.body.expectedRevision),
  );
  await app.ready();
  return app;
}
