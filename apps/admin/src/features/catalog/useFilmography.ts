import { useLayoutEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { emptyFilters, filmFilterQuery, type FilmFilters } from "./filmFilters";
import { api, unwrap } from "@video-x/sdk-ts";

import type { Order } from "./WorkSort";

export const workSortFields = ["createdAt", "year", "rating"] as const;
type WorkOrder = Order<(typeof workSortFields)[number]>;
export type ProfileKind = "people" | "franchises";

export type FilmographyKind = ProfileKind | "collections";
const defaults: Record<FilmographyKind, WorkOrder> = {
  collections: { sort: "createdAt", direction: "desc" },
  people: { sort: "createdAt", direction: "desc" },
  franchises: { sort: "year", direction: "asc" },
};

export function useFilmography(kind: FilmographyKind, id: string) {
  const saved = history.state?.filmography;
  const [order, setOrder] = useState<WorkOrder>(saved?.order ?? defaults[kind]);
  const [page, setPage] = useState<number>(saved?.page ?? 1);
  const [keyword, setKeyword] = useState<string>(saved?.keyword ?? "");
  const [filters, setFilters] = useState<FilmFilters>(
    saved?.filters ?? emptyFilters,
  );
  const scope = {
    ...(kind === "people"
      ? { actorId: id }
      : kind === "collections"
        ? { collectionId: id }
        : { franchiseId: id }),
    q: keyword || undefined,
  };
  const query = {
    ...scope,
    page,
    pageSize: 24,
    ...order,
    ...filmFilterQuery(filters),
  };
  const films = useQuery({
    queryKey: ["filmography", query],
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const request = { params: { query }, signal };
      return query.resolution || query.chineseSubtitles
        ? unwrap(api.GET("/api/manage/media", request))
        : unwrap(api.GET("/api/media", request));
    },
  });
  useLayoutEffect(() => {
    const origin = history.state?.filmOrigin;
    if (!origin || !films.data || films.isPlaceholderData) return;
    const state = { ...history.state };
    delete state.filmOrigin;
    delete state.filmography;
    history.replaceState(state, "");
    window.scrollTo(0, origin.scroll);
    document
      .getElementById("work-" + origin.id)
      ?.querySelector("button")
      ?.focus({ preventScroll: true });
  }, [films.data, films.isPlaceholderData]);
  function rememberPage() {
    history.replaceState(
      { ...history.state, filmography: { order, page, keyword, filters } },
      "",
    );
  }
  function applyOrder(next: WorkOrder) {
    setOrder(next);
    setPage(1);
  }
  return {
    films,
    order,
    defaultOrder: defaults[kind],
    applyOrder,
    setPage,
    rememberPage,
    scope,
    filters,
    keyword,
    search(value: string) {
      setKeyword(value.trim());
      setPage(1);
    },
    applyFilters(next: FilmFilters) {
      setFilters(next);
      setPage(1);
    },
  };
}
