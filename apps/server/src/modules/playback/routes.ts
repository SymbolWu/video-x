import { registerSubtitles } from "./subtitle-routes.js";
import type { FastifyInstance } from "fastify";
import type { Static } from "@sinclair/typebox";
import * as C from "@video-x/contracts";
import { AppError, type Database } from "../../platform/db.js";
import { Playback } from "./service.js";
import { PlaybackMedia, playbackErrorHeader } from "./media-source.js";

export function registerPlayback(
  app: FastifyInstance,
  db: Database,
  root: string,
  auth: { security: Record<string, string[]>[] },
  media = new PlaybackMedia(),
) {
  const playback = new Playback(db, root, media);
  registerSubtitles(app, db, playback, auth);
  const schema = (
    operationId: string,
    result: Parameters<typeof C.T.Ref>[0],
  ) => ({
    ...auth,
    operationId,
    tags: ["Playback"],
    response: {
      200: C.T.Ref(result),
      400: C.T.Ref(C.ErrorResponse),
      401: C.T.Ref(C.ErrorResponse),
      404: C.T.Ref(C.ErrorResponse),
      409: C.T.Ref(C.ErrorResponse),
    },
  });
  app.post<{ Body: Static<typeof C.PlaybackRequest> }>(
    "/api/playback/plans",
    {
      schema: {
        ...schema("getPlaybackPlan", C.PlaybackPlan),
        body: C.T.Ref(C.PlaybackRequest),
      },
    },
    (r) => playback.plan(db, r.viewer.id, r.body),
  );
  app.post<{ Body: Static<typeof C.PlaybackOpen> }>(
    "/api/playback/sessions",
    {
      schema: {
        ...schema("openPlayback", C.PlaybackSession),
        body: C.T.Ref(C.PlaybackOpen),
      },
    },
    (r) => playback.open(r.viewer, r.body),
  );
  app.post<{ Params: { id: string }; Body: Static<typeof C.PlaybackEvent> }>(
    "/api/playback/sessions/:id/events",
    {
      schema: {
        ...schema("reportPlayback", C.PlaybackAck),
        params: C.IdParams,
        body: C.T.Ref(C.PlaybackEvent),
      },
    },
    (r) => playback.event(r.viewer, r.params.id, r.body),
  );
  app.post<{ Params: { id: string } }>(
    "/api/playback/sessions/:id/close",
    {
      schema: { ...schema("closePlayback", C.PlaybackAck), params: C.IdParams },
    },
    (r) => playback.close(r.viewer, r.params.id),
  );
  // The player follows the session's opaque stream URL. Bytes are never serialized through the JSON SDK.
  app.route<{ Params: { id: string } }>({
    method: ["GET", "HEAD"],
    url: "/api/playback/sessions/:id/stream",
    schema: { hide: true, params: C.IdParams },
    handler: async (req, reply) => {
      const source = await playback.streamSource(req.viewer, req.params.id);
      try {
        return await media.send(req, reply, source);
      } catch (error) {
        if (error instanceof AppError)
          reply.header(playbackErrorHeader, error.code);
        throw error;
      }
    },
  });
}
