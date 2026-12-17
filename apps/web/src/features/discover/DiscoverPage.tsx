import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Button, Sheet, SectionHeader } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { Icon } from "../../shared/Icon";
import { playTime, playTimeLong } from "../../shared/mediaText";
import type { OpenLibraryScope } from "../library/libraryModel";
import "./discover.css";
import type { DiscoverView } from "../../app/routes";
import { Pagination } from "../library/LibraryResults";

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

type Browse = {
  open: (film: Film) => void;
  resume: (film: Film) => void;
  card: (film: Film) => ReactNode;
  openLibrary: () => void;
};
function ShelfHeader({
  title,
  action = "查看全部",
  count,
  go,
}: {
  title: string;
  action?: string;
  count?: string;
  go: () => void;
}) {
  return (
    <SectionHeader
      title={
        <button data-discover-link={title} onClick={go}>
          {title}
        </button>
      }
      count={count}
      action={
        <Button
          variant="ghost"
          size="sm"
          data-discover-link={title + action}
          iconRight={<Icon name="chevron" size={14} />}
          onClick={go}
        >
          {action}
        </Button>
      }
    />
  );
}
function Daily({
  open,
  card,
  enter,
}: Pick<Browse, "open" | "card"> & { enter?: () => void }) {
  const [enteredAt] = useState(() => Date.now());
  const feed = useQuery<Schemas["DailyPicks"]>({
    queryKey: ["daily-picks"],
    // A background cache refresh must not rotate a list during the same visit.
    enabled: ({ state }) => {
      if (!state.data) return true;
      const until = Date.parse(state.data.nextUpdate);
      return enteredAt >= until || Date.now() < until;
    },
    queryFn: () => unwrap(api.GET("/api/discover/daily")),
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
  });
  const films = feed.data?.items ?? [];
  const next =
    feed.data &&
    new Date(feed.data.nextUpdate).toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  const count = feed.data
    ? films.length + " 部 · " + next + " 更新"
    : undefined;
  return (
    <section className="vx-discover-shelf" aria-label="每日推荐">
      {enter ? (
        <ShelfHeader title="每日推荐" go={enter} count={count} />
      ) : (
        <SectionHeader
          title="每日推荐"
          count={count}
          description={feed.data?.period}
        />
      )}
      {feed.error || !films.length ? (
        <DrawerState feed={feed} empty="本期暂无推荐，添加影片后再来看看吧" />
      ) : enter ? (
        <div className="discover-feature-row">
          {films.slice(0, 2).map((film) => (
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
                <b>{film.title}</b>
                <span>{film.summary}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="vx-film-grid">{films.map(card)}</div>
      )}
    </section>
  );
}
function progressTime(ms: number) {
  return ms >= 3600000 ? playTimeLong(ms) : playTime(ms);
}
function visitTime(time: string) {
  return new Date(time).toLocaleString("zh-CN", {
    hour12: false,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function Visits({ film, close }: { film: Film; close: () => void }) {
  const [page, setPage] = useState(1);
  const feed = useQuery({
    queryKey: ["watch-history", "visits", film.id, page],
    queryFn: () =>
      unwrap(
        api.GET("/api/discover/history/{id}", {
          params: { path: { id: film.id }, query: { page, pageSize: 10 } },
        }),
      ),
  });
  const pages = Math.ceil((feed.data?.total ?? 0) / 10);
  return (
    <Sheet
      open
      side={window.innerWidth >= 740 ? "right" : "bottom"}
      title="播放记录"
      onClose={close}
      footer={
        pages > 1 && (
          <>
            <Button
              size="sm"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              上一页
            </Button>
            <span>
              {page} / {pages}
            </span>
            <Button
              size="sm"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </Button>
          </>
        )
      }
    >
      <div className="history-visits">
        <strong>{film.title}</strong>
        {feed.error || !feed.data?.items.length ? (
          <DrawerState feed={feed} empty="暂无播放记录" />
        ) : (
          feed.data.items.map((item) => (
            <div key={item.id}>
              <time dateTime={item.playedAt}>{visitTime(item.playedAt)}</time>
              <span>
                {item.edition} ·{" "}
                {item.completed
                  ? "已看完"
                  : "看到 " + progressTime(item.positionMs)}
              </span>
            </div>
          ))
        )}
      </div>
    </Sheet>
  );
}
function History({
  open,
  resume,
  openLibrary,
  enter,
}: Omit<Browse, "card"> & { enter?: () => void }) {
  const [page, setPage] = useState(1);
  const [visits, showVisits] = useState<Film>();
  const pageSize = enter ? 8 : 48;
  const feed = useQuery({
    queryKey: ["watch-history", page, pageSize],
    queryFn: () =>
      unwrap(
        api.GET("/api/discover/history", {
          params: { query: { page, pageSize } },
        }),
      ),
  });
  const total = feed.data?.total;
  const count = total ? total + " 部" : undefined;
  return (
    <section className="vx-discover-shelf" aria-label="最近观看">
      {enter ? (
        <ShelfHeader title="最近观看" go={enter} count={count} />
      ) : (
        <SectionHeader title="最近观看" count={count} />
      )}
      {feed.error || feed.isPending ? (
        <DrawerState feed={feed} empty="" />
      ) : !feed.data?.items.length ? (
        <div className="discover-empty">
          还没有观看记录{" "}
          <Button size="sm" variant="ghost" onClick={openLibrary}>
            去片库
          </Button>
        </div>
      ) : (
        <div className={enter ? "resume-grid" : "resume-grid history-grid"}>
          {feed.data.items.map((film) => {
            const position = film.completed ? 0 : (film.resumeMs ?? 0);
            const canResume = position > 0;
            const copy = (
              <>
                <span className="resume-art">
                  <Art id={film.backdropId ?? film.posterId} alt="" />
                </span>
                <span className="resume-copy">
                  <b>{film.title}</b>
                  <small>{visitTime(film.playedAt)}</small>
                  {canResume && !!film.durationMs && (
                    <progress
                      aria-label="观看进度"
                      value={Math.min(position, film.durationMs)}
                      max={film.durationMs}
                    />
                  )}
                  <span className="resume-times">
                    {film.completed
                      ? "已看完"
                      : canResume
                        ? (enter ? "继续观看 " : "看到 ") +
                          progressTime(position)
                        : "查看详情"}
                  </span>
                </span>
              </>
            );
            return enter ? (
              <button
                className="vx-continue"
                key={film.id}
                onClick={() => (canResume ? resume(film) : open(film))}
              >
                {copy}
              </button>
            ) : (
              <article className="vx-continue" key={film.id}>
                <button className="history-open" onClick={() => open(film)}>
                  {copy}
                </button>
                <div className="history-actions">
                  {canResume && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Icon name="play" size={13} />}
                      onClick={() => resume(film)}
                    >
                      继续播放
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => showVisits(film)}
                  >
                    播放记录
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {visits && <Visits film={visits} close={() => showVisits(undefined)} />}
      {!enter && !!total && total > 48 && (
        <Pagination entity="film" page={page} total={total} setPage={setPage} />
      )}
    </section>
  );
}
export function DiscoverDetail({
  view,
  back,
  children,
  ...browse
}: Browse & { view: DiscoverView; back: () => void; children: ReactNode }) {
  return (
    <div className="discover-detail">
      <Button
        className="discover-back"
        variant="ghost"
        size="sm"
        icon={<Icon name="arrow" size={16} />}
        onClick={back}
      >
        返回
      </Button>
      {view === "daily" ? (
        <Daily {...browse} />
      ) : view === "history" ? (
        <History {...browse} />
      ) : (
        children
      )}
    </div>
  );
}
export function DiscoverPage({
  films,
  enter,
  recentFeed,
  hasDraw,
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
  enter: (view: DiscoverView) => void;
  recentFeed: Feed;
  hasDraw: boolean;
  recentFranchise: DataFeed<Schemas["RecentFranchise"]>;
  favoriteActors: DataFeed<Schemas["PersonPage"]>;
  facts: DataFeed<Schemas["BrowseFacts"]>;
  explore: OpenLibraryScope;
  resume: (film: Film) => void;
  open: (film: Film) => void;
  openLibrary: () => void;
  card: (film: Film) => ReactNode;
}) {
  const series = recentFranchise.data?.record;
  const actors = favoriteActors.data?.items ?? [];
  return (
    <div className="discover-layout">
      <div className="discover-main">
        <Daily open={open} card={card} enter={() => enter("daily")} />
        <section className="vx-discover-shelf" aria-label="最近添加">
          <ShelfHeader title="最近添加" action="进入片库" go={openLibrary} />
          {recentFeed.error || !films.length ? (
            <DrawerState
              feed={recentFeed}
              empty="片库里还没有影片，请先在管理端添加影片"
            />
          ) : (
            <div className="vx-film-grid">{films.slice(0, 5).map(card)}</div>
          )}
        </section>
        <section
          className="vx-discover-shelf discover-draw"
          aria-label="随便看看"
        >
          <span className="discover-draw-mark">
            <Icon name="refresh" size={22} />
          </span>
          <SectionHeader
            title={
              <button
                data-discover-link="随便看看"
                onClick={() => enter("random")}
              >
                随便看看
              </button>
            }
            description={
              hasDraw ? "上次的选片结果已保留" : "从片库随机选 1、10 或 20 部"
            }
            action={
              <Button
                size="sm"
                variant="primary"
                data-discover-link="draw"
                iconRight={<Icon name="arrowRight" size={15} />}
                onClick={() => enter("random")}
              >
                {hasDraw ? "继续查看" : "去选片"}
              </Button>
            }
          />
        </section>
        <History
          open={open}
          resume={resume}
          openLibrary={openLibrary}
          enter={() => enter("history")}
        />
      </div>
      <aside className="discover-aside" aria-label="个人片库">
        <section className="discover-side-card">
          <h2>
            <Icon name="layers" size={14} /> 接着看一个系列
          </h2>
          {series ? (
            <button
              className="discover-series"
              data-library-origin={`series:${series.id}`}
              onClick={(event) =>
                explore(series.name, "series", series.id, event.currentTarget)
              }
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
                  data-library-origin={`actor:${actor.id}`}
                  onClick={(event) =>
                    explore(
                      actor.fullName,
                      "actor",
                      actor.id,
                      event.currentTarget,
                    )
                  }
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
        </section>
      </aside>
    </div>
  );
}
