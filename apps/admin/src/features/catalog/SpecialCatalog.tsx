import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Empty,
  Icon,
  MediaArtwork,
  PageHeader,
  PageLayout,
  Pagination,
  SearchField,
  Select,
  Skeleton,
  Tag,
} from "@video-x/glass-ui";
import { openDraft, openFilm } from "../../app/AdminRoute";
import { categoryOptions } from "./CatalogFilters";
import { SpecialEditor } from "./SpecialEditor";
import "./record-catalog.css";
import "./special-catalog.css";

type Props = { id: string; categories: Schemas["Category"][] };
const pageSize = 24;
function Retry({ message, retry }: { message: string; retry: () => void }) {
  return (
    <Alert tone="danger" action={<Button onClick={retry}>重试</Button>}>
      {message}
    </Alert>
  );
}

export function SpecialCatalog(props: Props) {
  return props.id ? (
    <Directory {...props} />
  ) : (
    <SpecialList categories={props.categories} />
  );
}

function SpecialList({ categories }: Pick<Props, "categories">) {
  const saved = history.state?.specialList;
  const [q, setQ] = useState<string>(saved?.q ?? "");
  const [categoryId, setCategory] = useState<string>(saved?.categoryId ?? "");
  const [page, setPage] = useState<number>(saved?.page ?? 1);
  const query = {
    page,
    pageSize,
    q: q.trim() || undefined,
    categoryId: categoryId || undefined,
  };
  const { data, error, refetch } = useQuery({
    queryKey: ["special-list", query],
    queryFn: ({ signal }) =>
      unwrap(api.GET("/api/manage/specials", { params: { query }, signal })),
    staleTime: 0,
  });
  useEffect(() => {
    if (!data) return;
    if (page > 1 && !data.items.length)
      setPage(Math.max(1, Math.ceil(data.total / pageSize)));
    const last = history.state?.specialList;
    if (last?.focus) {
      document
        .getElementById("special-" + last.focus)
        ?.focus({ preventScroll: true });
      window.scrollTo(0, last.scroll);
      history.replaceState(
        { ...history.state, specialList: { ...last, focus: null } },
        "",
      );
    }
  }, [data, page]);
  const filtered = !!(q || categoryId);
  function select(id: string) {
    history.replaceState(
      {
        ...history.state,
        specialList: { q, categoryId, page, focus: id, scroll: window.scrollY },
      },
      "",
    );
    history.pushState({ fromSpecialList: true }, "", "#specials/" + id);
    window.dispatchEvent(new Event("hashchange"));
  }
  return (
    <section className="catalog-index media-catalog">
      <PageLayout
        header={
          <PageHeader
            title="特辑管理"
            description={data && data.total + " 个特辑"}
          />
        }
        filters={
          <div className="special-filters glass-ui-controls">
            <SearchField
              label="搜索特辑"
              placeholder="搜索特辑名称或简介"
              value={q}
              onValueChange={(v) => {
                setQ(v);
                setPage(1);
              }}
            />
            <Select
              label="筛选主分类"
              options={categoryOptions(categories)}
              value={categoryId}
              onValueChange={(v) => {
                setCategory(v);
                setPage(1);
              }}
            />
          </div>
        }
      >
        {error ? (
          <Retry message={error.message} retry={() => void refetch()} />
        ) : !data ? (
          <Skeleton rows={5} label="正在读取特辑" />
        ) : !data.items.length ? (
          <Empty
            title={filtered ? "没有匹配的特辑" : "还没有特辑"}
            description={
              !filtered
                ? "在录入工作台勾选草稿，从「更多 → 加入特辑」新建。"
                : undefined
            }
            action={
              filtered ? (
                <Button
                  onClick={() => {
                    setQ("");
                    setCategory("");
                    setPage(1);
                  }}
                >
                  清除筛选
                </Button>
              ) : (
                <Button href="#ingest/drafts">前往草稿列表</Button>
              )
            }
          />
        ) : (
          <>
            <div className="record-grid series-grid special-grid">
              {data.items.map((s) => (
                <a
                  key={s.id}
                  href={"#specials/" + s.id}
                  id={"special-" + s.id}
                  title={s.title}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                      return;
                    e.preventDefault();
                    select(s.id);
                  }}
                >
                  <div className="record-art">
                    <MediaArtwork
                      src={s.coverId ? "/api/art/" + s.coverId : undefined}
                      alt=""
                    />
                  </div>
                  <div className="record-caption">
                    <h3>{s.title}</h3>
                    <p>
                      <span>{s.categoryName}</span>
                      <span>
                        {s.workCount} 部
                        {(s.draftCount ?? 0) > 0
                          ? " · 待发布 " + s.draftCount
                          : ""}
                      </span>
                    </p>
                  </div>
                </a>
              ))}
            </div>
            {data.total > pageSize && (
              <Pagination
                page={page}
                total={data.total}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </PageLayout>
    </section>
  );
}

function Directory({ id, categories }: Props) {
  const [dialog, setDialog] = useState<{
    data: Schemas["SpecialManagement"];
    sort: boolean;
  }>();
  const { data, error, refetch } = useQuery({
    queryKey: ["special-management", id],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/manage/specials/{id}", {
          params: { path: { id } },
          signal,
        }),
      ),
    staleTime: 0,
  });
  const back = (
    <Button
      variant="link"
      icon={<Icon name="arrow" size={15} />}
      onClick={() => {
        if (history.state?.fromSpecialList) history.back();
        else location.hash = "specials";
      }}
    >
      特辑管理
    </Button>
  );
  const focus = history.state?.specialMember;
  useEffect(() => {
    if (!data || !focus) return;
    document.getElementById("work-" + focus.id)?.focus({ preventScroll: true });
    window.scrollTo(0, focus.scroll);
    history.replaceState({ ...history.state, specialMember: null }, "");
  }, [data, focus]);
  if (!data)
    return (
      <>
        {back}
        {error ? (
          <Retry message={error.message} retry={() => void refetch()} />
        ) : (
          <Skeleton rows={4} label="正在读取特辑" />
        )}
      </>
    );
  const { record: s, works } = data;
  return (
    <section className="special-management">
      {back}
      <header className="special-overview">
        <div className="special-art">
          <MediaArtwork
            src={s.coverId ? "/api/art/" + s.coverId : undefined}
            alt="特辑封面"
          />
        </div>
        <div>
          <h1>{s.title}</h1>
          <p>
            {s.categoryName} · 已发布 {s.workCount} 部 · 待发布{" "}
            {s.draftCount ?? 0} 部
          </p>
          {s.description && <p>{s.description}</p>}
        </div>
        <Button
          icon={<Icon name="edit" size={15} />}
          onClick={() => setDialog({ data, sort: false })}
        >
          编辑特辑
        </Button>
      </header>
      <div className="special-work-header">
        <h2>
          特辑作品 <small>{works.length} 部</small>
        </h2>
        {works.length > 1 && (
          <Button
            icon={<Icon name="sort" size={16} />}
            onClick={() => setDialog({ data, sort: true })}
          >
            调整排序
          </Button>
        )}
      </div>
      {error && <Retry message={error.message} retry={() => void refetch()} />}
      {!works.length ? (
        <Empty title="暂无作品" description="从草稿列表将作品加入此特辑。" />
      ) : (
        <ol className="special-works">
          {works.map((w, index) => (
            <li key={w.id}>
              <span>{index + 1}</span>
              <div className="special-art">
                {w.covers[0] ? (
                  <MediaArtwork src={"/api/art/" + w.covers[0]} alt="" />
                ) : (
                  <Icon name="film" size={20} />
                )}
              </div>
              <div>
                <strong>{w.title || "未命名作品"}</strong>
                {w.episodeCount > 0 && <small>{w.episodeCount} 集</small>}
              </div>
              <Tag tone={w.draft ? "warning" : "success"}>
                {w.draft ? "待发布" : "已发布"}
              </Tag>
              <Button
                id={"work-" + w.id}
                variant="link"
                aria-label={
                  (w.draft ? "编辑草稿" : "编辑作品") + " · " + w.title
                }
                onClick={() => {
                  history.replaceState(
                    {
                      ...history.state,
                      specialMember: { id: w.id, scroll: window.scrollY },
                    },
                    "",
                  );
                  if (w.draft) openDraft(w.editorId);
                  else openFilm(w.editorId);
                }}
              >
                {w.draft ? "编辑草稿" : "编辑作品"}
              </Button>
            </li>
          ))}
        </ol>
      )}
      {dialog && (
        <SpecialEditor
          {...dialog}
          categories={categories}
          close={() => setDialog(undefined)}
        />
      )}
    </section>
  );
}
