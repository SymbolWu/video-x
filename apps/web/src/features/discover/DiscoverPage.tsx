import type { Schemas } from "@video-x/sdk-ts";
import type { ReactNode } from "react";
import {
  Button,
  EmptyState,
  ErrorNotice,
  SectionHeader,
  Spinner,
} from "@video-x/ui";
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

const remaining = (film: Film) =>
  film.durationMs && film.resumeMs
    ? playTime(Math.max(0, film.durationMs - film.resumeMs))
    : null;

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
  open,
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
  open: (film: Film) => void;
  openLibrary: () => void;
  card: (film: Film) => ReactNode;
}) {
  const series = recentFranchise.data?.record;
  const actors = favoriteActors.data?.items ?? [];
  const featured = films
    .filter((film) => film.backdropId)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, 2);
  return (
    <div className="discover-layout">
      <div className="discover-main">
        {(continuing.length > 0 || resumeFeed.error) && (
          <section className="vx-discover-shelf" aria-label="继续观看">
            <SectionHeader
              title="继续观看"
              count={`${continuing.length} 部`}
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  iconRight={<Icon name="chevron" size={14} />}
                  onClick={openLibrary}
                >
                  观看记录
                </Button>
              }
            />
            {resumeFeed.error && (
              <div className="discover-error">
                <ErrorNotice error="续播记录读取失败。" />
                <Button size="sm" onClick={() => resumeFeed.refetch()}>
                  重新加载
                </Button>
              </div>
            )}
            <div className="resume-grid">
              {continuing.slice(0, 8).map((film) => (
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
                    <small>
                      {film.categoryName} · {film.releaseYear ?? "—"}
                    </small>
                    {!!film.durationMs && (
                      <progress
                        aria-label="观看进度"
                        value={Math.min(film.resumeMs ?? 0, film.durationMs)}
                        max={film.durationMs}
                      />
                    )}
                    <span className="resume-times">
                      <span>看到 {playTime(film.resumeMs ?? 0)}</span>
                      {remaining(film) && <span>剩余 {remaining(film)}</span>}
                    </span>
                  </span>
                  <span className="resume-play" aria-hidden="true">
                    <Icon name="play" size={12} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {featured.length > 0 && (
          <section className="vx-discover-shelf" aria-label="片库精选">
            <SectionHeader
              title="片库精选"
              count="本周"
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  iconRight={<Icon name="chevron" size={14} />}
                  onClick={openLibrary}
                >
                  全部影片
                </Button>
              }
            />
            <div className="discover-feature-row">
              {featured.map((film, index) => (
                <button
                  key={film.id}
                  className="discover-feature"
                  onClick={() => open(film)}
                >
                  <span className="discover-feature-art">
                    <Art id={film.backdropId ?? film.posterId} alt="" />
                  </span>
                  <span className="discover-feature-tags">
                    <span>{film.categoryName}</span>
                    {film.rating != null && <span>★ {film.rating}</span>}
                    {film.releaseYear && <span>{film.releaseYear}</span>}
                  </span>
                  <span className="discover-feature-copy">
                    <small>{index === 0 ? "今晚推荐" : "继续探索"}</small>
                    <b>{film.title}</b>
                    <span>{film.summary}</span>
                  </span>
                  <span className="discover-feature-actions">
                    <span className="vx-primary">
                      <Icon name="play" size={12} />
                      {film.resumeMs
                        ? `继续 ${playTime(film.resumeMs)}`
                        : "从头播放"}
                    </span>
                    <span className="vx-ghost">详情</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="vx-discover-shelf" aria-label="最近添加">
          <SectionHeader
            title="最近添加"
            count={`${films.length} 部`}
            action={
              <Button
                variant="ghost"
                size="sm"
                iconRight={<Icon name="chevron" size={14} />}
                onClick={openLibrary}
              >
                进入片库
              </Button>
            }
          />
          {recentFeed.error ? (
            <div className="discover-error">
              <ErrorNotice error="影片读取失败。" />
              <Button size="sm" onClick={() => recentFeed.refetch()}>
                重新加载
              </Button>
            </div>
          ) : films.length ? (
            <div className="vx-film-grid">{films.slice(0, 12).map(card)}</div>
          ) : (
            <EmptyState
              icon={
                recentFeed.isPending ? (
                  <Spinner />
                ) : (
                  <Icon name="film" size={28} />
                )
              }
              title={
                recentFeed.isPending ? "正在读取影片…" : "片库里还没有影片"
              }
            />
          )}
        </section>
      </div>

      <aside className="discover-aside" aria-label="个人片库">
        <section className="discover-side-card">
          <h2>
            <Icon name="layers" size={14} /> 接着看一个系列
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
            <Icon name="user" size={14} /> 最近收藏的演员
          </h2>
          {actors.length ? (
            <div className="discover-actors">
              {actors.slice(0, 5).map((actor) => (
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

        <section className="discover-side-card discover-overview">
          <h2>
            <Icon name="grid" size={14} /> 片库概览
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
          <p className="discover-hint">
            <Icon name="alert" size={13} />
            暂存目录只剩 0.6 TB，录入队列里还有 3 个待发布文件。
          </p>
        </section>
      </aside>
    </div>
  );
}
