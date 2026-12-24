import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { draftFileDate, type DraftFileDate } from "./draftFileDate";
import { Alert, Modal, Button, Icon, Tag } from "@video-x/glass-ui";
import { batchBlocker } from "../intake/queueModel";
import { DraftReviewDialog } from "../intake/ReviewCard";
import { moveActive } from "../storage/StoragePicker";
import { DraftFile } from "./DraftFile";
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
import { DraftPreview, EditorAside } from "./EditorAside";
type Row = Schemas["ImportRow"];

function reviewBlock(row: Row, reviewed: boolean) {
  if (row.publishedMediaId) return "这份草稿已发布。";
  if (reviewed) return "当前版本已确认。";
  if (fetching(row.lookup)) return "请等待来源资料抓取完成。";
  if (row.availability === "unbound") return "请先在「版本与文件」中绑定视频。";
  if (row.availability !== "present") return "文件离线，请检查媒体盘连接。";
  if (moveActive(row)) return "文件正在整理，请等待任务完成。";
  if (row.needsTarget) return "请先在「版本与文件」中设置整理目标。";
  if (row.probeStatus !== "succeeded")
    return "文件尚未通过探测，请检查视频文件。";
}

export function DraftWorkspace({
  row,
  hasInbox,
  categories,
  back,
}: {
  row: Row;
  hasInbox: boolean;
  categories: Schemas["Category"][];
  back: () => void;
}) {
  const cache = useQueryClient();
  const [baseline, setBaseline] = useState(row),
    [generating, setGenerating] = useState(false),
    [generated, setGenerated] = useState<string>(),
    [readingDate, setReadingDate] = useState(false),
    [fileDate, setFileDate] = useState<DraftFileDate>(),
    [d, set] = useState<Fields>(row.fields),
    [busy, working] = useState(false),
    [uploading, setUploading] = useState(false),
    [saved, didSave] = useState(false),
    [issue, setIssue] = useState<FieldIssue | null>(null),
    [error, fail] = useState(""),
    [review, askReview] = useState(false);
  const dirty = JSON.stringify(d) !== JSON.stringify(baseline.fields);
  const locked = busy || uploading || readingDate || generating;
  const canLeave = useLeaveGuard(dirty || locked, locked);
  function adopt(r: Row) {
    setGenerated(undefined);
    setFileDate(undefined);
    setBaseline(r);
    set(r.fields);
    cache.setQueryData(["intake", "draft", r.id], r);
  }
  async function generateIdentifier() {
    if (locked || batchBlocker(baseline)) return;
    setGenerating(true);
    fail("");
    try {
      const { identifier } = await unwrap(
        api.POST("/api/imports/{id}/local-identifier/preview", {
          params: { path: { id: baseline.id } },
          body: { expectedRevision: baseline.revision },
        }),
      );
      setGenerated(identifier);
      set((old) => ({ ...old, identifier }));
      setIssue((prev) => (prev?.field === "identifier" ? null : prev));
      didSave(false);
    } catch (err) {
      fail((err as Error).message);
    } finally {
      setGenerating(false);
    }
  }
  function requestNumber() {
    const current = d.identifier?.trim();
    if (!current) return void generateIdentifier();
    Modal.confirm({
      title: "替换当前编号？",
      content: "将用新的 VX 本地编号替换「" + current + "」。保存草稿后生效。",
      cancelText: "保留原编号",
      okText: "生成新编号",
      onOk: () => void generateIdentifier(),
    });
  }
  async function applyFileDate(apply: (date: string) => void) {
    if (locked || d.releaseDate) return;
    setReadingDate(true);
    fail("");
    try {
      const { date, source } = await draftFileDate(baseline);
      apply(date);
      setFileDate({ date, source });
    } catch (err) {
      fail((err as Error).message);
    } finally {
      setReadingDate(false);
    }
  }
  useEffect(() => {
    if (locked || row.revision <= baseline.revision) return;
    if (!dirty) {
      setBaseline(row);
      set(row.fields);
      return;
    }
    // A lookup can finish while the user edits. Merge only a pure append
    // to this lookup's original list, leaving other edits to conflict checks.
    if (
      !fetching(baseline.lookup) ||
      baseline.lookup?.id !== row.lookup?.id ||
      row.lookup?.state !== "succeeded"
    )
      return;
    const { stillIds: before = [], ...original } = baseline.fields;
    const { stillIds: after = [], ...incoming } = row.fields;
    if (
      after.length <= before.length ||
      !before.every((id, i) => after[i] === id) ||
      JSON.stringify(original) !== JSON.stringify(incoming)
    )
      return;
    const stillIds = [
      ...new Set([...(d.stillIds ?? []), ...after.slice(before.length)]),
    ];
    if (stillIds.length > 100) {
      fail("合并后剧照超过 100 张，请移除部分剧照再保存。");
      return;
    }
    setBaseline(row);
    set({ ...d, stillIds });
  }, [row, baseline, dirty, locked, d]);
  const items = Object.fromEntries(
    [
      [baseline.fields.actorIds, baseline.actors],
      [baseline.fields.directorIds ?? [], baseline.directors ?? []],
      [baseline.fields.franchiseIds, baseline.series],
    ].flatMap(([ids, labels]) =>
      (ids ?? []).map((id, i) => [id, { id, name: labels?.[i] ?? "" }]),
    ),
  );
  function targetSaved() {
    // The dialog refreshes the draft after saving just the plan. Keep any unsaved input.
    const next = cache.getQueryData<Row>(["intake", "draft", row.id]);
    if (!next?.move || next.revision <= baseline.revision) {
      fail("目标已保存，未能读取最新草稿。请重新加载后核对。");
      return;
    }
    if (
      dirty &&
      JSON.stringify(next.fields) !== JSON.stringify(baseline.fields)
    ) {
      fail(
        "目标已保存，草稿资料已在其他位置修改。当前输入已保留，请重新核对。",
      );
      return;
    }
    setBaseline(next);
    if (!dirty) set(next.fields);
    fail("");
    didSave(false);
  }
  function validate(reviewing = false) {
    const invalid = checkFields(d, reviewing ? undefined : baseline.fields);
    if (invalid) {
      setIssue(invalid);
      return false;
    }
    setIssue(null);
    return true;
  }
  async function save(confirmReview = false) {
    if (locked || !validate(confirmReview)) return;
    working(true);
    fail("");
    try {
      const params = { path: { id: row.id } };
      let current = baseline;
      if (dirty) {
        current = await unwrap(
          api.PUT("/api/imports/{id}", {
            params,
            body: {
              fields: d,
              expectedRevision: baseline.revision,
              generatedIdentifier:
                generated === d.identifier?.trim() ? generated : undefined,
            },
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
  const status: SaveStatus = generating
    ? { text: "正在生成编号…" }
    : readingDate
      ? { text: "正在读取文件添加日期…" }
      : busy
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
    baseline.special && "特辑 · " + baseline.special.title,
    baseline.relativePath?.split("/").at(-1),
    reviewed ? "已人工确认" : "待核对",
  ]
    .filter(Boolean)
    .join(" · ");
  const { sections: common, items: relations } = useCommonSections({
    d,
    categories,
    draft: true,
    fileDateHint: (apply) => {
      if (baseline.publishedMediaId || baseline.availability === "unbound")
        return null;
      if (d.releaseDate)
        return d.releaseDate === fileDate?.date
          ? fileDate.source === "folder"
            ? "已填入文件加入当前文件夹的日期。"
            : "未读到文件夹添加日期，已填入平台首次扫描日期。"
          : null;
      return (
        <Button
          size="sm"
          variant="link"
          loading={readingDate}
          onClick={() => void applyFileDate(apply)}
        >
          使用文件添加日期
        </Button>
      );
    },
    identifierHint:
      !baseline.publishedMediaId && !baseline.editionTarget ? (
        <Button
          size="sm"
          variant="link"
          onClick={requestNumber}
          loading={generating}
          disabled={locked || !!batchBlocker(baseline)}
        >
          生成编号
        </Button>
      ) : undefined,
    sources:
      baseline.availability === "unbound" || baseline.publishedMediaId
        ? []
        : [
            {
              label: baseline.relativePath,
              source: {
                kind: "draft",
                id: baseline.id,
                revision: baseline.revision,
                part: 1,
              },
            },
          ],
    initialItems: items,
    issue,
    onUploading: setUploading,
    legacyYear: !baseline.fields.releaseDate
      ? baseline.fields.releaseYear
      : null,
    patch: (p) => {
      if ("releaseDate" in p) setFileDate(undefined);
      if ("identifier" in p) setGenerated(undefined);
      fail("");
      didSave(false);
      setIssue((previous) =>
        previous &&
        (previous.field in p ||
          (previous.field === "franchiseIds" &&
            p.sourceNames &&
            p.sourceNames.series.length <= 1) ||
          (previous.field === "studioIds" &&
            p.sourceNames &&
            p.sourceNames.studios.length <= 1))
          ? null
          : previous,
      );
      set((old) => ({ ...old, ...p }));
    },
  });
  const names = (ids: string[] = []) =>
    ids.map((id) => relations[id]?.name || "未命名资料");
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
                if (validate(true)) askReview(true);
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
              <DraftFile
                row={row}
                hasInbox={hasInbox}
                locked={locked || row.revision !== baseline.revision}
                onTargetSaved={targetSaved}
              />
            ),
          source: (
            <SourceReview
              row={row.revision === baseline.revision ? row : baseline}
              changed={adopt}
              locked={dirty || busy}
            />
          ),
        }}
      />
      {review && (
        <DraftReviewDialog
          row={{
            ...baseline,
            fields: d,
            categoryName,
            actors: names(d.actorIds),
            directors: names(d.directorIds),
            series: names(d.franchiseIds),
          }}
          busy={busy}
          dirty={dirty}
          blocked={blocked}
          close={() => !busy && askReview(false)}
          confirm={() => void save(true)}
        />
      )}
    </>
  );
}
