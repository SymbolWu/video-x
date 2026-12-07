import { LibraryToolbar } from "../features/library/LibraryToolbar";
import { LibraryTabs } from "../features/library/LibraryTabs";
import { CollectionShelf } from "../features/collections/CollectionShelf";
import { CollectionDialogs } from "../features/collections/CollectionDialogs";
import {
  WorkProfile,
  type LibraryScope,
} from "../features/library/WorkProfile";
import { DiscoverPage } from "../features/discover/DiscoverPage";
import { ProfilePage } from "../features/account/ProfilePage";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./experience.css";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useQueryClient } from "@tanstack/react-query";
import { Icon } from "../shared/Icon";
import { Modal, Sheet, type IconName } from "@video-x/ui";
import { QueueList, type QueueActions } from "../features/playback/QueueList";
import { Playback } from "../features/playback/Playback";
import { loadViewerTheme } from "./ViewerTheme";
import { ViewerSearch } from "../features/search/ViewerSearch";
import { WatchHeader } from "./WatchHeader";
import {
  hashForRoute,
  routeFromHash,
  sameRoute,
  type ViewerNav,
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
  const [theme, setTheme] = useState(loadViewerTheme);
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent", theme.color);
    root.style.setProperty(
      "--accent-soft",
      `color-mix(in srgb, ${theme.color} 12%, transparent)`,
    );
    root.style.setProperty(
      "--accent-border",
      `color-mix(in srgb, ${theme.color} 35%, transparent)`,
    );
    root.style.setProperty(
      "--focus-border",
      `color-mix(in srgb, ${theme.color} 52%, transparent)`,
    );
    root.style.setProperty(
      "--focus-halo",
      `color-mix(in srgb, ${theme.color} 14%, transparent)`,
    );
    root.style.setProperty(
      "--focus-ring",
      `0 0 0 3px color-mix(in srgb, ${theme.color} 14%, transparent)`,
    );
  }, [theme]);
  function updateTheme(next: typeof theme) {
    setTheme(next);
    try {
      localStorage.setItem("video-x-viewer-theme", next.id);
    } catch {
      // The theme also applies when storage is unavailable.
    }
  }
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
  const [nav, setNav] = useState<ViewerNav>(initialRoute.nav),
    [entity, setEntity] = useState("影片"),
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
  const [seriesView, setSeriesView] = useState<"poster" | "backdrop">("poster");
  const [filterAnchor, setFilterAnchor] = useState<DOMRect>();
  const collectionsHome = nav === "收藏" && !scope;
  const filmList = scope?.kind ?? nav;
  const coverView = filmCoverViews[filmList] ?? "backdrop";
  const setCoverView = (view: FilmCoverView) =>
    setFilmCoverViews((views) => ({ ...views, [filmList]: view }));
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
    const next = hashForRoute(nav, scope);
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
  }, [nav, scope, detail]);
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
      }
      if (sameRoute(navRef.current, scopeRef.current, route)) return;
      setNav(route.nav);
      setScope(route.scope ?? null);
      setPage(1);
      setPanel(null);
      setSearchOpen(false);
      setEntity("影片");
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
  const backStack = useRef<Array<() => void>>([]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  const setTab = (tab: string) => {
    backStack.current = [];
    setPage(1);
    setEntity(tab);
    setScope(null);
    setFilters({
      ...defaultFilters(tab),
      category: filters.category,
    });
  };
  const openNav = (name: string) => {
    backStack.current = [];
    mainRef.current?.scrollTo(0, 0);
    setPage(1);
    setNav(name as ViewerNav);
    setCollectionTab("folders");
    setSearchOpen(false);
    setScope(null);
    setDetail(null);
    setPanel(null);
    setFilters(defaults);
    setQuery("");
    setEntity("影片");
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
    collectionList,
    detailReq,
    continuing,
    recentFranchise,
    favoriteActors,
    films,
    total,
    visiblePeople,
    visibleSeries,
    folders,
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
    detail,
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
      setNav("片库");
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
      await invalid();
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
  function saveFolders(draft: Record<string, boolean>, id: string) {
    void mutate(async () => {
      for (const folder of folders) {
        const wanted = draft[folder.id];
        if (wanted == null || wanted === folder.mediaIds.includes(id)) continue;
        await unwrap(
          api.PUT("/api/collections/{id}/items", {
            params: { path: { id: folder.id } },
            body: {
              expectedRevision: folder.revision,
              mediaIds: wanted
                ? [...folder.mediaIds, id]
                : folder.mediaIds.filter((item) => item !== id),
            },
          }),
        );
      }
      setPanel(null);
    });
  }
  const newFolder = () =>
    void mutate(async () => {
      await unwrap(
        api.POST("/api/collections", { body: { name: name.trim() } }),
      );
      setName("");
      setPanel(detail ? "collection" : null);
    });
  const browseQuery =
    entity === "演员" ? actorList : entity === "系列" ? seriesList : movies;
  const loadError =
    (nav === "收藏" || panel === "collection" ? collectionList.error : null) ||
    facts.error;
  const recentSeriesWrite = useRef(Promise.resolve());
  const explore = (name: string, kind: LibraryScope["kind"], id: string) => {
    if (kind === "系列") {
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
    const restoreFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.getAttribute("aria-label")
        : null;
    const originText = document.activeElement?.textContent;
    const parents = [...episodeParents.current];
    const previousOrigin = filmOrigin.current;
    const scrollTop = mainRef.current?.scrollTop || 0;
    backStack.current.push(() => {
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
        const origin = Array.from(
          document.querySelectorAll<HTMLButtonElement>(
            detail ? ".film-detail button" : ".vx-main button",
          ),
        ).find((b) =>
          restoreFocus
            ? b.getAttribute("aria-label") === restoreFocus
            : b.textContent === originText,
        );
        origin?.focus({ preventScroll: true });
        mainRef.current?.scrollTo(0, scrollTop);
      });
    });
    mainRef.current?.scrollTo(0, 0);
    setDetail(null);
    setPanel(null);
    setPage(1);
    setScope({ name, kind, id });
    setEntity("影片");
    setFilters(defaults);
    setQuery("");
    setNav("片库");
  };
  const returnToBrowse = () => {
    const restore = backStack.current.pop();
    if (restore) restore();
    else if (scope?.kind === "演员") browseActors();
    else {
      setScope(null);
      setFilters(defaults);
    }
  };
  const browseActors = () => {
    openNav("片库");
    setEntity("演员");
    setFilters(defaultFilters("演员"));
  };
  const changeSearch = (value: string) => {
    if (nav === "发现" || nav === "我的") {
      openNav("片库");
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
  const navItems: [string, IconName][] = [
    ["发现", "discover"],
    ["片库", "grid"],
    ["收藏", "heart"],
    ["我的", "user"],
  ];
  return (
    <div
      className={`vx-design ${desktop ? "vx-desktop" : "vx-mobile"}`}
      data-covers={coverView}
      data-series-covers={seriesView}
      style={
        {
          "--accent": theme.color,
          "--accent-rgb": theme.rgb,
          "--glow-a-rgb": theme.glow[0],
          "--glow-b-rgb": theme.glow[1],
          "--glow-c-rgb": theme.glow[2],
          "--bg": theme.bg,
        } as CSSProperties
      }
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
          nav={nav}
          entity={entity}
          query={query}
          name={profile.displayName}
          searchOpen={searchOpen}
          theme={theme}
          chooseTheme={updateTheme}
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
          data-view={nav}
          data-scoped={Boolean(scope)}
          data-profile={scope?.kind}
        >
          {scope && (
            <WorkProfile
              scope={scope}
              folder={
                scope.kind === "收藏夹"
                  ? folders.find((folder) => folder.id === scope.id)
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
          {nav === "发现" ? (
            <DiscoverPage
              films={films}
              continuing={continuing.data?.items ?? []}
              recentFeed={movies}
              resumeFeed={continuing}
              recentFranchise={recentFranchise}
              favoriteActors={favoriteActors}
              facts={facts}
              explore={explore}
              resume={(film) => openFilm(film, true)}
              open={(film) => openFilm(film)}
              openLibrary={() => openNav("片库")}
              card={card}
            />
          ) : nav === "我的" ? (
            <ProfilePage
              name={profile.displayName}
              facts={facts.data}
              theme={theme}
              chooseTheme={updateTheme}
              likes={() => {
                openNav("收藏");
                setCollectionTab("likes");
              }}
              folders={() => openNav("收藏")}
              watched={() => {
                openNav("片库");
                setFilters({ ...defaults, seen: "已看" });
              }}
              logout={() => void logout().catch((e) => setNotice(e.message))}
            />
          ) : (
            <>
              {collectionsHome && (
                <CollectionShelf
                  folders={folders}
                  open={(name, id) => explore(name, "收藏夹", id)}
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
              {!scope && nav === "片库" && (
                <LibraryTabs
                  desktop={desktop}
                  entity={entity}
                  facts={facts.data}
                  setTab={setTab}
                />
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
                    coverView={entity === "系列" ? seriesView : coverView}
                    setCoverView={
                      entity === "系列" ? setSeriesView : setCoverView
                    }
                    openFilters={openFilters}
                    active={active}
                    panel={panel}
                    browseActors={browseActors}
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
                    filtered={Boolean(query || active)}
                    emptyTitle={
                      scope
                        ? scope.kind === "收藏夹"
                          ? "收藏夹里还没有影片"
                          : "暂无收录作品"
                        : nav === "收藏"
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
        {!desktop && (
          <nav className="vx-bottom-nav" aria-label="主导航">
            {navItems.map(([name, icon]) => (
              <button
                key={name}
                aria-current={
                  (scope?.kind === "收藏夹" ? "收藏" : nav) === name
                    ? "page"
                    : undefined
                }
                className={
                  (scope?.kind === "收藏夹" ? "收藏" : nav) === name
                    ? "active"
                    : ""
                }
                onClick={() => openNav(name)}
              >
                <span>
                  <Icon name={icon} size={21} />
                </span>
                {name}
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
          folders={folders}
          collections={() => setPanel("collection")}
          explore={explore}
          openRelated={(film) => openFilm(film)}
          openLibrary={() => openNav("片库")}
        />
      )}
      {panel === "viewing-queue" &&
        (desktop ? (
          <Modal
            className="viewer-overlay viewer-queue"
            title="播放列表"
            close={() => setPanel(null)}
          >
            <div className="viewer-overlay-body">
              <QueueList {...queueActions} />
            </div>
          </Modal>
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
          favoritesOnly={nav === "收藏" && !scope}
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
        folders={folders}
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
