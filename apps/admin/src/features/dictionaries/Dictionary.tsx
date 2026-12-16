import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Divider,
  Empty,
  Icon,
  PageHeader,
  PageLayout,
  SearchField,
  Skeleton,
  Table,
} from "@video-x/glass-ui";
import { CreatedAt } from "../../shared/CreatedAt";
import {
  FilterChoices,
  FilterMenu,
  FilterPanel,
  FilterTags,
} from "../catalog/CatalogFilters";
import { WorkSort, type Order } from "../catalog/WorkSort";
import { MediaCatalogPagination } from "../catalog/MediaCatalogPagination";
import { StudioEditor } from "./StudioEditor";
import "../catalog/media-catalog-filters.css";
import "./studios.css";

type Studio = Schemas["ManagementStudio"];
type StudioOrder = Order<"createdAt" | "count">;
const defaultOrder: StudioOrder = { sort: "createdAt", direction: "desc" };
const options = [
  { value: "", label: "全部" },
  { value: "yes", label: "有作品" },
  { value: "no", label: "无作品" },
] as const;
type Works = (typeof options)[number]["value"];
const pageSize = 24;
function studioQuery(q: string, works: Works) {
  return { q: q || undefined, hasWorks: works ? works === "yes" : undefined };
}

function StudioFilters({
  q,
  works,
  apply,
  close,
}: {
  q: string;
  works: Works;
  apply: (value: Works) => void;
  close: () => void;
}) {
  const [draft, set] = useState(works);
  const query = { ...studioQuery(q, draft), pageSize: 1 };
  const count = useQuery({
    queryKey: ["studios", query],
    queryFn: async ({ signal }) =>
      (
        await unwrap(
          api.GET("/api/manage/organizations", { params: { query }, signal }),
        )
      ).total,
  });
  return (
    <FilterPanel
      title="筛选片商"
      close={close}
      apply={() => apply(draft)}
      reset={() => set("")}
      submitLabel={
        count.isError ? "应用筛选" : "查看 " + (count.data ?? "…") + " 家片商"
      }
    >
      <FilterChoices
        label="关联作品"
        value={draft}
        onChange={set}
        options={options}
      />
    </FilterPanel>
  );
}

export function StudioPage() {
  const [term, input] = useState("");
  const [q, search] = useState("");
  const [works, filter] = useState<Works>("");
  const [order, sort] = useState(defaultOrder);
  const [page, setPage] = useState(1);
  const [editing, edit] = useState<Studio | "new">();
  const query = { ...studioQuery(q, works), ...order, page, pageSize };
  const list = useQuery({
    queryKey: ["studios", query],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/manage/organizations", { params: { query }, signal }),
      ),
  });
  const data = list.data;
  useEffect(() => {
    if (data && page > 1 && !data.items.length)
      setPage(Math.max(1, Math.ceil(data.total / pageSize)));
  }, [data, page]);
  function apply(value: Works) {
    filter(value);
    setPage(1);
  }
  function submit(value: string) {
    search(value.trim());
    setPage(1);
  }
  function clear() {
    input("");
    submit("");
    apply("");
  }
  return (
    <section className="media-catalog studios-page glass-ui-controls">
      <PageLayout
        header={
          <PageHeader
            title="片商"
            description={data && data.total + " 家"}
            actions={
              <Button
                variant="primary"
                icon={<Icon name="plus" size={16} />}
                onClick={() => edit("new")}
              >
                新增片商
              </Button>
            }
          />
        }
        filters={
          <div
            className="media-catalog-tools"
            data-kind="organizations"
            role="group"
            aria-label="片商搜索与筛选"
          >
            <FilterTags<{ works: Works }>
              filters={{ works }}
              labels={{ works: options.find((o) => o.value === works)?.label }}
              empty={{ works: "" }}
              apply={(v) => apply(v.works)}
            />
            <div className="media-search-filters">
              <SearchField
                label="搜索片商"
                placeholder="搜索片商名称或说明"
                submitLabel="搜索"
                clearLabel="清除搜索"
                value={term}
                onValueChange={(value) => {
                  input(value);
                  if (!value) submit("");
                }}
                onSearch={submit}
                maxLength={200}
              />
              <FilterMenu title="筛选片商" filters={{ works }}>
                {(close) => (
                  <StudioFilters
                    q={q}
                    works={works}
                    close={close}
                    apply={apply}
                  />
                )}
              </FilterMenu>
            </div>
            <div className="media-catalog-display">
              <Divider vertical decorative />
              <WorkSort
                options={["createdAt", "count"]}
                labels={{ createdAt: "创建时间" }}
                defaultOrder={defaultOrder}
                order={order}
                apply={(next) => {
                  sort(next);
                  setPage(1);
                }}
              />
            </div>
          </div>
        }
      >
        {list.error && (
          <Alert
            title="片商读取失败"
            tone="danger"
            action={
              <Button
                loading={list.isFetching}
                onClick={() => void list.refetch()}
              >
                重试
              </Button>
            }
          >
            {list.error.message}
          </Alert>
        )}
        {(data || list.isPending) && (
          <Table<Studio>
            label="片商列表"
            rows={data?.items ?? []}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "name",
                title: "片商名称",
                render: (row) => (
                  <div className="studio-name">
                    <strong>{row.name}</strong>
                    {row.detail && (
                      <small title={row.detail}>{row.detail}</small>
                    )}
                  </div>
                ),
              },
              {
                key: "count",
                title: "作品数量",
                align: "center",
                render: (row) => row.workCount + " 部",
              },
              {
                key: "createdAt",
                title: "创建时间",
                render: (row) => <CreatedAt value={row.createdAt} />,
              },
              {
                key: "actions",
                title: "操作",
                align: "center",
                render: (row) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Icon name="edit" size={15} />}
                    aria-label={"编辑片商 " + row.name}
                    onClick={() => edit(row)}
                  >
                    <span>编辑</span>
                  </Button>
                ),
              },
            ]}
            empty={
              list.isPending ? (
                <Skeleton rows={5} label="正在读取片商" />
              ) : q || works ? (
                <Empty
                  title="没有匹配的片商"
                  action={<Button onClick={clear}>清除搜索与筛选</Button>}
                />
              ) : (
                <Empty title="暂无片商" />
              )
            }
          />
        )}
        {data && data.total > pageSize && (
          <MediaCatalogPagination
            label="片商分页"
            page={page}
            total={data.total}
            pageSize={pageSize}
            onPageChange={(next) => {
              setPage(next);
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </PageLayout>
      {editing && (
        <StudioEditor
          entry={editing === "new" ? undefined : editing}
          close={() => edit(undefined)}
          created={() => {
            clear();
            sort(defaultOrder);
          }}
        />
      )}
    </section>
  );
}
