import { RequestError } from "../../shared/RequestError";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Button,
  Card,
  DatePicker,
  Icon,
  Pagination,
  SearchField,
  Segmented,
  Skeleton,
} from "@video-x/glass-ui";
import { goToIntake } from "../../app/AdminRoute";
import "./batches.css";

type Summary = Schemas["ImportSummary"];

export function intakeView(path: string) {
  const match = path.match(/^(batch|history)\/([0-9a-f-]{36})$/i);
  const batchId = match?.[2];
  const drafts = path === "drafts";
  const historyView = path === "history" || match?.[1] === "history";
  const unfinished = path === "unfinished" || drafts;
  return {
    batchId,
    drafts,
    historyView,
    unfinished,
    scope: drafts ? "drafts" : batchId,
    start: !batchId && !unfinished && !historyView,
    current:
      match?.[1] === "batch"
        ? batchId
        : (history.state?.currentBatch as string | undefined),
  };
}
type View = ReturnType<typeof intakeView>;

export function BatchNavigation({
  view,
  remaining,
  counts,
  notice,
}: {
  view: View;
  remaining?: number;
  counts?: Summary;
  notice: string;
}) {
  const { current, unfinished, historyView, batchId, drafts } = view;
  const tab = unfinished ? "unfinished" : historyView ? "history" : "current";
  const done = !!counts?.all && !counts.remaining && !counts.active;
  const navigate = (path: string) =>
    goToIntake(path, { currentBatch: current });
  return (
    <div className="intake-navigation">
      <Segmented
        label="录入范围"
        wrap
        value={tab}
        options={[
          { value: "current", label: "本次录入" },
          { value: "unfinished", label: "未完成 " + (remaining ?? "—") },
          { value: "history", label: "录入历史" },
        ]}
        onValueChange={(key) =>
          navigate(
            key === "current" ? (current ? "batch/" + current : "") : key,
          )
        }
      />
      {unfinished && (
        <Segmented
          label="未完成视图"
          variant="pills"
          value={drafts ? "drafts" : "unfinished"}
          options={[
            { value: "unfinished", label: "按批次" },
            { value: "drafts", label: "全部草稿" },
          ]}
          onValueChange={navigate}
        />
      )}
      {batchId && (
        <div className="intake-progress">
          <span role="status">
            {counts?.all ? (
              <>
                <strong>
                  {counts.published} / {counts.all}
                </strong>{" "}
                已发布
                {done
                  ? " · 全部完成"
                  : counts.failedMoves
                    ? " · " + counts.failedMoves + " 条整理失败"
                    : counts.active
                      ? " · 正在处理"
                      : ""}
              </>
            ) : null}
          </span>
          {historyView ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                history.state?.fromHistory
                  ? history.back()
                  : navigate("history")
              }
            >
              返回录入历史
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => goToIntake("", { ended: !done })}
            >
              {done ? "开始下一次录入" : "结束本次录入"}
            </Button>
          )}
        </div>
      )}
      {notice && (
        <span className="intake-notice" role="status">
          {notice}
        </span>
      )}
    </div>
  );
}

export function IntakeStart({
  summary,
  pick,
  inbox,
  loading,
}: {
  summary?: Summary;
  pick: () => void;
  inbox?: string | null;
  loading: boolean;
}) {
  const latest = summary?.latestBatchId;
  return (
    <Card>
      <div className="queue-empty intake-start">
        <div className="queue-empty-icon">
          <Icon size={22} name="folder" />
        </div>
        <h2>开始一次新的录入</h2>
        <p>
          {!loading && !inbox
            ? "设置下载目录后，即可选择视频。"
            : "从下载目录选择 MP4 或 MKV 文件，核对后手动发布。"}
        </p>
        {loading ? (
          <Skeleton rows={1} />
        ) : inbox ? (
          <Button variant="primary" onClick={pick}>
            选择下载文件
          </Button>
        ) : (
          <Button href="#settings" variant="primary">
            设置下载目录
          </Button>
        )}
        {latest && (
          <div className="intake-resume">
            <span>最近一批还有 {summary.latestRemaining} 条未完成</span>
            <Button
              size="sm"
              variant="link"
              onClick={() => goToIntake("batch/" + latest)}
            >
              继续处理
            </Button>
          </div>
        )}
        {!!summary?.failedMoves && (
          <Button
            size="sm"
            variant="link"
            onClick={() => goToIntake("unfinished")}
          >
            {summary.failedMoves} 条整理失败，查看未完成批次
          </Button>
        )}
      </div>
    </Card>
  );
}

const modes: Record<string, string> = {
  selected_files: "选择文件",
  scan: "目录扫描",
  manual: "手动录入",
  legacy: "历史导入",
};
const timestamp = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function dayRange(date: string) {
  if (!date) return {};
  const start = new Date(date + "T00:00:00");
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), until: end.toISOString() };
}

