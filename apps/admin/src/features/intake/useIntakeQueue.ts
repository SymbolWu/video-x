import { useEffect, useRef } from "react";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, unwrap } from "@video-x/sdk-ts";
import { moveActive } from "../storage/StoragePicker";
export const tabs = {
  all: "全部",
  episode: "分集线索",
  missing: "缺少资料",
  blocked: "发布阻断",
  failed: "探测失败",
  unbound: "待绑定文件",
  retrieved: "已抓取",
  lookupFailed: "抓取失败",
  reviewed: "已确认",
  published: "已发布",
} as const;
export const stageTabs = {
  all: "全部",
  pending: "待核对",
  reviewed: "已确认",
  published: "已发布",
} as const;

export function useImportSummary(batchId?: string) {
  return useQuery({
    queryKey: ["intake", "counts", batchId],
    staleTime: 2000,
    queryFn: () =>
      unwrap(
        api.GET("/api/imports/summary", { params: { query: { batchId } } }),
      ),
    refetchInterval: (query) => (query.state.data?.active ? 1500 : false),
  });
}

export function useIntakeQueue(
  scope: string | undefined,
  page: number,
  stage: keyof typeof stageTabs,
  status: keyof typeof tabs,
  q: string,
) {
  const cache = useQueryClient();
  const batchId = scope === "drafts" ? undefined : scope;
  const counts = useImportSummary(batchId);
  const queue = useQuery({
    enabled: !!scope,
    queryKey: ["intake", "queue", scope, page, stage, status, q],
    placeholderData: keepPreviousData,
    queryFn: () =>
      unwrap(
        api.GET("/api/imports", {
          params: {
            query: {
              batchId,
              unfinished: scope === "drafts" || undefined,
              page,
              pageSize: 20,
              status,
              stage: stage === "all" ? undefined : stage,
              q: q || undefined,
            },
          },
        }),
      ),
    refetchInterval: (q) =>
      counts.data?.active ||
      q.state.data?.scanning ||
      q.state.data?.lookingUp ||
      q.state.data?.items.some(moveActive)
        ? 1000
        : false,
  });
  // Reserve the previous page's space without exposing stale drafts to actions.
  const data = queue.isPlaceholderData ? undefined : queue.data;
  const placeholderRows = queue.isPlaceholderData
    ? queue.data.items.length
    : undefined;
  const previousActive = useRef(false);
  useEffect(() => {
    if (!data) return;
    const active =
      data.scanning || data.lookingUp || data.items.some(moveActive);
    if (previousActive.current && !active)
      void cache.invalidateQueries({ queryKey: ["intake", "counts"] });
    previousActive.current = active;
  }, [data, cache]);
  return { queue, counts, data, placeholderRows };
}
