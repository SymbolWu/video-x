import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Empty,
  PageHeader,
  PageLayout,
  Icon,
  SearchField as CatalogSearch,
  Select as CatalogSelect,
  Spinner,
} from "@video-x/glass-ui";
import { CatalogTable, FilmCards } from "./CatalogTable";
import { MediaCatalogDisplay, type FilmView } from "./MediaCatalogFilters";
import { ActorGrid } from "./ActorCatalog";
import {
  ActorFilterMenu,
  ActorFilterSummary,
  actorFilterQuery,
  emptyActorFilters,
  type ActorFilters,
} from "./ActorFilters";
import { categoryOptions } from "./CatalogFilters";
import { FilmFilterMenu, FilterSummary } from "./WorkFilters";
import { emptyFilters, filmFilterQuery, type FilmFilters } from "./filmFilters";
import { CatalogDetail } from "./CatalogDetail";
import {
  CollectionGrid,
  CollectionEditor,
} from "../collections/CollectionsPage";
import { SeriesGrid } from "./RecordCatalog";
import { MediaCatalogPagination } from "./MediaCatalogPagination";
import { ProfileEditor } from "./ProfileEditor";
import { labels } from "../../app/AdminShell";
import { openFilm } from "../../app/AdminRoute";
import "./catalog-table.css";
import "./record-catalog.css";
type CatalogKind = "media" | "people" | "franchises" | "collections";

