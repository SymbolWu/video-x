import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { ErrorNotice, Modal, Pager, SearchField, Select } from "@video-x/ui";
import { CatalogTable, FilmCards } from "./CatalogTable";
import {
  MediaCatalogFilters,
  MediaCatalogDisplay,
  type FilmView,
  type FilmFilters,
} from "./MediaCatalogFilters";
import {
  ActorGrid,
  ActorCatalogFilters,
  type ActorFilters,
} from "./ActorCatalog";
import { ActorDetail } from "./ActorDetail";
import { SeriesGrid, SeriesDetail } from "./RecordCatalog";
import { MediaCatalogPagination } from "./MediaCatalogPagination";
import { StudioCard } from "../../shared/StudioCard";
import { EntityEditor } from "./EntityEditor";
import { labels } from "../../app/AdminShell";
import { openFilm } from "../../app/AdminRoute";
import "./catalog-table.css";
import "./record-catalog.css";
type CatalogKind = "media" | "people" | "franchises" | "categories";

export function CatalogPage({
  kind,
  detailId,
  categories,
}: {
  kind: CatalogKind;
  detailId: string;
  categories: Schemas["Category"][];
}) {
  const client = useQueryClient();
  const saved = useRef(
    history.state?.catalog?.kind === kind ? history.state.catalog : undefined,
  ).current;

  const [q, setQ] = useState<string>(saved?.q ?? ""),
    [searchInput, setSearchInput] = useState<string>(saved?.q ?? ""),
    [pageSize, setPageSize] = useState<number>(saved?.pageSize ?? 24),
    [filmView, setFilmView] = useState<FilmView>(
      saved?.filmView === "table" ? "table" : "backdrop",
    ),
    [detailEditor, setDetailEditor] = useState<Schemas["Franchise"] | null>(
      null,
    ),
    [categoryId, setCategory] = useState<string>(saved?.categoryId ?? ""),
    [actorFilters, setActorFilters] = useState<ActorFilters>({
      favorite: saved?.actorFilters?.favorite ?? "",
      gender: saved?.actorFilters?.gender ?? "female",
    }),
    [filmFilters, setFilmFilters] = useState<FilmFilters>({
      resolution: saved?.filmFilters?.resolution ?? "",
      chineseSubtitles: saved?.filmFilters?.chineseSubtitles ?? "",
    }),
    [sort, setSort] = useState<"createdAt" | "name" | "year" | "count">(
      kind === "media"
        ? saved?.sort === "year"
          ? "year"
          : "createdAt"
        : kind === "people"
          ? saved?.sort === "createdAt"
            ? "createdAt"
            : "count"
          : (saved?.sort ?? (kind === "franchises" ? "count" : "createdAt")),
    ),
    [direction, setDirection] = useState<"asc" | "desc">(
      saved?.direction ?? "desc",
    ),
    [page, setPage] = useState<number>(saved?.page ?? 1),
    [create, setCreate] = useState(false),
    [error, setError] = useState("");

  useEffect(() => {
    if (!detailId)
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
  const listOrigin = useRef<{ id: string; scroll: number } | null>(
    kind === "media" ? (history.state?.filmOrigin ?? null) : null,
  );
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
    enabled:
      !detailId &&
      ["media", "people", "franchises", "categories"].includes(kind),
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
                  resolution: filmFilters.resolution || undefined,
                  chineseSubtitles: filmFilters.chineseSubtitles || undefined,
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
                  gender: actorFilters.gender || undefined,
                  favorite:
                    actorFilters.favorite === ""
                      ? undefined
                      : actorFilters.favorite === "true",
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
                  sort: sort === "year" ? "createdAt" : sort,
                },
              },
            }),
          )),
        };
      const items = await unwrap(api.GET("/api/categories"));
      return {
        type: "categories" as const,
        items,
        total: items.length,
        page: 1,
        pageSize: 100,
      };
    },
  });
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

  const [visibility, askVisibility] = useState<{
    c: Schemas["Category"];
    count: number;
  } | null>(null);
  async function checkVisibility(c: Schemas["Category"]) {
    try {
      const data = await unwrap(
        api.GET("/api/media", {
          params: {
            query: { categoryId: c.id, pageSize: 1, includeEpisodes: true },
          },
        }),
      );
      askVisibility({ c, count: data.total });
    } catch (e) {
      setError((e as Error).message);
    }
  }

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
      if (kind === "media" || kind === "people") changePage(1);
      else setPage(1);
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

  if (detailId && kind === "people") {
    return (
      <ActorDetail
        key={detailId}
        id={detailId}
        categories={categories}
        editFilm={editListedFilm}
      />
    );
  }
  if (detailId && isSeries) {
    return (
      <>
        <SeriesDetail
          key={detailId}
          id={detailId}
          edit={setDetailEditor}
          editFilm={editListedFilm}
        />
        {detailEditor && (
          <EntityEditor
            kind={kind}
            selected={detailEditor}
            categories={categories}
            close={() => setDetailEditor(null)}
          />
        )}
      </>
    );
  }
  if (kind === "media" || kind === "people") {
    const actors = kind === "people";
    const data = list.data?.type === kind ? list.data : undefined;
    const hasFilters = Boolean(
      categoryId ||
        (actors
          ? actorFilters.gender || actorFilters.favorite
          : filmFilters.resolution || filmFilters.chineseSubtitles),
    );
    const filtered = Boolean(q || hasFilters);
    function clearFilters() {
      setCategory("");
      if (actors) setActorFilters({ gender: "", favorite: "" });
      else setFilmFilters({ resolution: "", chineseSubtitles: "" });
      setPage(1);
    }
    function clearSearchAndFilters() {
      setSearchInput("");
      setQ("");
      clearFilters();
    }
    const toolbar = (
      <div
        className="media-catalog-tools glass-ui-controls"
        role="group"
        aria-label="搜索与筛选"
      >
        <div
          className="media-search-filters"
          role="group"
          aria-label={actors ? "演员筛选条件" : "影片筛选条件"}
        >
          <CatalogSearch
            {...searchProps}
            placeholder={
              actors ? "搜索常用名或详细名称" : "搜索片名、编号或演员"
            }
            submitLabel="搜索"
            clearLabel="清除搜索"
            onSearch={submitSearch}
          />
          <div className="media-filter-fields" data-kind={kind}>
            <CatalogSelect
              variant="simple"
              label="分类"
              value={categoryId}
              onValueChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
              options={[
                { value: "", label: "全部分类" },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            {actors ? (
              <ActorCatalogFilters
                filters={actorFilters}
                onFilters={(value) => {
                  setActorFilters(value);
                  setPage(1);
                }}
              />
            ) : (
              <MediaCatalogFilters
                filters={filmFilters}
                onFilters={(value) => {
                  setFilmFilters(value);
                  setPage(1);
                }}
              />
            )}
          </div>
          <Button variant="ghost" disabled={!hasFilters} onClick={clearFilters}>
            清除筛选
          </Button>
        </div>
        <MediaCatalogDisplay
          sort={sort === "name" ? "createdAt" : sort}
          direction={direction}
          onSort={(value) => {
            setSort(value);
            setPage(1);
          }}
          onDirection={(value) => {
            setDirection(value);
            setPage(1);
          }}
          kind={kind}
          filmView={
            actors ? undefined : { value: filmView, onChange: setFilmView }
          }
        />
      </div>
    );
    function renderResults() {
      if (list.isPending)
        return actors ? (
          <ActorGrid remember={rememberRecord} />
        ) : (
          <Spinner label="正在读取资料…" />
        );
      if (!data) return null;
      if (!data.items.length) {
        return (
          <Empty
            title={
              actors
                ? filtered
                  ? "没有符合条件的演员"
                  : "暂无演员资料"
                : filtered
                  ? "暂时没有符合条件的资料"
                  : "暂无影片资料"
            }
            action={
              filtered && (
                <Button variant="ghost" onClick={clearSearchAndFilters}>
                  清除搜索与筛选
                </Button>
              )
            }
          />
        );
      }
      if (data.type === "people")
        return <ActorGrid actors={data.items} remember={rememberRecord} />;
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
              description={data && `${data.total} ${actors ? "人" : "部"}`}
              actions={
                actors && (
                  <Button
                    variant="primary"
                    icon={<Icon name="plus" size={16} />}
                    onClick={() => setCreate(true)}
                  >
                    新增演员
                  </Button>
                )
              }
            />
          }
          filters={toolbar}
        >
          <div className="media-catalog-results">
            {list.error && (
              <Alert
                tone="danger"
                title={actors ? "演员资料读取失败" : "影片资料读取失败"}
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
                label={actors ? "演员分页" : "影片分页"}
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                onPageChange={changePage}
                pageSizeProps={pageSizeProps}
              />
            )}
          </div>
        </PageLayout>
        {actors && create && (
          <EntityEditor
            kind="people"
            selected={null}
            categories={categories}
            close={() => setCreate(false)}
          />
        )}
      </section>
    );
  }
  function renderRecordFilters() {
    return (
      <div className="catalog-options" id="catalog-options">
        <Select
          label="分类"
          value={categoryId}
          onValueChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          options={[
            { value: "", label: "全部分类" },
            ...categories.map((c) => ({
              value: c.id,
              label: c.name,
            })),
          ]}
        />
        <Select
          label="排序字段"
          value={sort}
          onValueChange={(value) => {
            setSort(value as typeof sort);
            setPage(1);
          }}
          options={[
            { value: "createdAt", label: "添加时间" },
            { value: "name", label: "名称" },
            { value: "count", label: "作品数量" },
          ]}
        />
        <button
          type="button"
          onClick={() => {
            setDirection(direction === "asc" ? "desc" : "asc");
            setPage(1);
          }}
        >
          {direction === "asc" ? "↑ 升序" : "↓ 降序"}
        </button>
      </div>
    );
  }
  const listContent = (
    <>
      <ErrorNotice error={error || list.error} />
      {list.isPending ? (
        <div className="empty">正在读取资料…</div>
      ) : list.data?.items.length === 0 ? (
        <div className="empty">暂时没有符合条件的资料</div>
      ) : list.data?.type === "franchises" ? (
        <SeriesGrid records={list.data.items} remember={rememberRecord} />
      ) : list.data?.type === "categories" ? (
        <div className="studio-cards">
          {list.data.items.map((c) => (
            <StudioCard
              key={c.id}
              title={c.name}
              subtitle={
                c.parentId
                  ? (categories.find((p) => p.id === c.parentId)?.name ??
                    "子分类")
                  : "顶级分类"
              }
              meta={c.isVisible ? "片库中显示" : "已隐藏"}
              action={c.isVisible ? "隐藏分类" : "显示分类"}
              open={() => void checkVisibility(c)}
            />
          ))}
        </div>
      ) : null}
      {list.data && isSeries && list.data.total > pageSize && (
        <div>
          <Pager {...list.data} onChange={changePage} />
        </div>
      )}
    </>
  );
  return (
    <>
      <div
        className={isSeries ? "catalog-index record-index" : "catalog-index"}
      >
        <div className="catalog-heading">
          <div>
            <h1>
              {isSeries ? "系列" : "分类维护"}
              {list.data && <small>{list.data.total} 项</small>}
            </h1>
          </div>
          <button
            className="primary"
            onClick={() => {
              setError("");
              setCreate(true);
            }}
          >
            ＋ 新增{isSeries ? "系列" : "分类"}
          </button>
        </div>
        {isSeries && (
          <div className="catalog-tools">
            <SearchField
              {...searchProps}
              className="catalog-search"
              placeholder="搜索系列名称或说明"
              onSubmit={submitSearch}
            />
            {renderRecordFilters()}
            {q && <span className="catalog-result">“{q}” 的结果</span>}
            <Select {...pageSizeProps} />
          </div>
        )}
        {listContent}
      </div>
      {visibility && (
        <Modal
          title={visibility.c.isVisible ? "隐藏分类" : "显示分类"}
          close={() => askVisibility(null)}
        >
          <p>
            「{visibility.c.name}」及其子分类当前有 {visibility.count} 部影片。
            {visibility.c.isVisible
              ? "隐藏后观看端分类栏会收起此项，影片仍可从片库访问。"
              : "显示后可在片库选择此分类。"}
          </p>
          <button onClick={() => askVisibility(null)}>取消</button>{" "}
          <button
            className="primary"
            onClick={async () => {
              try {
                const c = visibility.c;
                await unwrap(
                  api.PATCH("/api/categories/{id}/visibility", {
                    params: { path: { id: c.id } },
                    body: {
                      expectedRevision: c.revision,
                      isVisible: !c.isVisible,
                    },
                  }),
                );
                await client.invalidateQueries();
                askVisibility(null);
              } catch (e) {
                setError((e as Error).message);
                askVisibility(null);
              }
            }}
          >
            确认{visibility.c.isVisible ? "隐藏" : "显示"}
          </button>
        </Modal>
      )}
      {create && (
        <EntityEditor
          kind={kind}
          selected={null}
          categories={categories}
          close={() => setCreate(false)}
        />
      )}
    </>
  );
}
