import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { EmptyState, ErrorNotice, Pager, SearchField } from "@video-x/ui";
import { openFilmV2 } from "../../app/AdminRoute";
import { StudioIcon } from "../../shared/StudioIcon";
import "./library-v2.css";

type Film = Schemas["ManagementMedia"];

function stateOf(film: Film) {
  if (film.kind === "group") return { label: "分集容器", tone: "group" };
  if (!film.fileCount) return { label: "未绑定", tone: "muted" };
  if (film.needsFileCheck) return { label: "待检查", tone: "warning" };
  return { label: "正常", tone: "ready" };
}

function FilmThumb({ film }: { film: Film }) {
  const [failed, setFailed] = useState(false);
  const art = film.posterId || film.backdropId;
  return (
    <span className="v2-film-thumb">
      {art && !failed ? (
        <img
          src={"/api/art/" + art}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <StudioIcon name="film" />
      )}
    </span>
  );
}

export function LibraryV2() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(24);
  const list = useQuery({
    queryKey: ["library-v2", q, page, pageSize],
    queryFn: () =>
      unwrap(
        api.GET("/api/manage/media", {
          params: {
            query: {
              q: q || undefined,
              page,
              pageSize,
              sort: "createdAt",
              direction: "desc",
            },
          },
        }),
      ),
  });
  const films = list.data?.items ?? [];
  return (
    <div className="library-v2-page">
      <header className="v2-page-head">
        <div className="v2-page-title">
          <span>LIBRARY / V2</span>
          <h1>
            影片资料库 <small>{list.data?.total ?? "…"}</small>
          </h1>
        </div>
        <div className="v2-page-search">
          <SearchField
            value={q}
            onValueChange={(value) => {
              setQ(value);
              setPage(1);
            }}
            label="搜索影片"
            placeholder="片名、编号或演员"
          />
        </div>
      </header>
      {list.error ? (
        <ErrorNotice error={list.error} />
      ) : list.isPending ? (
        <p className="v2-page-note" role="status">
          正在读取影片…
        </p>
      ) : films.length === 0 ? (
        <EmptyState
          title="没有匹配的影片"
          description="换一个关键词，或回到影片资料库 v1 使用完整筛选。"
        />
      ) : (
        <>
          <div className="v2-table-shell">
            <table className="v2-film-table">
              <thead>
                <tr>
                  <th>影片</th>
                  <th>编号</th>
                  <th>分类</th>
                  <th>版本</th>
                  <th>文件</th>
                  <th>年份</th>
                </tr>
              </thead>
              <tbody>
                {films.map((film) => {
                  const state = stateOf(film);
                  return (
                    <tr key={film.id}>
                      <td>
                        <button
                          type="button"
                          className="v2-film-open"
                          onClick={() => openFilmV2(film.id)}
                        >
                          <FilmThumb film={film} />
                          <span className="v2-film-copy">
                            <strong>{film.title}</strong>
                            <span>
                              {film.identifier || "未编号"}
                              {film.actorNames.length
                                ? ` · ${film.actorNames.slice(0, 2).join("、")}`
                                : ""}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="v2-mono">{film.identifier || "—"}</td>
                      <td>{film.categoryName || "—"}</td>
                      <td>{film.editionCount}</td>
                      <td>
                        <span className="v2-state" data-tone={state.tone}>
                          {state.label}
                        </span>
                      </td>
                      <td className="v2-mono">{film.releaseYear ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <footer className="v2-page-foot">
            <span>
              第 {list.data?.page ?? 1} 页 · 每页{" "}
              {list.data?.pageSize ?? pageSize} 条
            </span>
            <Pager
              page={list.data?.page ?? page}
              total={list.data?.total ?? 0}
              pageSize={list.data?.pageSize ?? pageSize}
              onChange={setPage}
            />
          </footer>
        </>
      )}
    </div>
  );
}
