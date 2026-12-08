import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { EmptyState, ErrorNotice, SearchField } from "@video-x/ui";
import { PublishedWorkspace } from "../film-editor/PublishedWorkspace";
import { StudioIcon } from "../../shared/StudioIcon";
import "./library-v2.css";

type Film = Schemas["ManagementMedia"];

function fileState(film: Film) {
  if (film.kind === "group") return { label: "分集容器", tone: "group" };
  if (!film.fileCount) return { label: "未绑定", tone: "muted" };
  if (film.needsFileCheck) return { label: "待检查", tone: "warning" };
  return { label: "正常", tone: "ready" };
}

function FilmRow({
  film,
  active,
  onSelect,
}: {
  film: Film;
  active: boolean;
  onSelect: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const art = film.posterId || film.backdropId;
  const state = fileState(film);
  return (
    <button
      type="button"
      className="v2-film-row"
      data-active={active || undefined}
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
    >
      <span className="v2-film-art">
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
      <span className="v2-film-copy">
        <strong>{film.title}</strong>
        <span>
          {film.identifier || "未编号"}
          {film.releaseYear ? ` · ${film.releaseYear}` : ""}
          {film.editionCount ? ` · ${film.editionCount} 版` : ""}
        </span>
      </span>
      <span className="v2-film-state" data-tone={state.tone}>
        {state.label}
      </span>
    </button>
  );
}

export function LibraryV2({
  categories,
}: {
  categories: Schemas["Category"][];
}) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string>();
  const list = useQuery({
    queryKey: ["library-v2", q],
    queryFn: () =>
      unwrap(
        api.GET("/api/manage/media", {
          params: {
            query: {
              q: q || undefined,
              pageSize: 80,
              sort: "createdAt",
              direction: "desc",
            },
          },
        }),
      ),
  });
  const films = list.data?.items ?? [];
  useEffect(() => {
    if (!selected && films.length) setSelected(films[0]?.id);
  }, [films, selected]);
  return (
    <div className="library-v2">
      <aside className="library-v2-list" aria-label="影片资料库 v2 列表">
        <header className="v2-list-head">
          <div className="v2-list-title">
            <span>LIBRARY / V2</span>
            <strong>
              影片资料 <small>{list.data?.total ?? "…"}</small>
            </strong>
          </div>
          <SearchField
            value={q}
            onValueChange={setQ}
            label="搜索影片"
            placeholder="片名、编号或演员"
          />
        </header>
        <div className="v2-list-scroll">
          {list.isPending ? (
            <p className="v2-list-note" role="status">
              正在读取影片…
            </p>
          ) : list.error ? (
            <ErrorNotice error={list.error} />
          ) : films.length === 0 ? (
            <EmptyState
              title="没有匹配的影片"
              description="换一个关键词，或回到影片资料库 v1 调整筛选。"
            />
          ) : (
            films.map((film) => (
              <FilmRow
                key={film.id}
                film={film}
                active={selected === film.id}
                onSelect={() => setSelected(film.id)}
              />
            ))
          )}
        </div>
        <footer className="v2-list-foot">
          <StudioIcon name="filmGrid" />
          {list.data ? `共 ${list.data.total} 部` : "读取中"}
        </footer>
      </aside>
      <section className="library-v2-detail" aria-label="影片详情 v2">
        {selected ? (
          <PublishedWorkspace
            key={selected}
            id={selected}
            variant="v2"
            categories={categories}
            back={() => setSelected(undefined)}
            navigation={{
              restoreVersions: false,
              inEpisode: false,
              openEpisode: (id) => setSelected(id),
              openIntake: () => undefined,
            }}
          />
        ) : (
          <div className="v2-detail-empty">
            <EmptyState
              icon={<StudioIcon name="filmGrid" />}
              title="选择一部影片"
              description="左侧列表直接打开资料，编辑、版本和文件都在同一个工作区完成。"
            />
          </div>
        )}
      </section>
    </div>
  );
}
