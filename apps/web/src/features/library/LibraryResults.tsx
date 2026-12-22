import "./library.css";
import { SpecialCards } from "./Specials";
import type { ReactNode } from "react";
import type { Schemas } from "@video-x/sdk-ts";

import { Icon } from "../../shared/Icon";
import { Art } from "../../shared/Art";
import {
  libraryEntityLabels,
  type LibraryEntity,
  type OpenLibraryScope,
} from "./libraryModel";
function pageWindow(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const values = new Set(
    [1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages),
  );
  const sorted = [...values].sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1]! > 1) out.push("…");
    out.push(value);
  });
  return out;
}

export function Pagination({
  entity,
  page,
  total,
  setPage,
}: {
  entity: LibraryEntity | "collection";
  page: number;
  total: number;
  setPage: (n: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / 48));
  const unit =
    entity === "film"
      ? "部影片"
      : entity === "actor"
        ? "位演员"
        : entity === "collection"
          ? "个收藏夹"
          : entity === "special"
            ? "个特辑"
            : "个系列";
  const go = (n: number) => {
    if (n < 1 || n > pages || n === page) return;
    setPage(n);
    document.querySelector(".vx-main")?.scrollTo({ top: 0 });
  };
  return (
    <nav className="vx-pagination" aria-label="分页">
      <span className="vx-page-summary">
        第 {page} / {pages} 页 · 共 {total} {unit}
      </span>
      <div className="vx-page-controls">
        <button
          className="vx-page-arrow"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
          aria-label="上一页"
        >
          ‹
        </button>
        {pageWindow(page, pages).map((item, index) =>
          item === "…" ? (
            <span className="vx-page-gap" key={"gap" + index}>
              …
            </span>
          ) : (
            <button
              key={item}
              aria-current={item === page ? "page" : undefined}
              onClick={() => go(item)}
            >
              {item}
            </button>
          ),
        )}
        <button
          className="vx-page-arrow"
          disabled={page >= pages}
          onClick={() => go(page + 1)}
          aria-label="下一页"
        >
          ›
        </button>
      </div>
    </nav>
  );
}

export function LibraryResults({
  entity,
  films,
  visiblePeople,
  visibleSeries,
  specials,
  renderFilm,
  explore,
  resetFilters,
  page,
  total,
  setPage,
  filtered,
  emptyTitle,
  pending,
  error,
  retry,
}: {
  entity: LibraryEntity;
  films: Schemas["Media"][];
  visiblePeople: Schemas["Person"][];
  visibleSeries: Schemas["Franchise"][];
  specials: Schemas["Special"][];
  renderFilm: (film: Schemas["Media"]) => ReactNode;
  explore: OpenLibraryScope;
  resetFilters: () => void;
  page: number;
  total?: number;
  setPage: (n: number) => void;
  filtered: boolean;
  emptyTitle?: string;
  pending: boolean;
  error: Error | null;
  retry: () => void;
}) {
  const label = libraryEntityLabels[entity];
  if (pending)
    return (
      <div className="vx-empty" role="status">
        正在读取{label}…
      </div>
    );
  if (error)
    return (
      <div className="vx-empty" role="alert">
        <h3>{label}加载失败</h3>
        <p>{error.message}</p>
        <button onClick={retry}>重新加载</button>
      </div>
    );
  const empty =
    entity === "film"
      ? !films.length
      : entity === "actor"
        ? !visiblePeople.length
        : entity === "special"
          ? !specials.length
          : !visibleSeries.length;
  if (empty)
    return (
      <div className="vx-empty">
        <Icon name={filtered ? "search" : "grid"} size={28} />
        <h3>
          {filtered ? "没有符合条件的" + label : (emptyTitle ?? "暂无" + label)}
        </h3>
        {filtered && <button onClick={resetFilters}>清除搜索与筛选</button>}
      </div>
    );
  return (
    <>
      {entity === "film" ? (
        <div className="vx-film-grid">{films.map(renderFilm)}</div>
      ) : entity === "actor" ? (
        <div className="vx-people-grid">
          {visiblePeople.map((p) => (
            <button
              className="vx-person"
              key={p.id}
              data-library-origin={`actor:${p.id}`}
              onClick={(event) =>
                explore(p.fullName, "actor", p.id, event.currentTarget)
              }
            >
              <div className="vx-person-portrait">
                <Art id={p.portraitId} alt="" fallback="user" />
              </div>
              <h3>{p.fullName}</h3>
              <span>{p.workCount} 部作品</span>
            </button>
          ))}
        </div>
      ) : entity === "special" ? (
        <SpecialCards items={specials} explore={explore} />
      ) : (
        <div className="vx-series-grid">
          {visibleSeries.map((s) => {
            const ids = Array.from(
              new Set([s.coverId, ...(s.coverIds ?? [])].filter(Boolean)),
            ).slice(0, 3);
            return (
              <button
                className="vx-series"
                key={s.id}
                title={s.name}
                data-library-origin={`series:${s.id}`}
                onClick={(event) =>
                  explore(s.name, "series", s.id, event.currentTarget)
                }
              >
                <div className="vx-series-art" data-layers={ids.length || 1}>
                  {(ids.length ? ids : [null]).map((id) => (
                    <span className="vx-series-layer" key={id ?? "empty"}>
                      <Art id={id ?? undefined} alt="" />
                    </span>
                  ))}
                </div>
                <h3>{s.name}</h3>
                <span>{s.workCount} 部馆藏</span>
              </button>
            );
          })}
        </div>
      )}
      {(total ?? 0) > 48 && (
        <Pagination
          entity={entity}
          page={page}
          total={total ?? 0}
          setPage={setPage}
        />
      )}
    </>
  );
}
