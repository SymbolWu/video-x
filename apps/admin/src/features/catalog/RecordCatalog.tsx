import { useFilmography } from "./useFilmography";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { ErrorNotice, Pager } from "@video-x/ui";
import { StudioIcon } from "../../shared/StudioIcon";

type Series = Schemas["Franchise"];

function Artwork({ item }: { item: Series }) {
  const images = item.coverIds?.length
    ? item.coverIds.slice(0, 3)
    : [item.coverId];
  return (
    <span className="record-art montage">
      {images.some(Boolean) ? (
        images.map(
          (id, i) =>
            id && (
              <img
                key={id + ":" + i}
                src={"/api/art/" + id}
                alt=""
                loading="lazy"
              />
            ),
        )
      ) : (
        <StudioIcon name="library" />
      )}
    </span>
  );
}

export function SeriesGrid({
  records,
  remember,
}: {
  records: Series[];
  remember: (id: string) => void;
}) {
  return (
    <div className="record-grid series-grid">
      {records.map((item) => {
        const name = item.name;
        return (
          <a
            key={item.id}
            id={"catalog-" + item.id}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)
                remember(item.id);
            }}
            className="series-tile"
            href={"#series/" + item.id}
            title={name}
          >
            <Artwork item={item} />
            <div className="record-caption">
              <h3>{name}</h3>
              <p>
                <span>{item.categoryName}</span>
                <span>{item.workCount} 部作品</span>
              </p>
            </div>
          </a>
        );
      })}
    </div>
  );
}

export function SeriesDetail({
  id,
  edit,
  editFilm,
}: {
  id: string;
  edit: (item: Series) => void;
  editFilm: (id: string) => void;
}) {
  const info = useQuery({
    queryKey: ["profile", "series", id],
    queryFn: () =>
      unwrap(api.GET("/api/franchises/{id}", { params: { path: { id } } })),
  });
  const {
    films,
    order: { direction },
    applyOrder,
    setPage,
  } = useFilmography("series", id);
  const facts = info.data,
    item = facts?.record;
  const years = [
    ...new Set([facts?.firstYear, facts?.lastYear].filter((v) => v != null)),
  ].join(" – ");
  return (
    <div className="record-page">
      <a className="record-back" href="#series">
        ← 返回系列列表
      </a>
      <ErrorNotice error={info.error || films.error} />
      {info.isPending && <p role="status">读取资料中…</p>}
      {item && (
        <section className="profile-intro">
          <Artwork item={item} />
          <div className="profile-info">
            <header>
              <h1>{item.name}</h1>
              <button onClick={() => edit(item)}>
                <StudioIcon name="edit" /> 编辑系列
              </button>
            </header>
            <dl>
              <div>
                <dt>分类</dt>
                <dd>{item.categoryName}</dd>
              </div>
              <div>
                <dt>馆藏作品年份</dt>
                <dd>{years || (item.workCount ? "年份未填" : "暂无作品")}</dd>
              </div>
            </dl>

            <p>
              <span>系列说明</span>
              {item.description || "未填写"}
            </p>

            {!!facts?.cast.length && (
              <p>
                <span>参演演员</span>
                {facts.cast.join("、")}
              </p>
            )}
          </div>
        </section>
      )}
      <section className="profile-works">
        <header>
          <h2>系列作品</h2>
          <small>{films.data ? films.data.total + " 部" : ""}</small>
          {(films.data?.total ?? 0) > 1 && (
            <button
              onClick={() =>
                applyOrder({
                  sort: "year",
                  direction: direction === "asc" ? "desc" : "asc",
                })
              }
            >
              发行年份 {direction === "asc" ? "↑" : "↓"}
            </button>
          )}
        </header>
        {films.isPending && <p role="status">读取作品中…</p>}
        {films.data &&
          (films.data.total ? (
            <div className="works-grid">
              {films.data.items.map((film) => (
                <button
                  key={film.id}
                  onClick={() => editFilm(film.id)}
                  title={"编辑 " + film.title}
                >
                  <span className="work-poster">
                    {film.posterId ? (
                      <img
                        src={"/api/art/" + film.posterId}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <StudioIcon name="film" />
                    )}
                  </span>
                  <strong>{film.title}</strong>
                  <small>
                    {[film.releaseYear, film.categoryName]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </button>
              ))}
            </div>
          ) : (
            <p className="empty">暂无关联作品</p>
          ))}
        {films.data && films.data.total > films.data.pageSize && (
          <Pager {...films.data} onChange={setPage} />
        )}
      </section>
    </div>
  );
}
