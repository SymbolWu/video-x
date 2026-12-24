import "./library.css";
import { SpecialCards } from "./Specials";
import type { ReactNode } from "react";
import type { Schemas } from "@video-x/sdk-ts";

import { Button, Empty, Icon, Pagination, Spinner } from "@video-x/glass-ui";
import { Art } from "../../shared/Art";
import {
  libraryEntityLabels,
  type LibraryEntity,
  type OpenLibraryScope,
} from "./libraryModel";

export function LibraryPagination({
  page,
  pageSize,
  total,
  setPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  setPage: (n: number) => void;
}) {
  if (total <= pageSize) return null;
  return (
    <div className="vx-pagination">
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(next) => {
          if (next === page) return;
          setPage(next);
          document.querySelector(".vx-main")?.scrollTo({ top: 0 });
        }}
      />
    </div>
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
      <Empty
        variant="page"
        icon={null}
        title={<Spinner label={`正在读取${label}…`} />}
      />
    );
  if (error)
    return (
      <Empty
        variant="page"
        icon={null}
        role="alert"
        title={label + "加载失败"}
        description={error.message}
        action={<Button onClick={retry}>重新加载</Button>}
      />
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
      <Empty
        variant="page"
        icon={<Icon name={filtered ? "search" : "grid"} size={28} />}
        title={
          filtered ? "没有符合条件的" + label : (emptyTitle ?? "暂无" + label)
        }
        action={
          filtered && <Button onClick={resetFilters}>清除搜索与筛选</Button>
        }
      />
    );
  return (
    <>
      {entity === "film" ? (
        <div className="vx-film-grid">{films.map(renderFilm)}</div>
      ) : entity === "actor" ? (
        <div className="vx-people-grid">
          {visiblePeople.map((p) => (
            <button
              className="vx-plain-button vx-person"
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
                className="vx-plain-button vx-series"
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
      <LibraryPagination
        pageSize={48}
        page={page}
        total={total ?? 0}
        setPage={setPage}
      />
    </>
  );
}
