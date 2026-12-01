import type { Schemas } from "@video-x/sdk-ts";
import type { ReactNode } from "react";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
import { playTime } from "../../shared/mediaText";
import "./discover.css";

type Film = Schemas["Media"];
type Feed = { isPending: boolean; error: Error | null; refetch: () => unknown };
type DataFeed<T> = Feed & { data: T | undefined };

function DrawerState({ feed, empty }: { feed: Feed; empty: string }) {
  return feed.error ? (
    <p className="discover-empty" role="alert">
      读取失败。<button onClick={() => void feed.refetch()}>重试</button>
    </p>
  ) : (
    <p className="discover-empty">{feed.isPending ? "正在读取…" : empty}</p>
  );
}
export function DiscoverPage({
  films,
  continuing,
  recentFeed,
  resumeFeed,
  recentFranchise,
  favoriteActors,
  facts,
  explore,
  resume,
  openLibrary,
  card,
}: {
  films: Film[];
  continuing: Film[];
  recentFeed: Feed;
  resumeFeed: Feed;
  recentFranchise: DataFeed<Schemas["RecentFranchise"]>;
  favoriteActors: DataFeed<Schemas["PersonPage"]>;
  facts: DataFeed<Schemas["BrowseFacts"]>;
  explore: (name: string, kind: "演员" | "系列", id: string) => void;
  resume: (film: Film) => void;
  openLibrary: () => void;
  card: (film: Film) => ReactNode;
}) {
  const series = recentFranchise.data?.record;
  const actors = favoriteActors.data?.items ?? [];
  return (
    <div className="discover-layout">
      <div className="discover-main">
        {(continuing.length > 0 || resumeFeed.error) && (
          <section className="vx-discover-shelf" aria-label="继续观看">
            <div className="vx-section-heading">
              <h2>继续观看</h2>
            </div>
            {resumeFeed.error && (
              <p role="alert">
                续播记录读取失败。{" "}
                <button onClick={() => resumeFeed.refetch()}>重新加载</button>
              </p>
            )}
            <div className="resume-grid">
              {continuing.map((film) => (
                <button
                  className="vx-continue"
                  key={film.id}
                  onClick={() => resume(film)}
                  aria-label={`继续观看${film.title}，从 ${playTime(film.resumeMs ?? 0)} 开始`}
                >
                  <span className="resume-art">
                    <Art id={film.backdropId ?? film.posterId} alt="" />
                  </span>
                  <span className="resume-copy">
                    <b>{film.title}</b>
                    <small>看到 {playTime(film.resumeMs ?? 0)}</small>
                    {!!film.durationMs && (
                      <progress
                        aria-label="观看进度"
                        value={Math.min(film.resumeMs ?? 0, film.durationMs)}
                        max={film.durationMs}
                      />
                    )}
                  </span>
                  <Icon name="play" size={16} />
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="vx-discover-shelf" aria-label="最近添加">
          <div className="vx-section-heading">
            <h2>最近添加</h2>
            <button onClick={openLibrary}>
              全部影片 <Icon name="chevron" size={14} />
            </button>
          </div>
          {recentFeed.error ? (
            <p role="alert">
              影片读取失败。{" "}
              <button onClick={() => recentFeed.refetch()}>重新加载</button>
            </p>
          ) : films.length ? (
            <div className="vx-film-grid">{films.slice(0, 8).map(card)}</div>
          ) : (
            <p className="vx-empty" role="status">
              {recentFeed.isPending ? "正在读取影片…" : "片库里还没有影片"}
            </p>
          )}
        </section>
      </div>
      <aside className="discover-aside" aria-label="个人片库">
        <section className="discover-side-card">
          <h2>
            <Icon name="layers" size={16} /> 接着看一个系列
          </h2>
          {series ? (
            <button
              className="discover-series"
              onClick={() => explore(series.name, "系列", series.id)}
            >
              <span className="discover-series-cover">
                <Art id={series.coverId ?? series.coverIds?.[0]} alt="" />
              </span>
              <span>
                <strong>{series.name}</strong>
                <small>
                  {series.workCount} 部馆藏 · 已看{" "}
                  {recentFranchise.data?.watched ?? 0} 部
                </small>
                {series.workCount > 0 && (
                  <progress
                    aria-label="系列已看进度"
                    value={recentFranchise.data?.watched ?? 0}
                    max={series.workCount}
                  />
                )}
              </span>
              <Icon name="chevron" size={15} />
            </button>
          ) : (
            <DrawerState
              feed={recentFranchise}
              empty="打开系列后，会在这里显示。"
            />
          )}
        </section>
        <section className="discover-side-card">
          <h2>
            <Icon name="user" size={16} /> 最近收藏的演员
          </h2>
          {actors.length ? (
            <div className="discover-actors">
              {actors.map((actor) => (
                <button
                  key={actor.id}
                  onClick={() => explore(actor.fullName, "演员", actor.id)}
                >
                  <span className="discover-actor-art">
                    <Art id={actor.portraitId} alt="" fallback="user" />
                  </span>
                  <strong>{actor.fullName}</strong>
                  <small>{actor.workCount} 部</small>
                </button>
              ))}
            </div>
          ) : (
            <DrawerState
              feed={favoriteActors}
              empty="收藏演员后，会在这里显示。"
            />
          )}
        </section>
        <section className="discover-side-card">
          <h2>
            <Icon name="grid" size={16} /> 片库统计
          </h2>
          {facts.data ? (
            <dl className="discover-stats">
              <div>
                <dt>影片</dt>
                <dd>{facts.data.films}</dd>
              </div>
              <div>
                <dt>演员</dt>
                <dd>{facts.data.actors}</dd>
              </div>
              <div>
                <dt>系列</dt>
                <dd>{facts.data.series}</dd>
              </div>
            </dl>
          ) : (
            <DrawerState feed={facts} empty="暂无统计" />
          )}
        </section>
      </aside>
    </div>
  );
}
