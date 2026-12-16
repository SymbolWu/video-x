import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Modal,
  Button,
  Descriptions,
  Icon,
  Tag,
} from "@video-x/glass-ui";
import { BindForm, SourceReview, fetching } from "../intake/SourceReview";
import {
  Frame,
  useLeaveGuard,
  checkFields,
  type FieldIssue,
  type SaveStatus,
  type Fields,
} from "./FilmWorkspace";
import { useCommonSections } from "./CommonFields";
import { formatBytes } from "../../shared/formatBytes";
import { DraftPreview, EditorAside } from "./EditorAside";
type Row = Schemas["ImportRow"];

function reviewBlock(row: Row, reviewed: boolean) {
  if (row.publishedMediaId) return "这份草稿已发布。";
  if (reviewed) return "当前版本已确认。";
  if (fetching(row.lookup)) return "请等待来源资料抓取完成。";
  if (row.availability === "unbound") return "请先在「版本与文件」中绑定视频。";
  if (row.availability !== "present") return "文件离线，请检查媒体盘连接。";
  if (row.probeStatus !== "succeeded")
    return "文件尚未通过探测，请检查视频文件。";
}

function DraftFile({ row }: { row: Row }) {
  const online = row.availability === "present";
  const seconds =
    row.durationMs == null ? null : Math.floor(row.durationMs / 1000);
  const size = Number(row.sizeBytes);
  return (
    <div className="editor-stack">
      <div className="editor-options">
        <Icon name="film" />
        <strong>{row.relativePath.split("/").at(-1)}</strong>
        <Tag variant="status" dot tone={online ? "success" : "warning"}>
          {online ? "文件在线" : "文件离线"}
        </Tag>
      </div>
      <Descriptions
        items={[
          { key: "path", label: "相对路径", value: row.relativePath },
          {
            key: "format",
            label: "格式与编码",
            value:
              [row.format?.toUpperCase(), row.videoCodec]
                .filter(Boolean)
                .join(" · ") || "未知",
          },
          {
            key: "size",
            label: "文件大小",
            value:
              row.sizeBytes != null && Number.isFinite(size)
                ? formatBytes(size)
                : "未知",
          },
          {
            key: "duration",
            label: "播放时长",
            value:
              seconds == null
                ? "未知"
                : [
                    Math.floor(seconds / 3600),
                    Math.floor(seconds / 60) % 60,
                    seconds % 60,
                  ]
                    .map((n) => String(n).padStart(2, "0"))
                    .join(":"),
          },
        ]}
      />
    </div>
  );
}

