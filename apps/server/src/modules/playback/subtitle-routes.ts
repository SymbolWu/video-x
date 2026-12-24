import type { FastifyInstance } from "fastify";
import type { Static } from "@sinclair/typebox";
import * as C from "@video-x/contracts";
import type { Database } from "../../platform/db.js";
import { readSubtitle } from "./subtitle-text.js";
import { changeSubtitle, subtitleList, subtitleContent } from "./subtitles.js";
import type { Playback } from "./service.js";

export function registerSubtitles(
  app: FastifyInstance,
  db: Database,
  playback: Playback,
  auth: { security: Record<string, string[]>[] },
) {
  const schema = (
    operationId: string,
    result: Parameters<typeof C.T.Ref>[0],
    tag = "Catalog",
  ) => ({
    ...auth,
    operationId,
    tags: [tag],
    response: {
      200: C.T.Ref(result),
      400: C.T.Ref(C.ErrorResponse),
      401: C.T.Ref(C.ErrorResponse),
      404: C.T.Ref(C.ErrorResponse),
      409: C.T.Ref(C.ErrorResponse),
      413: C.T.Ref(C.ErrorResponse),
    },
  });
  type Edition = { id: string };
  type Track = Static<typeof C.SubtitleParams>;
  const bodyLimit = 3 * 1024 * 1024;
  app.post<{ Body: Static<typeof C.SubtitleFile> }>(
    "/api/subtitles/preview",
    {
      bodyLimit,
      schema: {
        ...schema("previewSubtitle", C.SubtitleContent),
        body: C.T.Ref(C.SubtitleFile),
      },
    },
    (r) => {
      const { cues, encoding } = readSubtitle(r.body);
      return { cues, encoding };
    },
  );
  const path = "/api/editions/:id/subtitles";
  app.get<{ Params: Edition }>(
    path,
    {
      schema: {
        ...schema("listSubtitles", C.SubtitleList),
        params: C.IdParams,
      },
    },
    (r) => subtitleList(db, r.params.id),
  );
  app.get<{ Params: Track }>(
    path + "/:subtitleId",
    {
      schema: {
        ...schema("getSubtitle", C.SubtitleContent),
        params: C.SubtitleParams,
      },
    },
    (r) => subtitleContent(db, r.params.id, r.params.subtitleId),
  );
  app.post<{ Params: Edition; Body: Static<typeof C.SubtitleWrite> }>(
    path,
    {
      bodyLimit,
      schema: {
        ...schema("saveSubtitle", C.SubtitleList),
        params: C.IdParams,
        body: C.T.Ref(C.SubtitleWrite),
      },
    },
    (r) => changeSubtitle(db, r.params.id, r.body),
  );
  app.post<{ Params: Edition; Body: Static<typeof C.SubtitleRemove> }>(
    path + "/remove",
    {
      schema: {
        ...schema("removeSubtitle", C.SubtitleList),
        params: C.IdParams,
        body: C.T.Ref(C.SubtitleRemove),
      },
    },
    (r) => changeSubtitle(db, r.params.id, r.body),
  );
  app.get<{ Params: Track }>(
    "/api/playback/sessions/:id/subtitles/:subtitleId",
    {
      schema: {
        ...schema("playbackSubtitle", C.SubtitleContent, "Playback"),
        params: C.SubtitleParams,
      },
    },
    (r) => playback.subtitle(r.viewer, r.params.id, r.params.subtitleId),
  );
  app.post<{ Params: Edition; Body: Static<typeof C.SubtitleChoice> }>(
    "/api/playback/sessions/:id/subtitles",
    {
      schema: {
        ...schema("chooseSubtitle", C.PlaybackAck, "Playback"),
        params: C.IdParams,
        body: C.T.Ref(C.SubtitleChoice),
      },
    },
    (r) => playback.chooseSubtitle(r.viewer, r.params.id, r.body),
  );
}
