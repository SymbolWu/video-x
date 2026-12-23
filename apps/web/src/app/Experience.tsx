import type { CoverView } from "../shared/Art";
import { useViewerPreferences } from "../features/account/useViewerPreferences";
import { SpecialDirectory } from "../features/library/Specials";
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
import {
  ProfilePage,
  type ProfileEntry,
} from "../features/account/ProfilePage";
import { useEffect, useRef, useState } from "react";
import "./experience.css";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useQueryClient } from "@tanstack/react-query";
import { QueueList, type QueueActions } from "../features/playback/QueueList";
import { EditionPlayback } from "../features/playback/EditionPlayback";
import {
  Drawer,
  SearchField,
  Button,
  useViewerDesktop,
} from "@video-x/glass-ui";
import { ViewerSearch } from "../features/search/ViewerSearch";
import { WatchDock, WatchHeader } from "./WatchHeader";
import {
  hashForRoute,
  routeFromHash,
  sameRoute,
  type ViewerNav,
  type DiscoverView,
} from "./routes";
import { LibraryResults } from "../features/library/LibraryResults";
import { FilmCard } from "../features/library/FilmCard";
import { FilmDetail } from "../features/film/FilmDetail";
import {
  defaultFilters,
  defaults,
  type Filters,
} from "../features/library/filterModel";
import { useLibraryData } from "../features/library/useLibraryData";
type Film = Schemas["Media"];
const listCoverKeys = {
  library: "libraryCover",
  collections: "favoritesCover",
  actor: "actorWorksCover",
  series: "seriesWorksCover",
  collection: "collectionWorksCover",
} as const;
export function Experience({
  profile,
  logout,
}: {
  profile: Schemas["Profile"];
  logout: () => Promise<void>;
}) {
  const { settings, update, appearanceSettings, failed, retry } =
    useViewerPreferences(profile);
  const detailCover = settings.detailCover ?? "backdrop";
  const desktop = useViewerDesktop();
  const cache = useQueryClient(),
    [page, setPage] = useState(1),
    [busy, setBusy] = useState(false);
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
  const seriesView = settings.seriesListCover ?? "backdrop";
  const collectionsHome = nav === "collections" && !scope;
  const filmList = view ? "discover" : (scope?.kind ?? nav);
  const coverKey =
    filmList === "discover" || filmList === "me" || filmList === "special"
      ? undefined
      : listCoverKeys[filmList];
  const coverView = (coverKey && settings[coverKey]) ?? "backdrop";
  const setCoverView = (view: CoverView) => {
    if (entity === "series") update({ seriesListCover: view });
    else if (coverKey) update({ [coverKey]: view });
  };
  const [folderPage, setFolderPage] = useState(1);
  const foldersOnly = collectionsHome && collectionTab === "folders";
  const [notice, setNotice] = useState("");
  const [viewingQueue, setViewingQueue] = useState<Film[]>([]);
  const queueActions: QueueActions = {
    items: viewingQueue,
    play: (film) => {
      setPanel(null);
      openFilm(film, true);
    },
    remove: (id) =>
      setViewingQueue((items) => items.filter((item) => item.id !== id)),
  };
  const mainRef = useRef<HTMLElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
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
      const previous = backStack.current.at(-1);
      if (
        previous &&
        previous.kind === scopeRef.current?.kind &&
        previous.id === scopeRef.current.id &&
        previous.from === window.location.hash
      ) {
        backStack.current.pop();
        previous.restore();
        return;
      }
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
    Array<{
      kind: LibraryScope["kind"];
      id: string;
      from: string;
      restore: () => void;
    }>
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
  function browseFromProfile(entry: ProfileEntry) {
    // 两个已看入口指向同一列表，返回时需要区分原按钮。
    window.history.replaceState(
      {
        ...window.history.state,
        profileOrigin: { entry, top: mainRef.current?.scrollTop ?? 0 },
      },
      "",
    );
    if (entry === "likes" || entry === "folders") {
      openNav("collections");
      setCollectionTab(entry);
    } else {
      openNav("library");
      setFilters({ ...defaults, seen: "watched" });
    }
  }
  useEffect(() => {
    if (!detail || panel) return;
    const close = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector(
          'dialog[open], .glass-dialog, .film-detail [role="combobox"][aria-expanded="true"]',
        )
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
    mediaParams,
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
    folderPage: foldersOnly ? folderPage : undefined,
    detail: detail ?? playing,
    discoveryOpen: !!view,
  });
  useEffect(() => {
    if (!playing || !detailReq.error) return;
    setNotice(detailReq.error.message || "影片信息读取失败。");
    setPlaying(null);
  }, [playing, detailReq.error]);
  const episodeParents = useRef<Film[]>([]);
  const filmOrigin = useRef<HTMLElement | null>(null);
  function openFilm(film: Film, resume = false) {
    setPlaying(null);
    if (!detail) {
      filmOrigin.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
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
  const collectionOrigin = useRef<Element | null>(null);
  function openCollections(film: Film | null) {
    collectionOrigin.current = document.activeElement;
    setCollectTarget(film);
    setPanel("collection");
  }
  function closeCollections() {
    setPanel(null);
    setCollectTarget(null);
    const trigger = collectionOrigin.current;
    if (trigger instanceof HTMLElement)
      requestAnimationFrame(() => trigger.focus({ preventScroll: true }));
  }
  const browseQuery =
    entity === "special"
      ? specialList
      : entity === "actor"
        ? actorList
        : entity === "series"
          ? seriesList
          : movies;
  const loadError = facts.error;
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
    const previousFilmPushed = filmPushed.current;
    const detailScroll = trigger?.closest(".film-detail")?.scrollTop;
    const scrollTop = mainRef.current?.scrollTop || 0;
    const restore = () => {
      setView(view);
      setPage(previousPage);
      setNav(nav);
      setEntity(entity);
      setFilters(filters);
      setQuery(query);
      setScope(scope);
      // popstate and hashchange may arrive before the restored detail renders.
      detailRef.current = detail;
      filmPushed.current = previousFilmPushed;
      setDetail(detail);
      episodeParents.current = parents;
      filmOrigin.current = previousOrigin;
      setResumeOnOpen(false);
      requestAnimationFrame(() => {
        const root = detail
          ? document.querySelector(".film-detail")
          : mainRef.current;
        if (detail && !previousOrigin?.isConnected)
          filmOrigin.current = document.getElementById("film-" + detail.id);
        if (detailScroll != null) root?.scrollTo(0, detailScroll);
        if (origin)
          root
            ?.querySelector<HTMLElement>(
              `[data-library-origin="${CSS.escape(origin)}"]`,
            )
            ?.focus({ preventScroll: true });
        mainRef.current?.scrollTo(0, scrollTop);
      });
    };
    backStack.current.push({ kind, id, from: window.location.hash, restore });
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
    if (entry?.from.startsWith("#/film/")) {
      window.history.back();
    } else if (entry) {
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
    const origin = nav === "me" ? window.history.state?.profileOrigin : null;
    view.scrollTo({ top: origin?.top ?? 0 });
    if (origin)
      view
        .querySelector<HTMLElement>(
          `[data-profile-entry="${CSS.escape(origin.entry)}"]`,
        )
        ?.focus({ preventScroll: true });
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
      onCollect={() => openCollections(m)}
    />
  );
  useEffect(() => {
    if (!desktop || detail || playing) return;
    const search = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const shortcut =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (shortcut && panel === "global-search") {
        event.preventDefault();
        setPanel(null);
        return;
      }
      if (panel || document.querySelector('[role="dialog"]')) return;
      if (
        shortcut ||
        (event.key === "/" && !(event.target instanceof HTMLInputElement))
      ) {
        event.preventDefault();
        searchTrigger.current?.focus({ preventScroll: true });
        setPanel("global-search");
      }
    };
    window.addEventListener("keydown", search);
    return () => window.removeEventListener("keydown", search);
  }, [desktop, detail, panel, playing]);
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
      <div className="vx-body">
        <WatchHeader
          desktop={desktop}
          scope={scope}
          nav={activeNav}
          entity={entity}
          query={view ? "" : query}
          name={profile.displayName}
          searchTrigger={searchTrigger}
          searchOpen={searchOpen}
          appearanceSettings={appearanceSettings}
          queueCount={viewingQueue.length}
          queueOpen={panel === "viewing-queue"}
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
              detailCover={detailCover}
              scope={scope}
              folder={collectionDetail.data}
              retryFolder={
                scope.kind === "collection" && collectionDetail.error
                  ? () => void collectionDetail.refetch()
                  : undefined
              }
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
              detailCover={detailCover}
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
              detailCover={detailCover}
              setDetailCover={(detailCover) => update({ detailCover })}
              name={profile.displayName}
              facts={facts.data}
              factsError={facts.error}
              retry={() => void facts.refetch()}
              appearanceSettings={appearanceSettings}
              browse={browseFromProfile}
              history={() => openView("history")}
              logout={logout}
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
                  create={() => openCollections(null)}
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
              <LibraryTabs
                enabled={!scope && nav === "library"}
                desktop={desktop}
                entity={entity}
                facts={facts.data}
                setTab={setTab}
                actions={
                  entity === "special" && (
                    <div className="special-search">
                      <SearchField
                        label="搜索特辑"
                        placeholder="搜索特辑名称或简介"
                        value={query}
                        onValueChange={changeSearch}
                      />
                    </div>
                  )
                }
              >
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
                      setCoverView={setCoverView}
                      active={active}
                      favoritesOnly={nav === "collections" && !scope}
                      releaseYears={releaseYears}
                      mediaParams={mediaParams}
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
                        setFilters({
                          ...defaults,
                          sort: filters.sort,
                          direction: filters.direction,
                        });
                      }}
                      page={page}
                      setPage={setPage}
                      total={total}
                      filtered={Boolean(
                        query || active.length || filters.category !== "all",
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
              </LibraryTabs>
            </>
          )}
        </main>
        {!desktop && !view && <WatchDock nav={activeNav} openNav={openNav} />}
      </div>
      {playing && info && (
        <div className="vx-play-launch">
          <EditionPlayback
            key={playing.id}
            media={info}
            profileId={profile.id}
            queue={queueActions}
            resume
            launch={{
              onExit: () => setPlaying(null),
              onError: (message) => {
                setNotice(message);
                setPlaying(null);
              },
            }}
          />
        </div>
      )}
      {detail && (
        <FilmDetail
          detailCover={detailCover}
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
          collections={() => openCollections(detail)}
          explore={explore}
          openRelated={(film) => openFilm(film)}
          openLibrary={() => openNav("library")}
        />
      )}
      <Drawer
        open={panel === "viewing-queue"}
        variant="queue"
        placement={desktop ? "right" : "bottom"}
        title="播放列表"
        onClose={() => setPanel(null)}
      >
        <QueueList {...queueActions} />
      </Drawer>
      {panel === "global-search" && (
        <ViewerSearch
          close={() => setPanel(null)}
          film={openFilm}
          related={explore}
        />
      )}
      {panel === "collection" && (
        <CollectionDialogs
          film={collectTarget}
          desktop={desktop}
          close={closeCollections}
          onCreated={() => {
            if (foldersOnly) setFolderPage(1);
          }}
        />
      )}
      {loadError && (nav !== "me" || view) && (
        <div role="alert" className="vx-toast">
          {loadError.message}
        </div>
      )}
      {failed && !panel && !detail && !notice && (
        <div role="alert" className="vx-toast">
          偏好尚未同步到账户{" "}
          <Button size="sm" onClick={() => void retry()}>
            重试
          </Button>
        </div>
      )}
      {notice && panel !== "viewing-queue" && (
        <div className="vx-toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
