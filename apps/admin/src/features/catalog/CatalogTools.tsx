import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Button,
  Card,
  Empty,
  PageHeader,
  PageLayout,
  Pagination,
  SearchField,
  Spinner,
} from "@video-x/glass-ui";
import { RequestError } from "../../shared/RequestError";
import "./catalog-tools.css";

export function ActorEnrichment({
  editPerson,
}: {
  editPerson: (person: Schemas["Person"]) => void;
}) {
  const [page, setPage] = useState(1);
  const [q, search] = useState("");
  const people = useQuery({
    queryKey: ["studio", "enrich", page, q],
    queryFn: () =>
      unwrap(
        api.GET("/api/people", {
          params: {
            query: {
              q: q || undefined,
              page,
              pageSize: 24,
              sort: "name",
              direction: "asc",
            },
          },
        }),
      ),
  });
  return (
    <section className="catalog-utility glass-ui-controls">
      <PageLayout
        header={
          <PageHeader
            title="演员资料补全"
            description={people.data && people.data.total + " 位"}
          />
        }
        filters={
          <SearchField
            label="查找演员"
            placeholder="搜索演员名称"
            submitLabel="搜索"
            onSearch={(value) => {
              search(value);
              setPage(1);
            }}
          />
        }
      >
        <RequestError error={people.error} />
        {people.isPending && <Spinner label="正在读取演员…" />}
        {people.data &&
          (people.data.items.length ? (
            <Card title="选择演员，补充头像和详细名称">
              <div className="people-pills">
                {people.data.items.map((p) => (
                  <Button key={p.id} onClick={() => editPerson(p)}>
                    {p.fullName}
                    <small>
                      {!p.portraitId
                        ? "缺头像"
                        : !p.detailedName
                          ? "缺详细名称"
                          : "资料齐全"}
                    </small>
                  </Button>
                ))}
              </div>
            </Card>
          ) : (
            <Empty title={q ? "没有匹配的演员" : "暂无演员资料"} />
          ))}
        {people.data && (
          <Pagination
            page={people.data.page}
            pageSize={people.data.pageSize}
            total={people.data.total}
            onPageChange={setPage}
          />
        )}
      </PageLayout>
    </section>
  );
}

export function ArchivedRecords() {
  const archive = useQuery({
    queryKey: ["studio", "archive"],
    queryFn: () => unwrap(api.GET("/api/catalog/archive")),
  });
  return (
    <section className="catalog-utility glass-ui-controls">
      <PageLayout header={<PageHeader title="已归档资料" />}>
        <RequestError error={archive.error} />
        {archive.isPending && <Spinner label="正在读取归档资料…" />}
        {archive.data &&
          (archive.data.length ? (
            <Card>
              {archive.data.map((x) => (
                <p key={x.id}>
                  <strong>{x.name}</strong> · {x.kind} ·{" "}
                  {new Date(x.archivedAt).toLocaleDateString("zh-CN")}
                </p>
              ))}
            </Card>
          ) : (
            <Empty title="暂无已归档资料" />
          ))}
      </PageLayout>
    </section>
  );
}
