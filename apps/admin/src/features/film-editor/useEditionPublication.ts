import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";

type Publication =
  | { state: "running"; id: string; replacement: boolean }
  | { state: "done"; replacement: boolean }
  | {
      state: "failed";
      id: string;
      replacement: boolean;
      error: string;
      retryable: boolean;
      append?: Schemas["ImportRow"];
    };

function clearPending(media?: Schemas["MediaDetail"]) {
  return (
    media && { ...media, pendingEdition: null, pendingReplacementId: null }
  );
}

export function useEditionPublication(
  mediaId: string,
  pendingEdition?: Schemas["MediaDetail"]["pendingEdition"],
) {
  const cache = useQueryClient();
  const [completed, setCompleted] = useState<boolean>();
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const pending = pendingEdition?.id;
  const progress = useQuery({
    queryKey: ["film-edition-progress", pending],
    enabled: !!pending,
    queryFn: () =>
      unwrap(
        api.GET("/api/imports/{id}", { params: { path: { id: pending! } } }),
      ),
    refetchInterval: ({ state }) => {
      const move = state.data?.move;
      return move?.state === "failed" || move?.state === "cancelled"
        ? false
        : 2000;
    },
  });

  const row = progress.data;
  let publication: Publication | undefined;
  if (pendingEdition) {
    const replacement = pendingEdition.replacement;
    if (
      row &&
      (row.move?.state === "failed" || row.move?.state === "cancelled")
    ) {
      publication = {
        state: "failed",
        id: row.id,
        replacement,
        error: row.move.error || "整理任务已停止。",
        retryable: row.move.state === "failed",
        append:
          row.move.canCancelAppend && row.editionTarget && !replacement
            ? row
            : undefined,
      };
    } else publication = { state: "running", ...pendingEdition };
  } else if (completed !== undefined)
    publication = { state: "done", replacement: completed };

  useEffect(() => {
    if (!pending || !row?.publishedMediaId) return;
    setCompleted(!!row.editionTarget?.replacement);
    cache.setQueryData<Schemas["MediaDetail"]>(
      ["editor", mediaId],
      clearPending,
    );
    void cache.invalidateQueries();
  }, [cache, mediaId, pending, row]);

  function track(row: Schemas["ImportRow"]) {
    const replacement = !!row.editionTarget?.replacement;
    cache.setQueryData(["film-edition-progress", row.id], row);
    setRetryError("");
    setCompleted(row.publishedMediaId ? replacement : undefined);
    cache.setQueryData<Schemas["MediaDetail"]>(
      ["editor", mediaId],
      (old) =>
        old && {
          ...old,
          pendingEdition: row.publishedMediaId
            ? null
            : { id: row.id, replacement },
          pendingReplacementId:
            !row.publishedMediaId && replacement ? row.id : null,
        },
    );
    if (row.publishedMediaId) void cache.invalidateQueries();
  }

  const restoreAppendFocus = useRef(false);
  useEffect(() => {
    if (!restoreAppendFocus.current || pending) return;
    restoreAppendFocus.current = false;
    document.getElementById("append-version")?.focus({ preventScroll: true });
  }, [pending]);

  function cancelled() {
    restoreAppendFocus.current = true;
    cache.setQueryData<Schemas["MediaDetail"]>(
      ["editor", mediaId],
      clearPending,
    );
    cache.removeQueries({
      queryKey: ["film-edition-progress", pending],
      exact: true,
    });
    void cache.invalidateQueries();
  }

  async function retry() {
    if (publication?.state !== "failed" || !publication.retryable || retrying)
      return;
    setRetrying(true);
    setRetryError("");
    const params = { path: { id: publication.id } };
    try {
      const row = await unwrap(api.GET("/api/imports/{id}", { params }));
      if (!row.editionTarget) return;
      track(
        await unwrap(
          api.POST("/api/imports/{id}/publish-edition", {
            params,
            body: { ...row.editionTarget, expectedRevision: row.revision },
          }),
        ),
      );
    } catch (error) {
      setRetryError((error as Error).message);
    } finally {
      setRetrying(false);
    }
  }

  return {
    publication,
    progress,
    track,
    cancelled,
    retry,
    retrying,
    retryError,
  };
}
