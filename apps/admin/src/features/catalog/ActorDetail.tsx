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
  Skeleton,
  Tooltip,
} from "@video-x/glass-ui";
import { MediaCard } from "@video-x/glass-ui/v2";
import { ActorWorkSort } from "./ActorWorkSort";
import { ActorEditor, ActorPortrait } from "./ActorEditor";
import { MediaCatalogPagination } from "./MediaCatalogPagination";
import { useFilmography } from "./useFilmography";
import "./actor-detail.css";

const genders: Record<string, string> = {
  female: "女",
  male: "男",
  other: "其他",
};

function Profile({
  profile,
  edit,
}: {
  profile: Schemas["PersonProfile"];
  edit: () => void;
}) {
  const { record, firstYear, lastYear, cast } = profile;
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
          合作演员
        </>
      ),
      value: cast.join("、"),
    });
  return (
    <section className="actor-overview" aria-label="演员资料">
      <ActorPortrait id={record.portraitId} name={record.fullName} />
      <div className="actor-identity">
        <small>
          演员 · {genders[record.gender] || "性别未填写"} ·{" "}
          {record.categoryName}
        </small>
        <PageHeader title={record.fullName} />
        <div aria-label="详细名称">
          {record.detailedName || "详细名称未填写"}
        </div>
      </div>
      <Descriptions items={facts} />
      <Button
        variant="ghost"
        icon={<Icon name="edit" size={15} />}
        onClick={edit}
      >
        编辑演员
      </Button>
    </section>
  );
}

function Filmography({
  id,
  editFilm,
}: {
  id: string;
  editFilm: (id: string) => void;
}) {
  const { films, order, applyOrder, setPage } = useFilmography("actor", id);
  const total = films.data?.total;
  const page = films.isPlaceholderData ? undefined : films.data;
  return (
    <section className="actor-works" aria-label="参演作品">
      <SectionHeader
        title="参演作品"
        description={total !== undefined && total + " 部"}
        actions={
          (total ?? 0) > 1 && <ActorWorkSort order={order} apply={applyOrder} />
        }
      />
      {films.error && (
        <Alert
          tone="danger"
          title="参演作品读取失败"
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
        <Skeleton rows={5} label="正在加载参演作品" />
      )}
      {page &&
        (page.total ? (
          <div className="actor-films">
            {page.items.map((film) => (
              <Tooltip key={film.id} label={"编辑 " + film.title}>
                <div>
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
                    onOpen={() => editFilm(film.id)}
                  />
                </div>
              </Tooltip>
            ))}
          </div>
        ) : (
          <Empty title="暂无关联作品" />
        ))}
      {page && page.total > page.pageSize && (
        <MediaCatalogPagination
          label="参演作品分页"
          page={page.page}
          total={page.total}
          pageSize={page.pageSize}
          onPageChange={setPage}
        />
      )}
    </section>
  );
}

export function ActorDetail({
  id,
  categories,
  editFilm,
}: {
  id: string;
  categories: Schemas["Category"][];
  editFilm: (id: string) => void;
}) {
  const [editing, setEditing] = useState<Schemas["Person"] | null>(null);
  const info = useQuery({
    queryKey: ["profile", "actor", id],
    queryFn: () =>
      unwrap(api.GET("/api/people/{id}", { params: { path: { id } } })),
  });
  return (
    <div className="actor-detail glass-ui-controls">
      <Button
        variant="ghost"
        href="#actors"
        icon={<Icon name="chevronLeft" size={16} />}
      >
        返回演员列表
      </Button>
      <PageLayout
        header={
          <>
            {info.error && (
              <Alert
                tone="danger"
                title="演员资料读取失败"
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
              <div className="actor-overview">
                <Skeleton label="正在加载演员资料" rows={4} />
              </div>
            )}
            {info.data && (
              <Profile
                profile={info.data}
                edit={() => setEditing(info.data.record)}
              />
            )}
          </>
        }
      >
        <Filmography id={id} editFilm={editFilm} />
      </PageLayout>
      {editing && (
        <ActorEditor
          person={editing}
          categories={categories}
          close={() => setEditing(null)}
        />
      )}
    </div>
  );
}
