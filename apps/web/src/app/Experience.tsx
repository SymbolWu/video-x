import { SpecialDirectory } from "../features/library/Specials";
import { SearchField } from "@video-x/ui";
import { LibraryToolbar } from "../features/library/LibraryToolbar";
import { LibraryTabs } from "../features/library/LibraryTabs";
import { CollectionShelf } from "../features/collections/CollectionShelf";
import { CollectionDialogs } from "../features/collections/CollectionDialogs";
import { WorkProfile } from "../features/library/WorkProfile";
import type {
  LibraryEntity,
  LibraryScope,
  OpenLibraryScope,
} from "../features/library/libraryModel";
import { RandomPage, useDrawState } from "../features/discover/RandomPage";
import {
  DiscoverDetail,
  DiscoverPage,
} from "../features/discover/DiscoverPage";
import { ProfilePage } from "../features/account/ProfilePage";
import { useEffect, useRef, useState } from "react";
import "./experience.css";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "../shared/Icon";
import { QueueList, type QueueActions } from "../features/playback/QueueList";
import { Playback } from "../features/playback/Playback";
import {
  Sheet,
  type IconName,
  loadAppearancePreferences,
  saveAppearancePreferences,
  type AppearancePreferences,
} from "@video-x/ui";
import { ViewerSearch } from "../features/search/ViewerSearch";
import { WatchHeader } from "./WatchHeader";
import {
  hashForRoute,
  routeFromHash,
  sameRoute,
  viewerNavLabels,
  type ViewerNav,
  type DiscoverView,
} from "./routes";
import { LibraryResults } from "../features/library/LibraryResults";
import { BrowseFilters } from "../features/library/BrowseFilters";
import { FilmCard } from "../features/library/FilmCard";
import { FilmDetail } from "../features/film/FilmDetail";
import {
  defaultFilters,
  defaults,
  type Filters,
} from "../features/library/filterModel";
import { useLibraryData } from "../features/library/useLibraryData";
type Film = Schemas["Media"];
type FilmCoverView = "poster" | "backdrop";
export function Experience({
  profile,
  logout,
}: {
  profile: Schemas["Profile"];
  logout: () => Promise<void>;
}) {
  const [preferences, setPreferences] = useState(() =>
    loadAppearancePreferences("viewer"),
  );
  function updateAppearance(next: AppearancePreferences) {
    saveAppearancePreferences("viewer", next);
    setPreferences(next);
  }
  const appearanceSettings = { preferences, onChange: updateAppearance };
  const [desktop, setDesktop] = useState(() => window.innerWidth >= 740);
  useEffect(() => {
    const m = matchMedia("(min-width:740px)");
    const update = () => setDesktop(m.matches);
    m.addEventListener("change", update);
    return () => m.removeEventListener("change", update);
  }, []);
  const cache = useQueryClient(),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [name, setName] = useState("");
  const [filmCoverViews, setFilmCoverViews] = useState<
    Partial<Record<ViewerNav | LibraryScope["kind"], FilmCoverView>>
  >({});
  const initialRoute = useRef(routeFromHash(window.location.hash)).current;
  const [view, setView] = useState(initialRoute.discover);
  const draw = useDrawState(profile.id);
  const viewRef = useRef(view);
  viewRef.current = view;
  const originRef = useRef<
    { top: number; left: number; link?: string } | undefined
  >(undefined);
  function openView(next: DiscoverView) {
    const main = mainRef.current;
    originRef.current = {
      top: main?.scrollTop ?? 0,
      left: main?.querySelector(".resume-grid")?.scrollLeft ?? 0,
      link: (document.activeElement as HTMLElement)?.dataset?.discoverLink,
    };
    window.history.pushState(
      { from: window.location.hash },
      "",
      "#/discover/" + next,
    );
    setView(next);
    setSearchOpen(false);
    main?.scrollTo(0, 0);
    requestAnimationFrame(() =>
      main
        ?.querySelector<HTMLElement>(".discover-back")
        ?.focus({ preventScroll: true }),
    );
  }
  function backFromView() {
    if (window.history.state?.from) window.history.back();
    else {
      window.history.replaceState(null, "", "#/discover");
      openNav("discover");
    }
  }
  const [nav, setNav] = useState<ViewerNav>(initialRoute.nav),
    [entity, setEntity] = useState<LibraryEntity>("film"),
    [filters, setFilters] = useState<Filters>(defaults),
    [draft, setDraft] = useState<Filters>(defaults),
    [panel, setPanel] = useState<string | null>(null),
    [detail, setDetail] = useState<Film | null>(null),
    [playing, setPlaying] = useState<Film | null>(null),
    [collectTarget, setCollectTarget] = useState<Film | null>(null),
    [resumeOnOpen, setResumeOnOpen] = useState(false),
    [query, setQuery] = useState(""),
    [searchOpen, setSearchOpen] = useState(false),
    [scope, setScope] = useState<LibraryScope | null>(
      initialRoute.scope ?? null,
    );
  const [collectionTab, setCollectionTab] = useState<"folders" | "likes">(
    "folders",
  );
  const [seriesView, setSeriesView] = useState<"poster" | "backdrop">(
    "backdrop",
  );
  const [filterAnchor, setFilterAnchor] = useState<DOMRect>();
  const collectionsHome = nav === "collections" && !scope;
  const filmList = view ? "discover" : (scope?.kind ?? nav);
  const coverView = filmCoverViews[filmList] ?? "backdrop";
  const setCoverView = (view: FilmCoverView) =>
    setFilmCoverViews((views) => ({ ...views, [filmList]: view }));
  const [folderPage, setFolderPage] = useState(1);
  const foldersOnly = collectionsHome && collectionTab === "folders";
  const [notice, setNotice] = useState("");
  const [viewingQueue, setViewingQueue] = useState<Film[]>([]);
  const queueActions: QueueActions = {
    items: viewingQueue,
    play: (film) => {
      setPanel(null);
      if (detail) {
        episodeParents.current = [];
        setDetail(film);
        setResumeOnOpen(true);
      } else openFilm(film, true);
    },
    remove: (id) =>
      setViewingQueue((items) => items.filter((item) => item.id !== id)),
  };
  const mainRef = useRef<HTMLElement>(null);
  const firstView = useRef(true);
  const navRef = useRef(nav);
  navRef.current = nav;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const firstHash = useRef(true);
  const filmRoute = useRef(Boolean(initialRoute.filmId));
  const detailRef = useRef<Film | null>(null);
  detailRef.current = detail;
  const filmPushed = useRef(false);
  const loadFilmRef = useRef<(id: string) => void>(() => {});
  useEffect(() => {
    if (
      window.location.hash.startsWith("#/film/") &&
      (detail || filmRoute.current)
    ) {
      firstHash.current = false;
      return;
    }
    const next = view ? "#/discover/" + view : hashForRoute(nav, scope);
    if (window.location.hash === next) {
      firstHash.current = false;
      return;
    }
    if (firstHash.current) {
      window.history.replaceState(null, "", next);
      firstHash.current = false;
      return;
    }
    window.location.hash = next;
  }, [nav, scope, detail, view]);
  useEffect(() => {
    const apply = () => {
      const route = routeFromHash(window.location.hash);
      if (route.filmId) {
        if (detailRef.current?.id !== route.filmId) {
          filmPushed.current = true;
          loadFilmRef.current(route.filmId);
        }
        return;
      }
      if (detailRef.current) {
        setDetail(null);
        setResumeOnOpen(false);
        filmPushed.current = false;
        requestAnimationFrame(() => {
          const target = filmOrigin.current;
          (target?.isConnected
            ? target
            : (mainRef.current?.querySelector<HTMLElement>(
                ".draw-actions button[data-variant=primary]:not(:disabled)",
              ) ??
              mainRef.current?.querySelector<HTMLElement>(".discover-back"))
          )?.focus({ preventScroll: true });
        });
      }
      if (route.discover) {
        if (!viewRef.current) mainRef.current?.scrollTo(0, 0);
        setView(route.discover);
        return;
      }
      if (viewRef.current) {
        setView(undefined);
        const origin = originRef.current;
        if (origin && sameRoute(navRef.current, scopeRef.current, route))
          requestAnimationFrame(() => {
            const main = mainRef.current;
            main?.scrollTo(0, origin.top);
            main?.querySelector(".resume-grid")?.scrollTo(origin.left, 0);
            if (origin.link)
              main
                ?.querySelector<HTMLElement>(
                  '[data-discover-link="' + CSS.escape(origin.link) + '"]',
                )
                ?.focus({ preventScroll: true });
          });
      }
      if (sameRoute(navRef.current, scopeRef.current, route)) return;
      if (
        scopeRef.current?.kind === "special" &&
        !route.scope &&
        route.nav === "library"
      ) {
        const previous = backStack.current.at(-1);
        if (previous?.id === scopeRef.current.id) {
          backStack.current.pop()?.restore();
          return;
        }
      }
      setNav(route.nav);
      setScope(route.scope ?? null);
      setPage(1);
      setPanel(null);
      setSearchOpen(false);
      setEntity("film");
      setFilters(defaults);
      setQuery("");
      mainRef.current?.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", apply);
    window.addEventListener("popstate", apply);
    return () => {
      window.removeEventListener("hashchange", apply);
      window.removeEventListener("popstate", apply);
    };
  }, []);
  const backStack = useRef<
    Array<{ kind: LibraryScope["kind"]; id: string; restore: () => void }>
  >([]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  const setTab = (tab: LibraryEntity) => {
    backStack.current = [];
    setPage(1);
    setEntity(tab);
    setScope(null);
    setFilters({
      ...defaultFilters(tab),
      category: filters.category,
    });
  };
  const openNav = (next: ViewerNav) => {
    setView(undefined);
    backStack.current = [];
    mainRef.current?.scrollTo(0, 0);
    setPage(1);
    setNav(next);
    setCollectionTab("folders");
    setFolderPage(1);
    setSearchOpen(false);
    setScope(null);
    setDetail(null);
    setPanel(null);
    setFilters(defaults);
    setQuery("");
    setEntity("film");
  };
  useEffect(() => {
    if (!detail || panel) return;
    const close = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        closeFilm();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [detail, panel]);
  const {
    facts,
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
  } = useLibraryData({
    nav,
    entity,
    page,
    query,
    scope,
    filters,
    draft,
    panel,
    folderPage: foldersOnly ? folderPage : undefined,
    detail,
    discoveryOpen: !!view,
  });
  const episodeParents = useRef<Film[]>([]);
  const filmOrigin = useRef<HTMLElement | null>(null);
  function openFilm(film: Film, resume = false) {
    filmOrigin.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    episodeParents.current = [];
    setResumeOnOpen(resume);
    setDetail(film);
    const hash = "#/film/" + film.id;
    if (window.location.hash === hash) return;
    if (window.location.hash.startsWith("#/film/")) {
      window.history.replaceState(null, "", hash);
    } else {
      filmPushed.current = true;
      window.history.pushState(null, "", hash);
    }
  }
  async function loadFilmById(id: string) {
    if (detailRef.current?.id === id) return;
    try {
      const film = await unwrap(
        api.GET("/api/media/{id}", { params: { path: { id } } }),
      );
      filmOrigin.current = null;
      episodeParents.current = [];
      setResumeOnOpen(false);
      setDetail(film as Film);
      filmRoute.current = false;
      if (window.location.hash !== "#/film/" + id)
        window.history.replaceState(null, "", "#/film/" + id);
    } catch (e) {
      filmRoute.current = false;
      setNotice((e as Error).message || "影片读取失败");
      window.history.replaceState(null, "", "#/library");
      setNav("library");
      setScope(null);
      setDetail(null);
    }
  }
  loadFilmRef.current = loadFilmById;
  function closeFilm() {
    setResumeOnOpen(false);
    const parent = episodeParents.current.pop();
    if (parent) {
      setDetail(parent);
      if (window.location.hash.startsWith("#/film/"))
        window.history.replaceState(null, "", "#/film/" + parent.id);
      return;
    }
    if (window.location.hash.startsWith("#/film/")) {
      if (filmPushed.current) {
        window.history.back();
        return;
      }
      window.history.replaceState(null, "", "#/library");
    }
    setDetail(null);
    requestAnimationFrame(() =>
      filmOrigin.current?.focus({ preventScroll: true }),
    );
  }
  useEffect(() => {
    if (initialRoute.filmId) void loadFilmById(initialRoute.filmId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const invalid = async () => {
    await cache.invalidateQueries();
  };
  async function mutate(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      await cache.invalidateQueries({
        predicate: (query) => query.queryKey[0] !== "collection-options",
      });
    } catch (e) {
      setNotice((e as Error).message);
      await invalid();
    } finally {
      setBusy(false);
    }
  }
  function personal(m: Film, patch: Partial<Schemas["MediaStatePatch"]>) {
    const current = info?.id === m.id ? info : m;
    void mutate(async () => {
      const next = await unwrap(
        api.PATCH("/api/media/{id}/state", {
          params: { path: { id: m.id } },
          body: { expectedRevision: current.stateRevision, ...patch },
        }),
      );
      setDetail((old) => (old?.id === next.id ? next : old));
    });
  }
  function saveFolders(changes: Schemas["MembershipChange"][], id: string) {
    void mutate(async () => {
      if (changes.length)
        await unwrap(
          api.PATCH("/api/media/{id}/collections", {
            params: { path: { id } },
            body: { changes },
          }),
        );
      setPanel(null);
      setCollectTarget(null);
    });
  }
  const newFolder = () =>
    void mutate(async () => {
      await unwrap(
        api.POST("/api/collections", { body: { name: name.trim() } }),
      );
      setName("");
      if (foldersOnly) setFolderPage(1);
      setPanel(collectTarget || detail ? "collection" : null);
    });
  const browseQuery =
    entity === "special"
      ? specialList
      : entity === "actor"
        ? actorList
        : entity === "series"
          ? seriesList
          : movies;
  const loadError =
    (scope?.kind === "collection" && collectionDetail.error) || facts.error;
  const recentSeriesWrite = useRef(Promise.resolve());
  const explore: OpenLibraryScope = (name, kind, id, trigger) => {
    if (kind === "special" && scope?.kind === kind && scope.id === id) {
      closeFilm();
      return;
    }
    if (kind === "series") {
      recentSeriesWrite.current = recentSeriesWrite.current
        .then(async () => {
          const recent = await unwrap(
            api.PUT("/api/discover/recent-franchise", {
              body: { franchiseId: id },
            }),
          );
          cache.setQueryData(["recent-franchise"], recent);
        })
        .catch(() => {
          void cache.invalidateQueries({ queryKey: ["recent-franchise"] });
        });
    }
    const previousPage = page;
    const origin = trigger?.dataset.libraryOrigin;
    const parents = [...episodeParents.current];
    const previousOrigin = filmOrigin.current;
    const scrollTop = mainRef.current?.scrollTop || 0;
    const restore = () => {
      setView(view);
      setPage(previousPage);
      setNav(nav);
      setEntity(entity);
      setFilters(filters);
      setQuery(query);
      setScope(scope);
      setDetail(detail);
      episodeParents.current = parents;
      filmOrigin.current = previousOrigin;
      setResumeOnOpen(false);
      requestAnimationFrame(() => {
        const root = detail
          ? document.querySelector(".film-detail")
          : mainRef.current;
        if (origin)
          root
            ?.querySelector<HTMLElement>(
              `[data-library-origin="${CSS.escape(origin)}"]`,
            )
            ?.focus({ preventScroll: true });
        mainRef.current?.scrollTo(0, scrollTop);
      });
    };
    backStack.current.push({ kind, id, restore });
    setView(undefined);
    mainRef.current?.scrollTo(0, 0);
    setDetail(null);
    setPanel(null);
    setPage(1);
    setScope({ name, kind, id });
    setEntity("film");
    setFilters(defaults);
    setQuery("");
    setNav("library");
  };
  const returnToBrowse = () => {
    const stack = backStack.current;
    const index = stack.findLastIndex(
      (entry) => entry.kind === scope?.kind && entry.id === scope.id,
    );
    const entry = stack[index];
    if (entry) {
      stack.length = index;
      entry.restore();
    } else if (scope?.kind === "special") setTab("special");
    else if (scope?.kind === "collection") openNav("collections");
    else if (scope?.kind === "actor") browseActors();
    else {
      setScope(null);
      setFilters(defaults);
    }
  };
  const browseActors = () => {
    openNav("library");
    setEntity("actor");
    setFilters(defaultFilters("actor"));
  };
  const changeSearch = (value: string) => {
    if (view || nav === "discover" || nav === "me") {
      openNav("library");
      setSearchOpen(!desktop);
    }
    setPage(1);
    setQuery(value);
  };
  const openFilters = (mode: string, anchor: HTMLElement) => {
    setFilterAnchor(desktop ? anchor.getBoundingClientRect() : undefined);
    setDraft({ ...filters });
    setPanel(mode);
  };
  useEffect(() => {
    const view = mainRef.current;
    if (!view) return;
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    view.classList.remove("view-enter");
    void view.offsetWidth;
    view.classList.add("view-enter");
    view.scrollTo({ top: 0 });
    const clear = () => view.classList.remove("view-enter");
    view.addEventListener("animationend", clear, { once: true });
    return () => view.removeEventListener("animationend", clear);
  }, [nav, scope?.kind, scope?.id]);

  const card = (m: Film) => (
    <FilmCard
      key={m.id}
      m={m}
      coverView={coverView}
      onOpen={() => openFilm(m)}
      onFavorite={() => personal(m, { isFavorite: !m.isFavorite })}
      onPlay={() => setPlaying(m)}
      onCollect={() => {
        setCollectTarget(m);
        setPanel("collection");
      }}
    />
  );
  useEffect(() => {
    if (!desktop || detail) return;
    const search = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPanel((current) =>
          current === "global-search" ? null : (current ?? "global-search"),
        );
      } else if (
        event.key === "/" &&
        !panel &&
        !(event.target instanceof HTMLInputElement)
      ) {
        event.preventDefault();
        setPanel("global-search");
      }
    };
    window.addEventListener("keydown", search);
    return () => window.removeEventListener("keydown", search);
  }, [desktop, detail, panel]);
  const navItems: [ViewerNav, IconName][] = [
    ["discover", "discover"],
    ["library", "grid"],
    ["collections", "heart"],
    ["me", "user"],
  ];
  const activeNav = view
    ? "discover"
    : scope?.kind === "collection"
      ? "collections"
      : nav;
  return (
    <div
      className={`vx-design ${desktop ? "vx-desktop" : "vx-mobile"}`}
      data-covers={coverView}
      data-series-covers={seriesView}
    >
      <div className="vx-aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="vx-body">
        <WatchHeader
          desktop={desktop}
          scope={scope}
          nav={view ? "discover" : nav}
          entity={entity}
          query={view ? "" : query}
          name={profile.displayName}
          searchOpen={searchOpen}
          appearanceSettings={appearanceSettings}
          queueCount={viewingQueue.length}
          openQueue={() => setPanel("viewing-queue")}
          openNav={openNav}
          changeSearch={changeSearch}
          toggleSearch={() =>
            desktop ? setPanel("global-search") : setSearchOpen((v) => !v)
          }
          cancelSearch={() => {
            setQuery("");
            setSearchOpen(false);
          }}
        />
        <main
          ref={mainRef}
          className="vx-main"
          inert={!!detail || !!panel}
          data-view={view ? "discover" : nav}
          data-scoped={Boolean(scope)}
          data-profile={scope?.kind}
        >
          {!view && scope && scope.kind !== "special" && (
            <WorkProfile
              scope={scope}
              folder={collectionDetail.data}
              back={returnToBrowse}
              favorite={(id, isFavorite) => {
                void mutate(() =>
                  unwrap(
                    api.PUT("/api/people/{id}/favorite", {
                      params: { path: { id } },
                      body: { isFavorite },
                    }),
                  ),
                );
              }}
              busy={busy}
            />
          )}
          {!view && scope?.kind === "special" ? (
            <SpecialDirectory
              key={scope.id}
              id={scope.id}
              back={returnToBrowse}
              open={openFilm}
              query={query}
              search={changeSearch}
            />
          ) : view ? (
            <DiscoverDetail
              view={view}
              back={backFromView}
              open={openFilm}
              resume={(film) => openFilm(film, true)}
              openLibrary={() => openNav("library")}
              card={card}
            >
              <RandomPage
                selection={
                  (nav === "library" && draw.librarySelection) || draw.selection
                }
                save={draw.save}
                card={card}
                open={openFilm}
              />
            </DiscoverDetail>
          ) : nav === "discover" ? (
            <DiscoverPage
              films={films}
              enter={openView}
              recentFeed={movies}
              hasDraw={!!draw.selection.sessionId}
              recentFranchise={recentFranchise}
              favoriteActors={favoriteActors}
              facts={facts}
              explore={explore}
              resume={(film) => openFilm(film, true)}
              open={(film) => openFilm(film)}
              openLibrary={() => openNav("library")}
              card={card}
            />
          ) : nav === "me" ? (
            <ProfilePage
              name={profile.displayName}
              facts={facts.data}
              appearanceSettings={appearanceSettings}
              likes={() => {
                openNav("collections");
                setCollectionTab("likes");
              }}
              folders={() => openNav("collections")}
              history={() => openView("history")}
              watched={() => {
                openNav("library");
                setFilters({ ...defaults, seen: "watched" });
              }}
              logout={() => void logout().catch((e) => setNotice(e.message))}
            />
          ) : (
            <>
              {collectionsHome && (
                <CollectionShelf
                  result={collectionList.data}
                  count={facts.data?.collections}
                  setPage={setFolderPage}
                  error={collectionList.error}
                  retry={() => void collectionList.refetch()}
                  open={(name, id, trigger) =>
                    explore(name, "collection", id, trigger)
                  }
                  create={() => {
                    setName("");
                    setPanel("new-folder");
                  }}
                  selected={collectionTab}
                  setTab={(tab) => {
                    setCollectionTab(tab);
                    setPage(1);
                    setFilters(defaults);
                    setQuery("");
                  }}
                  favorites={facts.data?.favorites}
                />
              )}
              {!scope && nav === "library" && (
                <LibraryTabs
                  desktop={desktop}
                  entity={entity}
                  facts={facts.data}
                  setTab={setTab}
                />
              )}
              {desktop && entity === "special" && (
                <div className="special-search">
                  <SearchField
                    label="搜索特辑"
                    placeholder="搜索特辑名称或简介"
                    value={query}
                    onValueChange={changeSearch}
                  />
                </div>
              )}
              {!foldersOnly && (
                <>
                  <LibraryToolbar
                    scope={scope}
                    entity={entity}
                    filters={filters}
                    categories={categories}
                    catName={catName}
                    total={total}
                    coverView={entity === "series" ? seriesView : coverView}
                    setCoverView={
                      entity === "series" ? setSeriesView : setCoverView
                    }
                    openFilters={openFilters}
                    active={active}
                    panel={panel}
                    browseActors={browseActors}
                    draw={
                      nav === "library" && !scope && entity === "film"
                        ? () => {
                            draw.fromLibrary(
                              mediaQuery,
                              filters,
                              catName(filters.category),
                            );
                            openView("random");
                          }
                        : undefined
                    }
                    setFilters={(value) => {
                      setPage(1);
                      setFilters(value);
                    }}
                  />
                  <LibraryResults
                    entity={entity}
                    films={films}
                    visiblePeople={visiblePeople}
                    visibleSeries={visibleSeries}
                    specials={specialList.data?.items ?? []}
                    renderFilm={card}
                    explore={explore}
                    resetFilters={() => {
                      setPage(1);
                      setQuery("");
                      setFilters(defaultFilters(entity));
                    }}
                    page={page}
                    setPage={setPage}
                    total={total}
                    filtered={Boolean(
                      query || active || filters.category !== "all",
                    )}
                    emptyTitle={
                      scope
                        ? scope.kind === "collection"
                          ? "收藏夹里还没有影片"
                          : "暂无收录作品"
                        : nav === "collections"
                          ? "还没有喜欢的影片"
                          : undefined
                    }
                    pending={browseQuery.isPending}
                    error={browseQuery.error}
                    retry={() => void browseQuery.refetch()}
                  />
                </>
              )}
            </>
          )}
        </main>
        {!desktop && !view && (
          <nav className="vx-bottom-nav" aria-label="主导航">
            {navItems.map(([item, icon]) => (
              <button
                key={item}
                aria-current={activeNav === item ? "page" : undefined}
                className={activeNav === item ? "active" : ""}
                onClick={() => openNav(item)}
              >
                <span>
                  <Icon name={icon} size={21} />
                </span>
                {viewerNavLabels[item]}
              </button>
            ))}
          </nav>
        )}
      </div>
      {playing && (
        <div className="vx-play-launch">
          <Playback
            key={playing.id}
            mediaId={playing.id}
            title={playing.title}
            profileId={profile.id}
            selector={() => null}
            startOnChange
            viewingQueue={queueActions}
            onExit={() => setPlaying(null)}
            onError={(message) => {
              setNotice(message);
              setPlaying(null);
            }}
          />
        </div>
      )}
      {detail && (
        <FilmDetail
          key={detail.id}
          detail={detail}
          info={info}
          covered={!!panel}
          error={detailReq.error}
          retry={() => void detailReq.refetch()}
          profileId={profile.id}
          resume={resumeOnOpen}
          queue={queueActions}
          enqueue={() => {
            if (viewingQueue.some((item) => item.id === detail.id)) {
              setNotice("这部影片已在播放列表里");
              return;
            }
            setViewingQueue((items) => [...items, detail]);
            setNotice("已加入播放列表");
          }}
          onClose={closeFilm}
          openEpisode={(film) => {
            episodeParents.current.push(detail);
            setResumeOnOpen(false);
            setDetail(film);
          }}
          personal={personal}
          collections={() => setPanel("collection")}
          explore={explore}
          openRelated={(film) => openFilm(film)}
          openLibrary={() => openNav("library")}
        />
      )}
      {panel === "viewing-queue" &&
        (desktop ? (
          <Sheet
            open
            side="right"
            title="播放列表"
            onClose={() => setPanel(null)}
          >
            <QueueList {...queueActions} />
          </Sheet>
        ) : (
          <Sheet
            open
            side="bottom"
            title="播放列表"
            onClose={() => setPanel(null)}
          >
            <QueueList {...queueActions} />
          </Sheet>
        ))}
      {(panel === "filters" || panel === "sort") && (
        <BrowseFilters
          favoritesOnly={nav === "collections" && !scope}
          panel={panel}
          entity={entity}
          draft={draft}
          setDraft={setDraft}
          anchor={filterAnchor}
          releaseYears={releaseYears}
          total={preview.data?.total}
          onClose={() => setPanel(null)}
          apply={() => {
            setPage(1);
            setFilters(draft);
            setPanel(null);
          }}
        />
      )}
      {panel === "global-search" && (
        <ViewerSearch
          close={() => setPanel(null)}
          film={openFilm}
          related={explore}
        />
      )}
      <CollectionDialogs
        panel={panel}
        detail={collectTarget ?? detail}
        busy={busy}
        name={name}
        setName={setName}
        setPanel={(value) => {
          setPanel(value);
          if (!value) setCollectTarget(null);
        }}
        saveFolders={saveFolders}
        newFolder={newFolder}
        desktop={desktop}
      />
      {loadError && (
        <div role="alert" className="vx-toast">
          {loadError.message}
        </div>
      )}
      {notice && (
        <div className="vx-toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
