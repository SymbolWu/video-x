import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Breadcrumb,
  Button,
  Chip,
  DescriptionList,
  IconButton,
  SectionHeader,
} from "@video-x/ui";
import {
  Art,
  DetailArtwork,
  type CoverView,
  FilmArtwork,
} from "../../shared/Art";
import { Icon } from "../../shared/Icon";
import { playTimeLong, runtime } from "../../shared/mediaText";
import type { OpenLibraryScope } from "../library/libraryModel";
import type { QueueActions } from "../playback/QueueList";
import { EditionPlayback } from "../playback/EditionPlayback";
import { FilmPeople } from "./FilmPeople";
import { FilmStills } from "./FilmStills";
import "./film-detail.css";
import "./film-stills.css";

type Film = Schemas["Media"];
export function FilmDetail({
  detail,
  detailCover,
  info,
  profileId,
  resume,
  queue,
  enqueue,
  covered,
  error,
  retry,
  onClose,
  openEpisode,
  personal,
  collections,
  explore,
  openRelated,
  openLibrary,
}: {
  detail: Film;
  detailCover: CoverView;
  info?: Schemas["MediaDetail"];
  profileId: string;
  resume: boolean;
  queue: QueueActions;
  enqueue: () => void;
  covered: boolean;
  error: unknown;
  retry: () => void;
  onClose: () => void;
  openEpisode: (film: Film) => void;
  personal: (film: Film, patch: Partial<Schemas["MediaStatePatch"]>) => void;
  collections: () => void;
  explore: OpenLibraryScope;
  openRelated: (film: Film) => void;
  openLibrary: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const el = root.current!;
    el.focus({ preventScroll: true });
    const trap = (event: KeyboardEvent) => {
      if (
        event.key !== "Tab" ||
        el.inert ||
        document.querySelector("dialog[open]")
      )
        return;
      const items = Array.from(
        el.querySelectorAll<HTMLElement>(
          "button:not(:disabled),select:not(:disabled),a[href]",
        ),
      ).filter((item) => item.getClientRects().length);
      const first = items.at(0),
        last = items.at(-1);
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === el)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    el.addEventListener("keydown", trap);
    return () => {
      el.removeEventListener("keydown", trap);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  const movie = info ?? detail;
  const bannerId = movie.backdropId ?? movie.posterId;
  const related = useQuery({
    queryKey: ["film-related", movie.categoryId, movie.id],
    enabled: !!info,
    staleTime: 60_000,
    queryFn: async () =>
      unwrap(
        api.GET("/api/media", {
          params: {
            query: {
              categoryId: movie.categoryId,
              pageSize: 7,
              sort: "rating",
              direction: "desc",
            },
          },
        }),
      ),
  });
  const relatedItems = (related.data?.items ?? [])
    .filter((film) => film.id !== movie.id)
    .slice(0, 6);

  const detailItems = [
    ...(info?.directors?.length
      ? [
          {
            term: "导演",
            description: info.directors
              .map((director) => director.fullName)
              .join("、"),
          },
        ]
      : []),
    { term: "分类", description: movie.categoryName },
    {
      term: "入库",
      description: movie.createdAt
        ? movie.createdAt.slice(0, 10).replaceAll("-", ".")
        : "—",
    },
    ...(info?.editions?.length
      ? [{ term: "版本", description: `${info.editions.length} 个` }]
      : []),
  ];
  return (
    <div
      ref={root}
      tabIndex={-1}
      className="film-detail"
      data-detail-cover={detailCover}
      inert={covered}
      role="dialog"
      aria-modal="true"
      aria-label={movie.title}
    >
      <div className="detail-page">
        <header
          className={
            "detail-hero" +
            (bannerId ? " has-backdrop" : "") +
            (movie.posterId || movie.backdropId ? " has-poster" : "")
          }
        >
          <div className="detail-breadcrumb">
            <Breadcrumb
              label="影片位置"
              separator="›"
              items={[
                { label: "片库", onClick: onClose },
                { label: movie.categoryName },
                { label: movie.title },
              ]}
            />
          </div>
          {bannerId && (
            <div
              className={`detail-scenery${movie.backdropId ? "" : " detail-scenery-from-cover"}`}
              aria-hidden="true"
            >
              <Art id={bannerId} alt="" />
            </div>
          )}
          <div className="detail-head">
            <div className="detail-art-column">
              {(movie.posterId || movie.backdropId) && (
                <div className="detail-poster">
                  <DetailArtwork
                    view={detailCover}
                    posterId={movie.posterId}
                    backdropId={movie.backdropId}
                    alt={
                      movie.title + (detailCover === "poster" ? "海报" : "封面")
                    }
                  />
                </div>
              )}
              <div className="detail-tools">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="喜欢影片"
                  aria-pressed={movie.isFavorite}
                  icon={<Icon name="heart" size={15} />}
                  onClick={() =>
                    personal(movie, { isFavorite: !movie.isFavorite })
                  }
                >
                  {movie.isFavorite ? "已喜欢" : "喜欢"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Icon name="folder" size={15} />}
                  onClick={collections}
                >
                  收藏夹
                </Button>
              </div>
            </div>

            <div className="detail-info">
              {movie.special && (
                <Button
                  size="sm"
                  variant="ghost"
                  data-library-origin={"special:" + movie.special.id}
                  onClick={(e) =>
                    explore(
                      movie.special!.title,
                      "special",
                      movie.special!.id,
                      e.currentTarget,
                    )
                  }
                >
                  所属特辑 · {movie.special.title}
                </Button>
              )}
              <h1>{movie.title}</h1>
              <p className="detail-meta">
                <span>{movie.releaseYear ?? "—"}</span>
                <i aria-hidden="true" className="sep" />
                <span>
                  {movie.special && movie.durationMs
                    ? runtime(movie.durationMs)
                    : movie.durationMs
                      ? `${Math.floor(movie.durationMs / 3600000)} 小时 ${Math.round(
                          (movie.durationMs % 3600000) / 60000,
                        )} 分`
                      : "时长未知"}
                </span>
                <i aria-hidden="true" className="sep" />
                <span>{movie.categoryName}</span>
                {movie.rating != null && (
                  <>
                    <i aria-hidden="true" className="sep" />
                    <span className="detail-meta-rating">★ {movie.rating}</span>
                  </>
                )}
                <i aria-hidden="true" className="sep" />
                <span>
                  {movie.watchedAt
                    ? "已看"
                    : info?.specialSeen
                      ? "已看完"
                      : movie.resumeMs && movie.special
                        ? "观看中"
                        : "未看"}
                </span>
                {!!movie.resumeMs && (
                  <>
                    <i aria-hidden="true" className="sep" />
                    <span>看到 {playTimeLong(movie.resumeMs)}</span>
                  </>
                )}
              </p>
              {movie.summary?.trim() && (
                <p className="detail-synopsis">{movie.summary.trim()}</p>
              )}
            </div>

            {error ? (
              <div className="detail-play-controls" role="alert">
                <span>
                  影片信息读取失败。 <button onClick={retry}>重新加载</button>
                </span>
              </div>
            ) : info?.episodes?.length ? (
              <div className="detail-play-controls">
                <Button
                  variant="primary"
                  onClick={() => openEpisode(info.episodes![0]!)}
                >
                  选择第 {info.episodes[0]?.episodeNumber} 集
                </Button>
              </div>
            ) : info?.linkedFileCount ? (
              <EditionPlayback
                media={info}
                profileId={profileId}
                resume={resume}
                queue={queue}
                actions={
                  <div className="detail-tools">
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Icon name="queue" size={15} />}
                      onClick={enqueue}
                    >
                      加入队列
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-pressed={!!movie.watchedAt}
                      icon={<Icon name="check" size={15} />}
                      onClick={() =>
                        personal(movie, { watched: !movie.watchedAt })
                      }
                    >
                      {movie.watchedAt ? "已看过" : "标记已看"}
                    </Button>
                  </div>
                }
              />
            ) : (
              <div className="detail-play-controls">
                <span className="detail-availability" role="status">
                  {info ? "尚未关联视频" : "正在读取文件…"}
                </span>
              </div>
            )}
          </div>
        </header>
        <div className="detail-personal-bar">
          {!info?.linkedFileCount && (
            <div className="detail-tools">
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={!!movie.watchedAt}
                icon={<Icon name="check" size={15} />}
                onClick={() => personal(movie, { watched: !movie.watchedAt })}
              >
                {movie.watchedAt ? "已看过" : "标记已看"}
              </Button>
            </div>
          )}
          <div role="group" aria-label="我的评分" className="detail-rating">
            <span>我的评分</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <IconButton
                key={n}
                label={n + " 星"}
                aria-pressed={movie.rating === n}
                className={n <= (movie.rating ?? 0) ? "rated" : ""}
                icon={<Icon name="star" size={17} />}
                onClick={() =>
                  personal(movie, { rating: movie.rating === n ? null : n })
                }
              />
            ))}
          </div>
        </div>
        <div className="detail-lower">
          <div className="detail-content">
            {!!info?.episodes?.length && (
              <section>
                <SectionHeader title="分集" />
                <div className="detail-links">
                  {info.episodes.map((m) => (
                    <button key={m.id} onClick={() => openEpisode(m)}>
                      第 {m.episodeNumber} 集 · {m.title}
                      <Icon name="chevron" size={15} />
                    </button>
                  ))}
                </div>
              </section>
            )}
            <FilmPeople
              title="演员"
              people={info?.actors ?? []}
              open={(person, trigger) =>
                explore(person.fullName, "actor", person.id, trigger)
              }
            />
            <FilmStills key={movie.id} ids={info?.stillIds ?? []} />
            {relatedItems.length > 0 && (
              <section className="detail-related">
                <SectionHeader
                  title={
                    <>
                      <Icon name="film" size={13} /> 同分类{movie.categoryName}
                    </>
                  }
                  action={
                    <Button
                      className="detail-more"
                      variant="ghost"
                      size="sm"
                      onClick={openLibrary}
                    >
                      进入片库 →
                    </Button>
                  }
                />
                <div className="detail-related-grid">
                  {relatedItems.map((film) => (
                    <button
                      key={film.id}
                      className="detail-related-card"
                      onClick={() => openRelated(film)}
                    >
                      <span className="detail-related-art">
                        <FilmArtwork film={film} alt={film.title} />
                      </span>
                      <b>{film.title}</b>
                      <small>
                        {film.releaseYear} · {film.categoryName}
                      </small>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
          <aside className="detail-content detail-sidebar">
            {!!info?.franchises.length && (
              <section>
                <SectionHeader
                  title={
                    <>
                      <Icon name="layers" size={13} /> 所属系列
                    </>
                  }
                  action={
                    <Button
                      className="detail-more"
                      variant="ghost"
                      size="sm"
                      data-library-origin="first-series"
                      onClick={(event) =>
                        explore(
                          info.franchises[0]!.name,
                          "series",
                          info.franchises[0]!.id,
                          event.currentTarget,
                        )
                      }
                    >
                      查看系列 →
                    </Button>
                  }
                />
                <div className="detail-series-list">
                  {info.franchises.map((f) => (
                    <button
                      key={f.id}
                      className="detail-series-card"
                      data-library-origin={`series:${f.id}`}
                      onClick={(event) =>
                        explore(f.name, "series", f.id, event.currentTarget)
                      }
                    >
                      <span className="detail-series-cover">
                        <Art id={f.coverId ?? f.coverIds?.[0]} alt="" />
                      </span>
                      <span>
                        <b>{f.name}</b>
                        <small>{f.workCount} 部馆藏</small>
                      </span>
                      <Icon name="chevron" size={15} />
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section>
              <SectionHeader
                title={
                  <>
                    <Icon name="info" size={13} /> 资料
                  </>
                }
              />
              <DescriptionList items={detailItems} divided />
            </section>
            <section>
              <SectionHeader
                title={
                  <>
                    <Icon name="bookmark" size={13} /> 在收藏夹里
                  </>
                }
              />
              <div className="detail-folder-tags">
                {info?.collections?.length ? (
                  info.collections.map((folder) => (
                    <Chip key={folder.id} tone="accent">
                      {folder.name}
                    </Chip>
                  ))
                ) : (
                  <small>还没有放进收藏夹</small>
                )}
                <Button variant="ghost" size="sm" onClick={collections}>
                  + 加入
                </Button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
