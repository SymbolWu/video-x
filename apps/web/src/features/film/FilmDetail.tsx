import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
import { playTimeLong } from "../../shared/mediaText";
import type { QueueActions } from "../playback/QueueList";
import { EditionPlayback } from "../playback/EditionPlayback";
import { FilmPeople } from "./FilmPeople";
import { FilmStills } from "./FilmStills";
import "./film-detail.css";
import "./film-stills.css";

type Film = Schemas["Media"];
export function FilmDetail({
  detail,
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
  folders,
  explore,
  openRelated,
  openLibrary,
}: {
  detail: Film;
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
  folders: Schemas["Collection"][];
  explore: (name: string, kind: "演员" | "系列", id: string) => void;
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

  const person = (p: Schemas["Person"]) => explore(p.fullName, "演员", p.id);
  return (
    <div
      ref={root}
      tabIndex={-1}
      className="film-detail"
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
          <nav className="detail-breadcrumb">
            <button aria-label="返回片库" onClick={onClose}>
              片库
            </button>
            <span aria-hidden="true">›</span>
            <span>{movie.categoryName}</span>
            <span aria-hidden="true">›</span>
            <span>{movie.title}</span>
          </nav>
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
                  <Art
                    id={movie.posterId ?? movie.backdropId}
                    alt={movie.title + "海报"}
                  />
                </div>
              )}
              <div className="detail-tools">
                <button
                  aria-label="喜欢影片"
                  aria-pressed={movie.isFavorite}
                  onClick={() =>
                    personal(movie, { isFavorite: !movie.isFavorite })
                  }
                >
                  <Icon name="heart" size={15} />
                  {movie.isFavorite ? "已喜欢" : "喜欢"}
                </button>
                <button onClick={collections}>
                  <Icon name="folder" size={15} />
                  收藏夹
                </button>
              </div>
            </div>

            <div className="detail-info">
              <h1>{movie.title}</h1>
              <p className="detail-meta">
                <span>{movie.releaseYear ?? "—"}</span>
                <i aria-hidden="true" className="sep" />
                <span>
                  {movie.durationMs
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
                <span>{movie.watchedAt ? "已看" : "未看"}</span>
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

            {!!error ? (
              <div className="detail-play-controls" role="alert">
                <span>
                  影片信息读取失败。 <button onClick={retry}>重新加载</button>
                </span>
              </div>
            ) : info?.episodes?.length ? (
              <div className="detail-play-controls">
                <button
                  className="vx-primary"
                  onClick={() => openEpisode(info.episodes![0]!)}
                >
                  选择第 {info.episodes[0]?.episodeNumber} 集
                </button>
              </div>
            ) : info?.linkedFileCount ? (
              <EditionPlayback
                media={info}
                profileId={profileId}
                resume={resume}
                queue={queue}
                actions={
                  <div className="detail-tools">
                    <button onClick={enqueue}>
                      <Icon name="queue" size={15} /> 加入队列
                    </button>
                    <button
                      aria-pressed={!!movie.watchedAt}
                      onClick={() =>
                        personal(movie, { watched: !movie.watchedAt })
                      }
                    >
                      <Icon name="check" size={15} />
                      {movie.watchedAt ? "已看过" : "标记已看"}
                    </button>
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
              <button
                aria-pressed={!!movie.watchedAt}
                onClick={() => personal(movie, { watched: !movie.watchedAt })}
              >
                <Icon name="check" size={15} />
                {movie.watchedAt ? "已看过" : "标记已看"}
              </button>
            </div>
          )}
          <div role="group" aria-label="我的评分" className="detail-rating">
            <span>我的评分</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={n + " 星"}
                aria-pressed={movie.rating === n}
                className={n <= (movie.rating ?? 0) ? "rated" : ""}
                onClick={() =>
                  personal(movie, { rating: movie.rating === n ? null : n })
                }
              >
                <Icon name="star" size={17} />
              </button>
            ))}
          </div>
        </div>
        <div className="detail-lower">
          <div className="detail-content">
            {!!info?.episodes?.length && (
              <section>
                <h3>分集</h3>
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
              open={person}
            />
            <FilmStills key={movie.id} ids={info?.stillIds ?? []} />
            {relatedItems.length > 0 && (
              <section className="detail-related">
                <h3>
                  <Icon name="film" size={13} /> 同分类{movie.categoryName}
                  <button className="detail-more" onClick={openLibrary}>
                    进入片库 →
                  </button>
                </h3>
                <div className="detail-related-grid">
                  {relatedItems.map((film) => (
                    <button
                      key={film.id}
                      className="detail-related-card"
                      onClick={() => openRelated(film)}
                    >
                      <span className="detail-related-art">
                        <Art
                          id={film.backdropId ?? film.posterId}
                          alt={film.title}
                        />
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
                <h3>
                  <Icon name="layers" size={13} /> 所属系列
                  <button
                    className="detail-more"
                    onClick={() =>
                      explore(
                        info.franchises[0]!.name,
                        "系列",
                        info.franchises[0]!.id,
                      )
                    }
                  >
                    查看系列 →
                  </button>
                </h3>
                <div className="detail-series-list">
                  {info.franchises.map((f) => (
                    <button
                      key={f.id}
                      className="detail-series-card"
                      onClick={() => explore(f.name, "系列", f.id)}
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
              <h3>
                <Icon name="info" size={13} /> 资料
              </h3>
              <dl>
                {info?.directors?.length ? (
                  <div>
                    <dt>导演</dt>
                    <dd>
                      {info.directors
                        .map((director) => director.fullName)
                        .join("、")}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt>分类</dt>
                  <dd>{movie.categoryName}</dd>
                </div>
                <div>
                  <dt>入库</dt>
                  <dd>{movie.createdAt.slice(0, 10).replaceAll("-", ".")}</dd>
                </div>
                {info?.editions?.length ? (
                  <div>
                    <dt>版本</dt>
                    <dd>{info.editions.length} 个</dd>
                  </div>
                ) : null}
              </dl>
            </section>
            <section>
              <h3>
                <Icon name="bookmark" size={13} /> 在收藏夹里
              </h3>
              <div className="detail-folder-tags">
                {folders.some((folder) =>
                  folder.mediaIds.includes(movie.id),
                ) ? (
                  folders
                    .filter((folder) => folder.mediaIds.includes(movie.id))
                    .map((folder) => <span key={folder.id}>{folder.name}</span>)
                ) : (
                  <small>还没有放进收藏夹</small>
                )}
                <button onClick={collections}>+ 加入</button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