export function BatchDirectory({ view }: { view: View }) {
  const { historyView, current } = view;
  const [filters, setFilters] = useState<{
    page: number;
    q: string;
    date: string;
  }>(() => history.state?.batchFilters ?? { page: 1, q: "", date: "" });
  const { page, q, date } = filters;
  const [text, setText] = useState(q);
  function change(values: Partial<typeof filters>) {
    const next = { ...filters, page: 1, ...values };
    setFilters(next);
    history.replaceState({ ...history.state, batchFilters: next }, "");
  }
  const batches = useQuery({
    queryKey: ["intake", "batches", historyView, filters],
    queryFn: () =>
      unwrap(
        api.GET("/api/imports/batches", {
          params: {
            query: {
              page,
              pageSize: 20,
              history: historyView,
              q: q || undefined,
              ...dayRange(date),
            },
          },
        }),
      ),
    refetchInterval: (query) =>
      query.state.data?.items.some((item) => item.active) ? 2000 : false,
  });
  const data = batches.data;
  useEffect(() => {
    if (!data) return;
    if (!data.items.length && page > 1)
      change({ page: Math.max(1, Math.ceil(data.total / data.pageSize)) });
    const saved = history.state?.directoryScroll;
    if (saved != null) {
      window.scrollTo(0, saved);
      history.replaceState(
        { ...history.state, directoryScroll: undefined },
        "",
      );
    }
  }, [data, page]);
  function open(id: string) {
    history.replaceState(
      { ...history.state, directoryScroll: window.scrollY },
      "",
    );
    goToIntake(
      (historyView ? "history/" : "batch/") + id,
      historyView
        ? {
            fromHistory: !history.state?.returnToEdition,
            currentBatch: current,
          }
        : {},
    );
  }
  return (
    <div className="queue-content">
      <div className="batch-toolbar">
        <strong>{data ? data.total + " 个批次" : "录入批次"}</strong>
        <SearchField
          label="搜索录入批次"
          placeholder="搜索片名、编号或文件"
          maxLength={200}
          value={text}
          onValueChange={setText}
          onSearch={(q) => change({ q })}
          clearLabel="清除搜索"
          submitLabel="搜索批次"
        />
        <div className="batch-date">
          <span>录入日期</span>
          <DatePicker
            label="录入日期"
            value={date}
            onValueChange={(date) => change({ date })}
          />
        </div>
      </div>
      {batches.isError && (
        <div>
          <RequestError error={batches.error} />
          <Button onClick={() => void batches.refetch()}>重新加载</Button>
        </div>
      )}
      {batches.isPending ? (
        <Card>
          <Skeleton rows={5} />
        </Card>
      ) : data?.items.length ? (
        <Card ariaLabel={historyView ? "已完成批次" : "未完成批次"}>
          <ul className="intake-batches">
            {data.items.map((item) => (
              <li key={item.id}>
                <div className="batch-sample">
                  <strong title={item.sample}>
                    {item.sample}
                    {item.all > 1 ? " 等 " + item.all + " 条" : ""}
                  </strong>
                  <small>
                    {timestamp.format(new Date(item.createdAt))} ·{" "}
                    {modes[item.mode] ?? "录入"}
                  </small>
                </div>
                <div className="batch-result">
                  <span>
                    {item.published} / {item.all} 已发布
                  </span>
                  {historyView ? (
                    <span className="batch-done">全部完成</span>
                  ) : (
                    <>
                      {!!item.pending && <span>{item.pending} 待核对</span>}
                      {!!item.reviewed && <span>{item.reviewed} 已确认</span>}
                      {item.active && <span>处理中</span>}
                      {!!item.failedMoves && (
                        <span className="ig-error">
                          {item.failedMoves} 整理失败
                        </span>
                      )}
                    </>
                  )}
                </div>
                <Button size="sm" onClick={() => open(item.id)}>
                  {historyView ? "查看记录" : "继续处理"}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        data && (
          <Card>
            <div className="queue-empty">
              <h2>
                {q || date
                  ? "没有匹配的批次"
                  : historyView
                    ? "还没有已完成的录入"
                    : "没有未完成的录入"}
              </h2>
              {q || date ? (
                <Button
                  onClick={() => {
                    setText("");
                    change({ q: "", date: "" });
                  }}
                >
                  清除筛选
                </Button>
              ) : (
                <Button onClick={() => goToIntake("")}>开始新录入</Button>
              )}
            </div>
          </Card>
        )
      )}
      {data && data.total > data.pageSize && (
        <Pagination
          total={data.total}
          page={data.page}
          pageSize={data.pageSize}
          onPageChange={(page) => change({ page })}
        />
      )}
    </div>
  );
}