export function DraftWorkspace({
  row,
  categories,
  back,
}: {
  row: Row;
  categories: Schemas["Category"][];
  back: () => void;
}) {
  const cache = useQueryClient();
  const [baseline, setBaseline] = useState(row),
    [d, set] = useState<Fields>(row.fields),
    [busy, working] = useState(false),
    [uploading, setUploading] = useState(false),
    [saved, didSave] = useState(false),
    [issue, setIssue] = useState<FieldIssue | null>(null),
    [error, fail] = useState(""),
    [review, askReview] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(baseline.fields);
  const locked = busy || uploading;
  const canLeave = useLeaveGuard(dirty || locked, locked);
  function adopt(r: Row) {
    setBaseline(r);
    set(r.fields);
    cache.setQueryData(["intake", "draft", r.id], r);
  }
  useEffect(() => {
    if (!dirty && !locked && row.revision > baseline.revision) {
      setBaseline(row);
      set(row.fields);
    }
  }, [row, baseline.revision, dirty, locked]);
  const items = Object.fromEntries(
    [
      [baseline.fields.actorIds, baseline.actors],
      [baseline.fields.directorIds ?? [], baseline.directors ?? []],
      [baseline.fields.franchiseIds, baseline.series],
    ].flatMap(([ids, labels]) =>
      (ids ?? []).map((id, i) => [id, { id, name: labels?.[i] ?? "" }]),
    ),
  );
  function validate() {
    const invalid = checkFields(d);
    if (invalid) {
      setIssue(invalid);
      return false;
    }
    setIssue(null);
    return true;
  }
  async function save(confirmReview = false) {
    if (locked || !validate()) return;
    working(true);
    fail("");
    try {
      const params = { path: { id: row.id } };
      let current = baseline;
      if (dirty) {
        current = await unwrap(
          api.PUT("/api/imports/{id}", {
            params,
            body: { fields: d, expectedRevision: baseline.revision },
          }),
        );
        adopt(current);
      }
      if (confirmReview) {
        current = await unwrap(
          api.POST("/api/imports/{id}/review", {
            params,
            body: { expectedRevision: current.revision },
          }),
        );
        adopt(current);
        askReview(false);
      }
      didSave(true);
      void cache.invalidateQueries({ queryKey: ["intake"] });
    } catch (e) {
      fail((e as Error).message);
      askReview(false);
    } finally {
      working(false);
    }
  }
  function leave() {
    if (locked) return;
    if (!dirty) return back();
    Modal.confirm({
      title: "放弃未保存的修改？",
      content: "返回录入队列后，草稿将保留上次保存的内容。",
      danger: true,
      cancelText: "继续编辑",
      okText: "放弃修改并返回",
      onOk: () => {
        if (canLeave(true)) back();
      },
    });
  }
  const saveButton = (
    <Button
      size="sm"
      variant="secondary"
      disabled={locked || !!baseline.publishedMediaId}
      data-action="wb-save"
      onClick={() => void save()}
    >
      {busy && !review ? "保存中…" : "保存草稿"}
    </Button>
  );
  const reviewed = !dirty && baseline.reviewed;
  const blocked = reviewBlock(row, reviewed);
  const status: SaveStatus = busy
    ? { text: review ? "正在确认…" : "正在保存草稿…" }
    : uploading
      ? { text: "正在上传图片…" }
      : issue
        ? { text: issue.message, tone: "attention" }
        : dirty
          ? { text: "修改未保存", tone: "attention" }
          : baseline.reviewed
            ? { text: "已人工确认", tone: "positive" }
            : {
                text: saved ? "已保存草稿" : "尚无修改",
                tone: saved ? "positive" : undefined,
              };
  const categoryName =
    categories.find((category) => category.id === d.categoryId)?.name ??
    "未分类";
  const fileStatus =
    row.availability === "present"
      ? "在线"
      : row.availability === "unbound"
        ? "未绑定"
        : "离线";
  const facts = [
    {
      label: "文件",
      value: (
        <Tag
          variant="status"
          dot
          tone={row.availability === "present" ? "success" : "warning"}
        >
          {fileStatus}
        </Tag>
      ),
    },
    { label: "核对", value: reviewed ? "已人工确认" : "待核对" },
  ];
  const metaDetail = [
    baseline.relativePath?.split("/").at(-1),
    reviewed ? "已人工确认" : "待核对",
  ]
    .filter(Boolean)
    .join(" · ");
  const common = useCommonSections({
    d,
    categories,
    initialItems: items,
    issue,
    onUploading: setUploading,
    legacyYear: !baseline.fields.releaseDate
      ? baseline.fields.releaseYear
      : null,
    patch: (p) => {
      fail("");
      didSave(false);
      setIssue((previous) =>
        previous && previous.field in p ? null : previous,
      );
      set((old) => ({ ...old, ...p }));
    },
  });
  return (
    <>
      <Frame
        stillCount={d.stillIds?.length ?? 0}
        actionsLabel="草稿操作"
        headerActions={<Tag>入库草稿</Tag>}
        title={d.title || "未命名草稿"}
        backLabel="返回录入队列"
        back={leave}
        identifier={d.identifier}
        metaDetail={metaDetail}
        aside={
          <EditorAside
            title="草稿概览"
            badge={<Tag>版本 r{baseline.revision}</Tag>}
            fields={d}
            category={categoryName}
            facts={facts}
          >
            <DraftPreview fields={d} />
          </EditorAside>
        }
        status={
          error
            ? { error }
            : {
                ...status,
                detail: !locked && !issue && !reviewed ? blocked : undefined,
              }
        }
        issue={issue}
        locked={locked}
        actions={
          <>
            {saveButton}
            <Button
              variant="primary"
              icon={<Icon name="check" />}
              disabled={locked}
              disabledReason={blocked}
              onClick={() => {
                if (validate()) askReview(true);
              }}
            >
              核对并确认
            </Button>
          </>
        }
        sections={{
          ...common,
          versions:
            row.availability === "unbound" ? (
              <>
                <Alert>草稿已独立保存。绑定视频后即可核对播放文件。</Alert>
                <BindForm row={baseline} changed={adopt} locked={dirty} />
              </>
            ) : (
              <DraftFile row={row} />
            ),
          source: (
            <SourceReview
              row={baseline}
              changed={adopt}
              locked={dirty || busy}
            />
          ),
        }}
      />
      {review && (
        <Modal
          open
          title="核对当前草稿"
          onClose={() => !busy && askReview(false)}
          footer={
            <div className="glass-actions">
              <Button
                variant="ghost"
                onClick={() => askReview(false)}
                disabled={busy}
              >
                返回编辑
              </Button>
              <Button
                variant="primary"
                onClick={() => void save(true)}
                loading={busy}
                disabledReason={blocked}
              >
                确认这份资料
              </Button>
            </div>
          }
        >
          <div className="editor-stack">
            <Descriptions
              items={[
                { key: "title", label: "作品标题", value: d.title },
                {
                  key: "identifier",
                  label: "编号",
                  value: d.identifier || "未填写",
                },
                { key: "date", label: "发行日期", value: d.releaseDate },
                { key: "category", label: "主分类", value: categoryName },
                {
                  key: "summary",
                  label: "简介",
                  value: d.summary || "暂无简介",
                },
                {
                  key: "file",
                  label: "视频文件",
                  value: baseline.relativePath,
                },
              ]}
            />
            <Alert>
              {dirty ? "确认时会先保存当前修改。" : ""}
              确认后仍需在录入队列中单独发布。
            </Alert>
          </div>
        </Modal>
      )}
    </>
  );
}
