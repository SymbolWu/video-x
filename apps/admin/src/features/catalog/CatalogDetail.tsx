import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Descriptions,
  Empty,
  Icon,
  PageHeader,
  PageLayout,
  SectionHeader,
  SearchField,
  Skeleton,
  Tooltip,
} from "@video-x/glass-ui";
import { MediaCard } from "@video-x/glass-ui/v2";
import { FilmFilterMenu, FilterSummary } from "./WorkFilters";
import { emptyFilters } from "./filmFilters";
import { WorkSort } from "./WorkSort";
import { ActorPortrait, ProfileEditor } from "./ProfileEditor";
import { SeriesCover, RecordDescription } from "./RecordCatalog";
import {
  CollectionEditor,
  CollectionOverview,
} from "../collections/CollectionsPage";
import { MediaCatalogPagination } from "./MediaCatalogPagination";
import {
  useFilmography,
  workSortFields,
  type FilmographyKind,
} from "./useFilmography";
import "./catalog-detail.css";

const genders: Record<string, string> = {
  female: "女",
  male: "男",
  other: "其他",
};

function Profile({
  profile,
  edit,
}: {
  profile: Schemas["PersonProfile"] | Schemas["FranchiseProfile"];
  edit: () => void;
}) {
  const { record, firstYear, lastYear, cast } = profile;
  const actor = "fullName" in record;
  const noun = actor ? "演员" : "系列";
  const years = [
    ...new Set([firstYear, lastYear].filter((year) => year != null)),
  ].join("–");
  const facts = [
    {
      key: "count",
      label: (
        <>
          <Icon name="film" size={15} />
          馆藏作品
        </>
      ),
      value: record.workCount + " 部",
    },
    {
      key: "years",
      label: (
        <>
          <Icon name="calendar" size={15} />
          馆藏作品年份
        </>
      ),
      value: years || (record.workCount ? "年份未填" : "暂无作品"),
    },
  ];
  if (cast.length)
    facts.push({
      key: "cast",
      label: (
        <>
          <Icon name="users" size={15} />
          {actor ? "合作演员" : "参演演员"}
        </>
      ),
      value: cast.join("、"),
    });
  return (
    <section
      className="catalog-overview"
      data-series={!actor || undefined}
      aria-label={noun + "资料"}
    >
      {actor ? (
        <ActorPortrait id={record.portraitId} name={record.fullName} />
      ) : (
        <SeriesCover item={record} />
      )}
      <div className="catalog-profile-name">
        <small>
          {actor
            ? "演员 · " + (genders[record.gender] || "性别未填写")
            : "系列"}{" "}
          · {record.categoryName}
        </small>
        <PageHeader title={actor ? record.fullName : record.name} />
        {actor && (
          <div aria-label="详细名称">
            {record.detailedName || "详细名称未填写"}
          </div>
        )}
      </div>
      <Descriptions items={facts} />
      <Button
        variant="ghost"
        icon={<Icon name="edit" size={15} />}
        onClick={edit}
      >
        编辑{noun}
      </Button>
      {!actor && <RecordDescription noun="系列" text={record.description} />}
    </section>
  );
}