export function CatalogPage({
  kind,
  detailId,
  categories,
}: {
  kind: CatalogKind;
  detailId: string;
  categories: Schemas["Category"][];
}) {
  const saved = useRef(
    history.state?.catalog?.kind === kind ? history.state.catalog : undefined,
  ).current;

  const [q, setQ] = useState<string>(saved?.q ?? ""),
    [searchInput, setSearchInput] = useState<string>(saved?.q ?? ""),
    [pageSize, setPageSize] = useState<number>(saved?.pageSize ?? 24),
    [filmView, setFilmView] = useState<FilmView>(
      saved?.filmView === "table" ? "table" : "backdrop",
    ),
    [categoryId, setCategory] = useState<string>(
      kind === "franchises" ? (saved?.categoryId ?? "") : "",
    ),
    [actorFilters, setActorFilters] = useState<ActorFilters>({
      categoryId: saved?.actorFilters?.categoryId ?? saved?.categoryId ?? "",
      favorite: saved?.actorFilters?.favorite ?? "",
      gender: saved?.actorFilters?.gender ?? "female",
    }),
    [filmFilters, setFilmFilters] = useState<FilmFilters>({
      ...emptyFilters,
      categoryId: saved?.categoryId ?? "",
      ...saved?.filmFilters,
    }),
    [sort, setSort] = useState<"createdAt" | "year" | "count">(
      kind === "media"
        ? saved?.sort === "year"
          ? "year"
          : "createdAt"
        : kind === "people" || kind === "franchises"
          ? saved?.sort === "createdAt"
            ? "createdAt"
            : "count"
          : kind === "collections" && saved?.sort === "count"
            ? "count"
            : "createdAt",
    ),
    [direction, setDirection] = useState<"asc" | "desc">(
      saved?.direction ?? "desc",
    ),
    [page, setPage] = useState<number>(saved?.page ?? 1),
    [create, setCreate] = useState(false);

  const listOrigin = useRef<{ id: string; scroll: number } | null>(
    kind === "media"
      ? (history.state?.filmOrigin ?? null)
      : (saved?.origin ?? null),
  );
  useEffect(() => {
    history.replaceState(
      {
        ...history.state,
        catalog: {
          kind,
          q,
          categoryId,
          page,
          pageSize,
          sort,
          direction,
          filmView,
          filmFilters,
          actorFilters,
          origin: detailId ? listOrigin.current : undefined,
        },
      },
      "",
    );
  }, [
    detailId,
    kind,
    q,
    categoryId,
    page,
    pageSize,
    sort,
    direction,
    filmView,
    filmFilters,
    actorFilters,
  ]);
  function rememberRecord(id: string) {
    listOrigin.current = { id, scroll: window.scrollY };
  }
  function editListedFilm(id: string) {
    history.replaceState(
      { ...history.state, filmOrigin: { id, scroll: window.scrollY } },
      "",
    );
    openFilm(id);
  }
  const params = {
    q: q || undefined,
    categoryId: categoryId || undefined,
    sort,
    direction,
    page,
    pageSize,
  };
  const list = useQuery({
    queryKey: [
      "list",
      kind,
      params,
      kind === "media" ? filmFilters : kind === "people" ? actorFilters : null,
    ],
    enabled: !detailId,
    queryFn: async () => {
      if (kind === "media")
        return {
          type: "media" as const,
          ...(await unwrap(
            api.GET("/api/manage/media", {
              params: {
                query: {
                  ...params,
                  sort: sort === "year" ? "year" : "createdAt",
                  ...filmFilterQuery(filmFilters),
                },
              },
            }),
          )),
        };
      if (kind === "people")
        return {
          type: "people" as const,
          ...(await unwrap(
            api.GET("/api/people", {
              params: {
                query: {
                  ...params,
                  sort: sort === "createdAt" ? "createdAt" : "count",
                  ...actorFilterQuery(actorFilters),
                },
              },
            }),
          )),
        };
      if (kind === "franchises")
        return {
          type: "franchises" as const,
          ...(await unwrap(
            api.GET("/api/franchises", {
              params: {
                query: {
                  ...params,
                  sort: sort === "createdAt" ? "createdAt" : "count",
                },
              },
            }),
          )),
        };
      return {
        type: "collections" as const,
        ...(await unwrap(
          api.GET("/api/manage/collections", {
            params: {
              query: {
                q: params.q,
                page,
                pageSize,
                direction,
                sort: sort === "count" ? "count" : "createdAt",
              },
            },
          }),
        )),
      };
    },
  });
  useEffect(() => {
    if (!detailId && list.data?.type === "collections") {
      const lastPage = Math.max(1, Math.ceil(list.data.total / pageSize));
      if (page > lastPage) setPage(lastPage);
    }
  }, [detailId, list.data, page, pageSize]);
  useLayoutEffect(() => {
    if (detailId || !list.data || !listOrigin.current) return;
    const { id, scroll } = listOrigin.current;
    listOrigin.current = null;
    if (history.state?.filmOrigin) {
      const state = { ...history.state };
      delete state.filmOrigin;
      history.replaceState(state, "");
    }
    window.scrollTo(0, scroll);
    document.getElementById("catalog-" + id)?.focus({ preventScroll: true });
  }, [detailId, list.data]);

  const isSeries = kind === "franchises";
  function changePage(next: number) {
    setPage(next);
    window.scrollTo({ top: 0 });
  }
  const pageSizeProps = {
    label: "每页条数",
    value: String(pageSize),
    onValueChange(value: string) {
      setPageSize(Number(value));
      changePage(1);
    },
    options: [24, 50, 100].map((n) => ({
      value: String(n),
      label: n + " 条 / 页",
    })),
  };
  function submitSearch(value: string) {
    setQ(value.trim());
    setPage(1);
  }
  const searchProps = {
    label: "搜索资料",
    maxLength: 120,
    value: searchInput,
    onValueChange(value: string) {
      setSearchInput(value);
      if (!value) submitSearch("");
    },
  };

  if (
    detailId &&
    (kind === "people" || kind === "franchises" || kind === "collections")
  ) {
    return (
      <CatalogDetail
        key={detailId}
        kind={kind}
        id={detailId}
        categories={categories}
        editFilm={editListedFilm}
      />
    );
  }
  const folders = kind === "collections";
  const actors = kind === "people";
  const films = kind === "media";
  const noun = films ? "影片" : labels[kind];
  const unit = actors ? "人" : films ? "部" : "个";
  const data = list.data?.type === kind ? list.data : undefined;
  const hasFilters = Boolean(
    categoryId ||
      (actors && Object.values(actorFilters).some(Boolean)) ||
      (films && Object.values(filmFilters).some(Boolean)),
  );
  const filtered = Boolean(q || hasFilters);
  function clearFilters() {
    setCategory("");
    if (actors) setActorFilters(emptyActorFilters);
    if (films) setFilmFilters(emptyFilters);
    setPage(1);
  }
  function clearSearchAndFilters() {
    setSearchInput("");
    setQ("");
    clearFilters();
  }
  const filterProps = {
    filters: filmFilters,
    categories,
    apply(value: FilmFilters) {
      setFilmFilters(value);
      setPage(1);
    },
  };
  const actorProps = {
    filters: actorFilters,
    categories,
    apply(value: ActorFilters) {
      setActorFilters(value);
      setPage(1);
    },
  };
  const toolbar = (
    <div
      className="media-catalog-tools glass-ui-controls"
      data-kind={kind}
      role="group"
      aria-label={folders ? "搜索与排序" : "搜索与筛选"}
    >
      {actors && <ActorFilterSummary {...actorProps} />}
      <div
        className="media-search-filters"
        role="group"
        aria-label={noun + (folders ? "搜索" : "筛选条件")}
      >
        <CatalogSearch
          {...searchProps}
          placeholder={
            actors
              ? "搜索常用名或详细名称"
              : isSeries
                ? "搜索系列名称或说明"
                : folders
                  ? "搜索收藏夹名称或说明"
                  : "搜索片名、编号或演员"
          }
          submitLabel="搜索"
          clearLabel="清除搜索"
          onSearch={submitSearch}
        />
        {films ? (
          <FilmFilterMenu {...filterProps} scope={{ q: params.q }} />
        ) : actors ? (
          <ActorFilterMenu {...actorProps} q={params.q} />
        ) : (
          isSeries && (
            <>
              <div className="media-filter-fields" data-kind={kind}>
                <CatalogSelect
                  variant="simple"
                  label="分类"
                  value={categoryId}
                  onValueChange={(value) => {
                    setCategory(value);
                    setPage(1);
                  }}
                  options={categoryOptions(categories)}
                />
              </div>
              <Button
                variant="ghost"
                disabled={!hasFilters}
                onClick={clearFilters}
              >
                清除筛选
              </Button>
            </>
          )
        )}
      </div>
      <MediaCatalogDisplay
        order={{ sort, direction }}
        apply={(next) => {
          setSort(next.sort);
          setDirection(next.direction);
          setPage(1);
        }}
        kind={kind}
        filmView={
          films ? { value: filmView, onChange: setFilmView } : undefined
        }
      />
    </div>
  );
  function renderResults() {
    if (list.isPending)
      return actors ? (
        <ActorGrid remember={rememberRecord} />
      ) : isSeries ? (
        <SeriesGrid remember={rememberRecord} />
      ) : folders ? (
        <CollectionGrid remember={rememberRecord} />
      ) : (
        <Spinner label="正在读取资料…" />
      );
    if (!data) return null;
    if (!data.items.length) {
      return (
        <Empty
          title={
            filtered
              ? films
                ? "暂时没有符合条件的资料"
                : "没有符合条件的" + noun
              : folders
                ? "还没有收藏夹"
                : "暂无" + noun + "资料"
          }
          action={
            filtered && (
              <Button variant="ghost" onClick={clearSearchAndFilters}>
                {folders ? "清除关键词" : "清除搜索与筛选"}
              </Button>
            )
          }
        />
      );
    }
    if (data.type === "collections")
      return <CollectionGrid records={data.items} remember={rememberRecord} />;
    if (data.type === "people")
      return <ActorGrid actors={data.items} remember={rememberRecord} />;
    if (data.type === "franchises")
      return <SeriesGrid records={data.items} remember={rememberRecord} />;
    return filmView === "backdrop" ? (
      <FilmCards films={data.items} edit={editListedFilm} />
    ) : (
      <CatalogTable rows={data} edit={editListedFilm} />
    );
  }
  return (
    <section className="catalog-index media-catalog">
      <PageLayout
        header={
          <PageHeader
            title={labels[kind]}
            description={data && `${data.total} ${unit}`}
            actions={
              !films && (
                <Button
                  variant="primary"
                  icon={<Icon name="plus" size={16} />}
                  onClick={() => setCreate(true)}
                >
                  {folders ? "新建" : "新增"}
                  {noun}
                </Button>
              )
            }
          />
        }
        filters={toolbar}
      >
        <div className="media-catalog-results">
          {films && <FilterSummary {...filterProps} />}
          {list.error && (
            <Alert
              tone="danger"
              title={noun + "资料读取失败"}
              action={
                <Button
                  onClick={() => void list.refetch()}
                  loading={list.isFetching}
                >
                  重试
                </Button>
              }
            >
              {list.error.message}
            </Alert>
          )}
          {renderResults()}
          {data && data.total > 0 && (
            <MediaCatalogPagination
              label={noun + "分页"}
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPageChange={changePage}
              pageSizeProps={pageSizeProps}
            />
          )}
        </div>
      </PageLayout>
      {folders && create && <CollectionEditor close={() => setCreate(false)} />}
      {!films && !folders && create && (
        <ProfileEditor
          kind={kind}
          selected={null}
          categories={categories}
          close={() => setCreate(false)}
        />
      )}
    </section>
  );
}
