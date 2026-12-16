import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Empty,
  Icon,
  PageHeader,
  PageLayout,
  SectionHeader,
  Skeleton,
  Table,
  Tag,
  type Tone,
} from "@video-x/glass-ui";
import { MediaCatalogPagination } from "../catalog/MediaCatalogPagination";
import "./jobs.css";

type Row = Schemas["ImportRow"];
const pageSize = 25;
const probeStates: Record<string, [string, Tone]> = {
  not_required: ["无需探测", "neutral"],
  pending: ["等待探测", "neutral"],
  running: ["探测中", "accent"],
  succeeded: ["探测成功", "success"],
  failed: ["探测失败", "danger"],
  unbound: ["待绑定", "warning"],
};
function ProbeStatus({ row }: { row: Row }) {
  const [label, tone] = probeStates[
    row.availability === "unbound" ? "unbound" : row.probeStatus
  ] ?? ["未知", "neutral"];
  return (
    <Tag variant="status" tone={tone} dot>
      {label}
    </Tag>
  );
}
export function JobsPage() {
  const [page, setPage] = useState(1);
  const tasks = useQuery({
    queryKey: ["ops", "imports", page],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/imports", {
          params: { query: { pageSize, page } },
          signal,
        }),
      ),
    refetchInterval: 5000,
  });
  const data = tasks.data;
  return (
    <section className="jobs-page glass-ui-controls">
      <PageLayout
        header={
          <PageHeader
            title="后台任务"
            description={data && data.total + " 条录入记录"}
            actions={
              <Button
                icon={<Icon name="refresh" size={16} />}
                disabled={tasks.isFetching}
                onClick={() => void tasks.refetch()}
              >
                刷新
              </Button>
            }
          />
        }
      >
        {tasks.error && (
          <Alert title="任务读取失败" tone="danger">
            {tasks.error.message}
          </Alert>
        )}
        {(data || tasks.isPending) && (
          <div className="job-records">
            <SectionHeader
              title="最近文件探测"
              actions={
                data && (
                  <Tag
                    variant="status"
                    tone={data.scanning ? "accent" : "neutral"}
                    dot
                  >
                    文件扫描 · {data.scanning ? "执行中" : "空闲"}
                  </Tag>
                )
              }
            />
            <Table<Row>
              label="最近文件探测"
              rowKey={(row) => row.id}
              rows={data?.items ?? []}
              empty={
                tasks.isPending ? (
                  <Skeleton rows={5} label="正在读取任务" />
                ) : (
                  <Empty title="暂无文件探测记录" />
                )
              }
              columns={[
                {
                  key: "file",
                  title: "文件路径",
                  render: (row) => (
                    <span className="job-file">
                      {row.relativePath || row.fields?.title || "未绑定文件"}
                    </span>
                  ),
                },
                {
                  key: "probe",
                  title: "探测结果",
                  align: "center",
                  render: (row) => <ProbeStatus row={row} />,
                },
                {
                  key: "stage",
                  title: "录入状态",
                  align: "center",
                  render: (row) => (
                    <Tag
                      variant="status"
                      tone={
                        row.publishedMediaId
                          ? "success"
                          : row.reviewed
                            ? "accent"
                            : "neutral"
                      }
                    >
                      {row.publishedMediaId
                        ? "已发布"
                        : row.reviewed
                          ? "已确认"
                          : "待核对"}
                    </Tag>
                  ),
                },
              ]}
            />
            {data && data.total > pageSize && (
              <MediaCatalogPagination
                label="任务分页"
                page={page}
                pageSize={pageSize}
                total={data.total}
                onPageChange={(next) => {
                  setPage(next);
                  window.scrollTo({ top: 0 });
                }}
              />
            )}
          </div>
        )}
      </PageLayout>
    </section>
  );
}
