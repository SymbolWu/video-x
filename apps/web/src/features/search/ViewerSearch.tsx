import { useQueries } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useDeferredValue, useState } from "react";
import {
  Button,
  Empty,
  Modal,
  SearchPanel,
  type SearchGroup,
} from "@video-x/glass-ui";
import { Art } from "../../shared/Art";
import {
  libraryEntityLabels,
  type OpenLibraryScope,
} from "../library/libraryModel";

export function ViewerSearch({
  close,
  film,
  related,
}: {
  close: () => void;
  film: (value: Schemas["Media"]) => void;
  related: OpenLibraryScope;
}) {
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim());
  const results = useQueries({
    queries: [
      {
        queryKey: ["viewer-search", "films", q],
        queryFn: ({ signal }) =>
          unwrap(
            api.GET("/api/media", {
              params: { query: { q: q || undefined, pageSize: 5 } },
              signal,
            }),
          ),
      },
      {
        queryKey: ["viewer-search", "people", q],
        queryFn: ({ signal }) =>
          unwrap(
            api.GET("/api/people", {
              params: { query: { q: q || undefined, pageSize: 3 } },
              signal,
            }),
          ),
      },
      {
        queryKey: ["viewer-search", "series", q],
        queryFn: ({ signal }) =>
          unwrap(
            api.GET("/api/franchises", {
              params: { query: { q: q || undefined, pageSize: 2 } },
              signal,
            }),
          ),
      },
    ] as const,
  });
  const groups: SearchGroup[] = [
    {
      label: libraryEntityLabels.film,
      items: (results[0].data?.items ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        meta: [item.releaseYear, item.categoryName].filter(Boolean).join(" · "),
        artwork: <Art id={item.posterId ?? item.backdropId} alt="" />,
        onSelect: () => {
          close();
          film(item);
        },
      })),
    },
    {
      label: libraryEntityLabels.actor,
      items: (results[1].data?.items ?? []).map((item) => ({
        id: item.id,
        title: item.fullName,
        meta: item.workCount + " 部作品",
        artwork: <Art id={item.portraitId} alt="" fallback="user" />,
        onSelect: () => {
          close();
          related(item.fullName, "actor", item.id);
        },
      })),
    },
    {
      label: libraryEntityLabels.series,
      items: (results[2].data?.items ?? []).map((item) => ({
        id: item.id,
        title: item.name,
        meta: item.workCount + " 部作品",
        artwork: <Art id={item.coverId ?? item.coverIds?.[0]} alt="" />,
        onSelect: () => {
          close();
          related(item.name, "series", item.id);
        },
      })),
    },
  ];
  const stale = q !== query.trim();
  const hasError = results.some((result) => result.isError);
  const pending = stale || results.some((result) => result.isPending);
  const empty = stale || groups.every((group) => !group.items.length);
  return (
    <Modal open variant="search" title="搜索片库" onClose={close}>
      <SearchPanel
        label="搜索片库、演员、系列"
        placeholder="搜索影片、演员、系列…"
        value={query}
        onValueChange={setQuery}
        groups={stale ? [] : groups}
        shortcut="⌘K"
        summary={`${results[0].data?.total ?? 0} 部影片 · ${results[1].data?.total ?? 0} 位人物`}
      >
        {hasError && (
          <p role="alert">
            部分结果读取失败。{" "}
            <Button
              variant="link"
              onClick={() =>
                results
                  .filter((result) => result.isError)
                  .forEach((result) => void result.refetch())
              }
            >
              重试
            </Button>
          </p>
        )}
        {empty && !hasError && (
          <div role="status">
            {pending ? "搜索中…" : <Empty title="没有匹配的作品" />}
          </div>
        )}
      </SearchPanel>
    </Modal>
  );
}