function Filmography({
  categories,
  kind,
  id,
  editFilm,
}: {
  kind: FilmographyKind;
  categories: Schemas["Category"][];
  id: string;
  editFilm: (id: string) => void;
}) {
  const title = {
    people: "参演作品",
    franchises: "系列作品",
    collections: "收藏夹影片",
  }[kind];
  const {
    films,
    order,
    defaultOrder,
    applyOrder,
    setPage,
    rememberPage,
    keyword,
    search,
    scope,
    filters,
    applyFilters,
  } = useFilmography(kind, id);
  const [text, setText] = useState(keyword);
  const filtered = Boolean(keyword) || Object.values(filters).some(Boolean);
  const filterProps = { categories, filters, apply: applyFilters };
  const total = films.data?.total;
  const page = films.isPlaceholderData ? undefined : films.data;
  return (
    <section className="catalog-works" aria-label={title}>
      <SectionHeader
        title={title}
        description={total !== undefined && total + " 部"}
        actions={
          <div className="work-tools">
            {kind !== "people" && (
              <SearchField
                label={"搜索" + title}
                placeholder="搜索片名、编号或演员"
                maxLength={200}
                value={text}
                onValueChange={(value) => {
                  setText(value);
                  if (!value) search("");
                }}
                onSearch={search}
                submitLabel="搜索"
                clearLabel="清除搜索"
              />
            )}
            <FilmFilterMenu {...filterProps} scope={scope} />
            {(total ?? 0) > 1 && (
              <WorkSort
                options={workSortFields}
                defaultOrder={defaultOrder}
                order={order}
                apply={applyOrder}
              />
            )}
          </div>
        }
      />
      <FilterSummary {...filterProps} />
      {films.error && (
        <Alert
          tone="danger"
          title={title + "读取失败"}
          action={
            <Button
              loading={films.isFetching}
              onClick={() => void films.refetch()}
            >
              重试
            </Button>
          }
        >
          {films.error.message}
        </Alert>
      )}
      {(films.isPending || films.isPlaceholderData) && (
        <Skeleton rows={5} label={"正在加载" + title} />
      )}
      {page &&
        (page.total ? (
          <div className="catalog-films">
            {page.items.map((film) => (
              <Tooltip key={film.id} label={"编辑 " + film.title}>
                <div id={"work-" + film.id}>
                  <MediaCard
                    variant="admin"
                    title={film.title}
                    cover={
                      film.backdropId
                        ? "/api/art/" + film.backdropId
                        : undefined
                    }
                    poster={
                      film.posterId ? "/api/art/" + film.posterId : undefined
                    }
                    meta={[film.releaseYear, film.categoryName]
                      .filter(Boolean)
                      .join(" · ")}
                    onOpen={() => {
                      rememberPage();
                      editFilm(film.id);
                    }}
                  />
                </div>
              </Tooltip>
            ))}
          </div>
        ) : (
          <Empty
            title={
              filtered
                ? "没有符合条件的" + title
                : kind === "collections"
                  ? "收藏夹里还没有影片"
                  : "暂无关联作品"
            }
            action={
              filtered && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setText("");
                    search("");
                    applyFilters(emptyFilters);
                  }}
                >
                  {kind !== "people" ? "清除搜索与筛选" : "清除筛选条件"}
                </Button>
              )
            }
          />
        ))}
      {page && page.total > page.pageSize && (
        <MediaCatalogPagination
          label={title + "分页"}
          page={page.page}
          total={page.total}
          pageSize={page.pageSize}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}

export function CatalogDetail({
  kind,
  id,
  categories,
  editFilm,
}: {
  kind: FilmographyKind;
  id: string;
  categories: Schemas["Category"][];
  editFilm: (id: string) => void;
}) {
  const actor = kind === "people";
  const noun = { people: "演员", franchises: "系列", collections: "收藏夹" }[
    kind
  ];
  const route = {
    people: "actors",
    franchises: "series",
    collections: "collections",
  }[kind];
  const info = useQuery({
    queryKey: [
      "profile",
      actor ? "actor" : kind === "collections" ? "collection" : "series",
      id,
    ],
    queryFn: async () => {
      const params = { path: { id } };
      if (kind === "collections")
        return {
          collection: await unwrap(
            api.GET("/api/manage/collections/{id}", { params }),
          ),
        };
      return actor
        ? unwrap(api.GET("/api/people/{id}", { params }))
        : unwrap(api.GET("/api/franchises/{id}", { params }));
    },
  });
  const data = info.data;
  const [editing, setEditing] = useState<typeof data>();
  return (
    <div className="catalog-detail glass-ui-controls">
      <Button
        variant="ghost"
        href={"#" + route}
        icon={<Icon name="chevronLeft" size={16} />}
      >
        返回{noun}列表
      </Button>
      <PageLayout
        header={
          <>
            {info.error && (
              <Alert
                tone="danger"
                title={noun + "资料读取失败"}
                action={
                  <Button
                    loading={info.isFetching}
                    onClick={() => void info.refetch()}
                  >
                    重试
                  </Button>
                }
              >
                {info.error.message}
              </Alert>
            )}
            {info.isPending && (
              <div className="catalog-overview">
                <Skeleton label={"正在加载" + noun + "资料"} rows={4} />
              </div>
            )}
            {data &&
              ("collection" in data ? (
                <CollectionOverview
                  record={data.collection}
                  edit={() => setEditing(data)}
                />
              ) : (
                <Profile profile={data} edit={() => setEditing(data)} />
              ))}
          </>
        }
      >
        {data && (
          <Filmography
            categories={categories}
            kind={kind}
            id={id}
            editFilm={editFilm}
          />
        )}
      </PageLayout>
      {editing &&
        ("collection" in editing ? (
          <CollectionEditor
            record={editing.collection}
            close={() => setEditing(undefined)}
          />
        ) : (
          kind !== "collections" && (
            <ProfileEditor
              kind={kind}
              selected={editing.record}
              categories={categories}
              close={() => setEditing(undefined)}
            />
          )
        ))}
    </div>
  );
}
