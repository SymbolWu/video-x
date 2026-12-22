import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Modal,
  Button,
  Checkbox,
  Descriptions,
  Field,
  Input,
  Pagination,
  ChoiceCard,
  SearchField,
  Spinner,
} from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
type Media = Schemas["MediaDetail"];
type Row = Schemas["ImportRow"];

function unavailable(row: Row) {
  if (row.special) return "属于特辑";
  if (row.group) return "属于分集组";
  if (row.editionTarget) return "已有版本整理任务";
  if (row.availability !== "present")
    return row.availability === "offline" ? "源文件离线" : "源文件不可用";
  if (row.probeStatus !== "succeeded") return "视频信息待检测";
  if (row.needsTarget) return "待设置整理目标";
  return "";
}
export function ReviewedEdition({
  media,
  close,
  openIntake,
  done,
}: {
  media: Media;
  close: () => void;
  openIntake: () => void;
  done: (row: Row) => void;
}) {
  const [q, search] = useState(""),
    [page, setPage] = useState(1),
    [selected, select] = useState<Schemas["ImportRow"]>(),
    [name, rename] = useState(""),
    [makeDefault, setMakeDefault] = useState(false),
    [busy, working] = useState(false),
    [error, fail] = useState("");
  const list = useQuery({
    queryKey: ["edition-drafts", q, page],
    queryFn: () =>
      unwrap(
        api.GET("/api/imports", {
          params: {
            query: {
              stage: "reviewed",
              status: "all",
              q: q.trim() || undefined,
              page,
              pageSize: 12,
            },
          },
        }),
      ),
  });
  async function publish() {
    if (!selected || unavailable(selected) || !name.trim() || busy) return;
    working(true);
    fail("");
    try {
      const row = await unwrap(
        api.POST("/api/imports/{id}/publish-edition", {
          params: { path: { id: selected.id } },
          body: {
            expectedRevision: selected.revision,
            mediaId: media.id,
            name: name.trim(),
            ...(makeDefault ? { makeDefault } : {}),
          },
        }),
      );
      done(row);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      working(false);
    }
  }
  const candidates =
    list.data?.items.filter((row) => !row.publishedMediaId) ?? [];
  const empty = !list.isPending && !list.isError && candidates.length === 0;
  return (
    <Modal open title="追加播放版本" onClose={() => !busy && close()}>
      <div className="relation-picker">
        <SearchField
          label="查找已核对文件"
          placeholder="搜索片名、编号或文件名"
          autoFocus
          value={q}
          disabled={busy}
          onValueChange={(value) => {
            search(value);
            setPage(1);
          }}
        />
        <EditorError error={list.error || error} />
        <div className="picker-results" aria-busy={list.isFetching}>
          {list.isPending && <Spinner label="正在读取已核对文件…" />}
          {list.isError && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void list.refetch()}
            >
              重试
            </Button>
          )}
          {candidates.map((row) => {
            const reason = unavailable(row);
            return (
              <ChoiceCard
                key={row.id}
                name="version-file"
                value={row.id}
                checked={selected?.id === row.id}
                disabled={busy || !!reason}
                onSelect={() => select(row)}
                title={row.fields.title || row.relativePath}
                description={
                  <>
                    {row.relativePath} · {reason || "可发布"}
                  </>
                }
              />
            );
          })}
          {empty && (
            <div className="picker-empty">
              <p>
                {q.trim()
                  ? "没有匹配的已核对文件。"
                  : list.data?.total
                    ? "当前页没有已核对的候选文件。"
                    : "没有已核对的文件。"}
              </p>
              {q.trim() ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    search("");
                    setPage(1);
                  }}
                >
                  清除搜索
                </Button>
              ) : (
                <small>在录入工作台核对文件后，可以回到这里选择。</small>
              )}
            </div>
          )}
        </div>
        {candidates.length > 0 && candidates.every(unavailable) && (
          <small>当前候选文件均不可发布，请按列表中的原因处理后重试。</small>
        )}
        {list.data && list.data.total > list.data.pageSize && (
          <Pagination {...list.data} onPageChange={setPage} />
        )}
        <Field label="版本名称" htmlFor="append-edition-name">
          <Input
            id="append-edition-name"
            placeholder="例如 4K 修复版"
            maxLength={160}
            value={name}
            disabled={busy}
            onChange={(event) => rename(event.target.value)}
          />
        </Field>
        <Checkbox
          label="设为默认播放版本"
          checked={makeDefault}
          disabled={busy}
          onCheckedChange={setMakeDefault}
        />
        {selected && (
          <Descriptions
            items={[
              { key: "target", label: "目标作品", value: media.title },
              {
                key: "source",
                label: "来源文件",
                value: selected.relativePath,
              },
              {
                key: "location",
                label: "发布位置",
                value: selected.move?.directory || selected.relativePath,
              },
            ]}
          />
        )}
        <footer className="glass-actions">
          <Button variant="ghost" disabled={busy} onClick={openIntake}>
            录入工作台
          </Button>
          <Button variant="ghost" disabled={busy} onClick={close}>
            取消
          </Button>
          <Button
            variant="primary"
            disabled={busy || !selected || !name.trim()}
            onClick={() => void publish()}
          >
            {busy ? "正在提交…" : "确认追加并发布"}
          </Button>
        </footer>
      </div>
    </Modal>
  );
}
