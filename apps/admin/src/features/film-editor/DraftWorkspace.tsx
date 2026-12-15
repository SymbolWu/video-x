import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Modal, Button, Tag } from "@video-x/glass-ui";
import { BindForm, SourceReview, fetching } from "../intake/SourceReview";
import {
  Frame,
  useLeaveGuard,
  checkFields,
  type FieldIssue,
  type SaveStatus,
  type Tab,
  type Fields,
} from "./FilmWorkspace";
import { useCommonSections } from "./CommonFields";
import { EditorAside } from "./EditorAside";
type Row = Schemas["ImportRow"];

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
    [section, tab] = useState<Tab>("basic"),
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
      tab("basic");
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
    if (canLeave()) back();
  }
  const saveButton = (
    <Button
      size="sm"
      variant="ghost"
      disabled={locked || !!baseline.publishedMediaId}
      data-action="wb-save"
      onClick={() => void save()}
    >
      {busy ? "保存中…" : "保存草稿"}
    </Button>
  );
  const status: SaveStatus = busy
    ? { text: "正在保存草稿…" }
    : uploading
      ? { text: "正在上传图片…" }
      : error
        ? { text: "操作未完成，修改已保留", tone: "attention" }
        : issue
          ? { text: "请补齐必填项", tone: "attention" }
          : dirty
            ? { text: "有未保存修改", tone: "attention" }
            : baseline.reviewed
              ? { text: "已人工确认", tone: "positive" }
              : {
                  text: saved ? "已保存草稿" : "暂无未保存修改",
                  tone: saved ? "positive" : undefined,
                };
  const categoryName =
    categories.find((category) => category.id === d.categoryId)?.name ??
    "未分类";
  const fileStatus =
    baseline.availability === "present"
      ? "在线"
      : baseline.availability === "unbound"
        ? "未绑定"
        : "离线";
  const facts = [
    { label: "编号", value: d.identifier || "—" },
    { label: "发行日期", value: d.releaseDate || "未填写" },
    { label: "主分类", value: categoryName },
    {
      label: "中文资料",
      value:
        d.supportsChinese == null
          ? "未标注"
          : d.supportsChinese
            ? "支持"
            : "不支持",
    },
    { label: "文件", value: fileStatus },
    { label: "核对", value: baseline.reviewed ? "已人工确认" : "待核对" },
    { label: "草稿版本", value: "r" + baseline.revision },
  ];
  const metaDetail = [
    baseline.relativePath?.split("/").at(-1),
    baseline.reviewed ? "已人工确认" : "待核对",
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
        tab={section}
        select={tab}
        title={d.title || "未命名草稿"}
        backLabel="返回录入队列"
        back={leave}
        identifier={d.identifier}
        metaDetail={metaDetail}
        poster={d.posterId || d.backdropId}
        aside={
          <EditorAside
            poster={d.posterId}
            backdrop={d.backdropId}
            facts={facts}
          />
        }
        status={status}
        issue={issue}
        locked={locked}
        error={error}
        actions={
          <>
            {saveButton}
            <Button
              variant="primary"
              disabled={
                locked ||
                !!row.publishedMediaId ||
                (!dirty && baseline.reviewed) ||
                fetching(row.lookup) ||
                row.probeStatus !== "succeeded" ||
                row.availability !== "present"
              }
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
                <p className="wb-help">
                  草稿已独立保存。绑定视频后即可核对播放文件。
                </p>
                <BindForm row={row} changed={adopt} locked={dirty} />
              </>
            ) : (
              <div className="wb-file">
                <strong>{row.relativePath.split("/").at(-1)}</strong>
                <code>{row.relativePath}</code>
                <p>
                  {[
                    row.format?.toUpperCase(),
                    row.videoCodec,
                    (Number(row.sizeBytes) / 1048576).toFixed(1) + " MiB",
                    row.durationMs == null
                      ? null
                      : (row.durationMs / 1000).toFixed(1) + " 秒",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <Tag>
                  {row.availability === "present" ? "文件在线" : "文件离线"}
                </Tag>
              </div>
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
        >
          <div className="ig-review-list">
            <article>
              <div>
                <h3>{d.title}</h3>
                <p>{d.summary || "暂无简介"}</p>
                <p>{row.relativePath}</p>
              </div>
            </article>
          </div>
          <div className="glass-actions">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => askReview(false)}
              disabled={busy}
            >
              返回编辑
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => void save(true)}
              disabled={busy}
            >
              确认这份资料
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
