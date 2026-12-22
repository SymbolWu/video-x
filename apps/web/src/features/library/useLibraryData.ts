import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import type { Filters } from "./filterModel";
import type { LibraryEntity, LibraryScope } from "./libraryModel";
import type { ViewerNav } from "../../app/routes";
export function useLibraryData({
  nav,
  entity,
  page,
  query,
  scope,
  filters,
  draft,
  panel,
  folderPage,
  detail,
  discoveryOpen,
}: {
  nav: ViewerNav;
  entity: LibraryEntity;
  page: number;
  query: string;
  scope: LibraryScope | null;
  filters: Filters;
  draft: Filters;
  panel: string | null;
  folderPage?: number;
  discoveryOpen: boolean;
  detail: Schemas["Media"] | null;
}) {
  const facts = useQuery({
    queryKey: ["browse-facts"],
    queryFn: () => unwrap(api.GET("/api/browse/facts")),
  });
  const cats = useQuery({
    queryKey: ["categories"],
    queryFn: () => unwrap(api.GET("/api/categories")),
  });
  const catRows = (cats.data ?? []).filter((c) => c.isVisible),
    categories = ["all", ...catRows.map((c) => c.id)],
    catName = (id: string) =>
      id === "all" ? "全部" : (catRows.find((c) => c.id === id)?.name ?? id);
  const releaseYears = (facts.data?.years ?? []).map(String);
  function params(f: Filters) {
    return {
      q: query || undefined,
      personal: nav === "collections" || undefined,
      categoryId: f.category === "all" ? undefined : f.category,
      episodesOnly: f.shape === "episodes" || undefined,
      year: f.year === "all" ? undefined : Number(f.year),
      watched: f.seen === "all" ? undefined : f.seen === "watched",
      favorite:
        nav === "collections" && !scope
          ? true
          : f.favorite === "all"
            ? undefined
            : f.favorite === "favorite",
      ratingMin: /^[1-5]$/.test(f.rating) ? Number(f.rating) : undefined,
      unrated: f.rating === "unrated" || undefined,
      sort: f.sort === "count" ? ("createdAt" as const) : f.sort,
      direction: f.direction,
      actorId: scope?.kind === "actor" ? scope.id : undefined,
      franchiseId: scope?.kind === "series" ? scope.id : undefined,
      collectionId: scope?.kind === "collection" ? scope.id : undefined,
    };
  }
  const mediaQuery = params(filters);
  const pageSize = nav === "discover" ? 5 : 48;
  const movies = useQuery({
    queryKey: ["browse-media", mediaQuery, page, pageSize],
    enabled:
      !discoveryOpen &&
      scope?.kind !== "special" &&
      nav !== "me" &&
      entity === "film" &&
      !folderPage,
    queryFn: () =>
      unwrap(
        api.GET("/api/media", {
          params: { query: { ...mediaQuery, page, pageSize } },
        }),
      ),
  });
  const preview = useQuery({
    queryKey: ["draft-count", params(draft)],
    enabled: entity === "film" && panel === "filters",
    queryFn: () =>
      unwrap(
        api.GET("/api/media", {
          params: { query: { ...params(draft), pageSize: 1 } },
        }),
      ),
  });
  const rel = {
    q: query || undefined,
    page,
    pageSize: 48,
    categoryId: mediaQuery.categoryId,
    sort:
      filters.sort === "count" || filters.sort === "name"
        ? filters.sort
        : ("createdAt" as const),
    direction: filters.direction,
  };
  const peopleParams = {
    ...rel,
    favorite:
      filters.favorite === "all" ? undefined : filters.favorite === "favorite",
    gender: filters.gender === "all" ? undefined : filters.gender,
  };
  const actorList = useQuery({
    queryKey: ["people", peopleParams],
    enabled: entity === "actor",
    queryFn: () =>
      unwrap(api.GET("/api/people", { params: { query: peopleParams } })),
  });
  const specialList = useQuery({
    queryKey: ["specials", "list", rel],
    enabled: entity === "special" && !scope,
    queryFn: ({ signal }) =>
      unwrap(api.GET("/api/specials", { params: { query: rel }, signal })),
  });
  const seriesList = useQuery({
    queryKey: ["series", rel],
    enabled: entity === "series",
    queryFn: () =>
      unwrap(api.GET("/api/franchises", { params: { query: rel } })),
  });
  const collectionList = useQuery({
    queryKey: ["folders", folderPage],
    enabled: folderPage !== undefined,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/manage/collections", {
          params: { query: { page: folderPage, pageSize: 48 } },
          signal,
        }),
      ),
  });
  const folderId = scope?.kind === "collection" ? scope.id : undefined;
  const collectionDetail = useQuery({
    queryKey: ["folder", folderId],
    enabled: !!folderId,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/manage/collections/{id}", {
          params: { path: { id: folderId! } },
          signal,
        }),
      ),
  });
  const detailReq = useQuery({
    queryKey: ["detail", detail?.id],
    enabled: !!detail,
    queryFn: () =>
      unwrap(
        api.GET("/api/media/{id}", { params: { path: { id: detail!.id } } }),
      ),
  });
  const recentFranchise = useQuery({
    queryKey: ["recent-franchise"],
    enabled: nav === "discover" && !discoveryOpen,
    queryFn: () => unwrap(api.GET("/api/discover/recent-franchise")),
  });
  const favoriteActors = useQuery({
    queryKey: ["favorite-actors"],
    enabled: nav === "discover" && !discoveryOpen,
    queryFn: () =>
      unwrap(
        api.GET("/api/people", {
          params: {
            query: {
              favorite: true,
              sort: "favoritedAt",
              direction: "desc",
              pageSize: 5,
            },
          },
        }),
      ),
  });
  const films = movies.data?.items ?? [],
    total =
      entity === "film"
        ? movies.data?.total
        : entity === "actor"
          ? actorList.data?.total
          : entity === "special"
            ? specialList.data?.total
            : seriesList.data?.total;
  const visiblePeople = actorList.data?.items ?? [],
    visibleSeries = seriesList.data?.items ?? [],
    info = detailReq.data;
  const active = [
    filters.year,
    filters.seen,
    filters.favorite,
    filters.shape,
    filters.rating,
  ].filter((v) => v !== "all").length;
  return {
    facts,
    cats,
    categories,
    catName,
    releaseYears,
    movies,
    preview,
    actorList,
    seriesList,
    specialList,
    collectionList,
    detailReq,
    mediaQuery,
    recentFranchise,
    favoriteActors,
    films,
    total,
    visiblePeople,
    visibleSeries,
    collectionDetail,
    info,
    active,
  };
}
