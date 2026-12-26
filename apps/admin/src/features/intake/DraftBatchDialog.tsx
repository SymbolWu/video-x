import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Progress, Tag, Checkbox, Segmented } from "@video-x/glass-ui";
import { FormDialog } from "../../shared/FormDialog";
import { useLeaveGuard } from "../film-editor/FilmWorkspace";
import { frameSampleCount } from "../film-editor/artworkFrames";
import {
  generateForDraft,
  skipReason,
  coverPlan,
  type ImageAction,
} from "./batchStills";
import type { Row, BatchResult } from "./queueModel";
import {
  fillMetadata,
  metadataSkip,
  useDatePreview,
  type MetadataAction,
} from "./batchMetadata";
import { RelationPicker } from "../film-editor/RelationPicker";
import type { RelationItem } from "../film-editor/relationChoices";
import type { Schemas } from "@video-x/sdk-ts";
import "./draft-batch.css";

type Props = {
  rows: Row[];
  update: (row: Row) => void;
  close: () => void;
};

type Action = MetadataAction | ImageAction;
function chineseLabel(value: boolean | null | undefined) {
  return value == null ? "未标注" : value ? "支持" : "不支持";
}
export type DraftBatch = { kind: Action["kind"]; rows: Row[] };
const labels = {
  identifier: {
    title: "批量生成编号",
    pending: "待生成",
    start: "确认生成",
    verb: "生成",
  },
  covers: {
    title: "批量设置封面",
    pending: "待生成",
    start: "开始生成",
    verb: "生成",
  },
  chinese: {
    title: "批量设置中文支持",
    pending: "待修改",
    start: "确认设置",
    verb: "设置",
  },
  stills: {
    title: "批量从视频生成剧照",
    pending: "待生成",
    start: "开始生成",
    verb: "生成",
  },
  date: {
    title: "批量补发行日期",
    pending: "待填写",
    start: "确认填写",
    verb: "填写",
  },
  actors: {
    title: "批量添加演员",
    pending: "待添加",
    start: "确认添加",
    verb: "添加",
  },
};

export function DraftBatchDialog({
  kind,
  categories,
  ...props
}: Props &
  DraftBatch & {
    categories: Schemas["Category"][];
  }) {
  const [actors, setActors] = useState<RelationItem[]>([]);
  const [picking, pick] = useState(kind === "actors");
  if (picking) {
    const selected = new Map(actors.map((a) => [a.id, a]));
    return (
      <RelationPicker
        kind="actors"
        title="批量添加演员"
        requireSelection
        categories={categories}
        categoryId=""
        ids={[...selected.keys()]}
        itemForId={(id) => selected.get(id)!}
        dismiss={() => (actors.length ? pick(false) : props.close())}
        confirm={(ids, added) => {
          for (const item of added) selected.set(item.id, item);
          if (!ids.length) return props.close();
          setActors(ids.map((id) => selected.get(id)!));
          pick(false);
        }}
      />
    );
  }
  return (
    <BatchReview
      {...props}
      initial={
        kind === "actors"
          ? { kind, actors }
          : kind === "covers"
            ? { kind, overwrite: false }
            : kind === "chinese"
              ? { kind, value: true }
              : { kind }
      }
      reselect={() => pick(true)}
    />
  );
}

function BatchReview({
  rows,
  update,
  close,
  initial,
  reselect,
}: Props & { initial: Action; reselect: () => void }) {
  const [action, setAction] = useState(initial);
  const imageAction = action.kind === "stills" || action.kind === "covers";
  const label = labels[action.kind];
  const dates = useDatePreview(rows, action.kind === "date");
  const cache = useQueryClient();
  const [outcome, setResults] = useState<Record<string, BatchResult>>({});
  const [current, setCurrent] = useState<{ row: Row; text: string }>();
  const [stopping, setStopping] = useState(false);
  const [started, setStarted] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const uploads = useRef(new Map<string, Map<number, string>>());
  const running = !!current;
  useLeaveGuard(running, running);
  useEffect(() => () => controller.current?.abort(), []);

  const results = { ...outcome };
  for (const row of rows) {
    if (results[row.id]) continue;
    const reason = imageAction
      ? skipReason(row, action)
      : metadataSkip(row, action);
    if (reason) results[row.id] = { state: "skipped", detail: reason };
  }
  for (const [id, preview] of Object.entries(dates)) {
    if ("error" in preview)
      results[id] = { state: "skipped", detail: "无法读取日期" };
  }
  const outcomes = Object.values(results);
  const saved = outcomes.filter((r) => r.state === "saved").length;
  const skipped = outcomes.filter((r) => r.state === "skipped").length;
  const failed = outcomes.length - saved - skipped;
  const pending = rows.filter(
    ({ id }) => !results[id] || results[id].state === "failed",
  );
  const loading =
    action.kind === "date" && pending.some((row) => !dates[row.id]);
  const total = rows.length - skipped;
  function stop() {
    controller.current?.abort();
    setStopping(true);
  }
  async function run() {
    if (loading || controller.current || !pending.length) return;
    const abort = new AbortController();
    controller.current = abort;
    setStarted(true);
    if (failed) {
      setResults((old) =>
        Object.fromEntries(
          Object.entries(old).filter(([, result]) => result.state !== "failed"),
        ),
      );
    }
    try {
      for (const row of pending) {
        if (abort.signal.aborted) break;
        const progress = (text: string) => setCurrent({ row, text });
        progress(imageAction ? "正在检查" : "正在保存");
        let result: BatchResult;
        try {
          if (imageAction) {
            const uploaded =
              uploads.current.get(row.id) ?? new Map<number, string>();
            uploads.current.set(row.id, uploaded);
            result = await generateForDraft(
              row,
              action,
              abort.signal,
              uploaded,
              progress,
              update,
            );
            uploads.current.delete(row.id);
          } else {
            result = await fillMetadata(row, action, dates[row.id], update);
          }
        } catch (error) {
          if (abort.signal.aborted && imageAction) break;
          result = { state: "failed", detail: (error as Error).message };
        }
        setResults((old) => ({ ...old, [row.id]: result }));
      }
    } finally {
      await cache.invalidateQueries({ queryKey: ["intake"] });
      controller.current = null;
      setStopping(false);
      setCurrent(undefined);
    }
  }

  return (
    <FormDialog
      title={label.title}
      width={620}
      close={running ? stop : close}
      footer={
        <div className="glass-actions">
          {running ? (
            <Button loading={stopping} onClick={stop}>
              {stopping ? "正在停止" : "停止" + label.verb}
            </Button>
          ) : (
            <>
              {action.kind === "actors" && !started && (
                <Button variant="ghost" onClick={reselect}>
                  重新选择
                </Button>
              )}
              <Button
                variant={pending.length ? "ghost" : "primary"}
                onClick={close}
              >
                {started || !pending.length ? "完成" : "取消"}
              </Button>
              {!!pending.length && (
                <Button variant="primary" disabled={loading} onClick={run}>
                  {!started
                    ? loading
                      ? "读取日期中"
                      : label.start
                    : failed === pending.length
                      ? "重试失败项"
                      : "继续" + label.verb}
                  （{pending.length}）
                </Button>
              )}
            </>
          )}
        </div>
      }
    >
      <div className="draft-batch">
        <div role="status">
          <strong>已选 {rows.length} 项</strong>
          {started ? (
            <>
              {" "}
              · 已保存 {saved} 项 · 失败 {failed} 项
            </>
          ) : (
            <>
              {" "}
              · {label.pending} {pending.length} 项
            </>
          )}{" "}
          · 跳过 {skipped} 项
        </div>
        {!started && action.kind === "chinese" && (
          <Segmented
            label="中文支持"
            block
            value={String(action.value)}
            options={[
              { value: "true", label: "支持" },
              { value: "false", label: "不支持" },
              { value: "null", label: "未标注" },
            ]}
            onValueChange={(value) =>
              setAction({
                kind: "chinese",
                value: value === "null" ? null : value === "true",
              })
            }
          />
        )}
        {!started && action.kind === "covers" && (
          <Checkbox
            label="覆盖已有封面"
            checked={action.overwrite}
            onCheckedChange={(overwrite) =>
              setAction({ kind: "covers", overwrite })
            }
          />
        )}
        {!started ? (
          <div className="draft-batch-hint">
            {action.kind === "identifier" ? (
              pending.length ? (
                "只给缺少编号的草稿生成不同的 VX 本地编号，已有编号会跳过。生成后逐条保存，需重新核对。"
              ) : (
                "没有需要生成编号的草稿，请查看下方原因。"
              )
            ) : action.kind === "date" ? (
              "优先使用文件加入当前文件夹的日期，读不到时使用平台首次扫描日期。已有日期或年份的草稿会跳过，填写后需重新核对。"
            ) : action.kind === "actors" ? (
              "按选择顺序追加到原演员之后。草稿已有任意一位所选演员时，整条跳过。添加后需重新核对。"
            ) : action.kind === "chinese" ? (
              "统一设为「" +
              chineseLabel(action.value) +
              "」，标记相同的草稿会跳过。更改后需重新核对。"
            ) : action.kind === "covers" ? (
              <>
                取每个视频自动选帧的第一张，居中裁剪为横版封面（16∶9）和竖版海报（2∶3）。
                {action.overwrite
                  ? "已有横竖图都会被替换。"
                  : "只补缺图，已有横竖图的草稿会跳过。"}
                保存后需重新核对。
              </>
            ) : pending.length ? (
              <>
                每个视频自动选取最多 {frameSampleCount}{" "}
                张，已有剧照的草稿会跳过。生成后逐条保存，已确认的草稿需重新核对。
              </>
            ) : rows.every((row) => row.fields.stillIds?.length) ? (
              "所选草稿都已有剧照，无需生成。"
            ) : (
              "没有可生成剧照的草稿，请查看下方原因。"
            )}
          </div>
        ) : (
          <>
            <Progress
              label={label.title + "进度"}
              value={total ? Math.round(((saved + failed) * 100) / total) : 100}
            />
            <div className="draft-batch-hint" role="status">
              {current
                ? stopping
                  ? "正在停止，已提交的草稿会保存。"
                  : current.text + " · " + current.row.fields.title
                : pending.length > failed
                  ? "已停止，已保存的内容会保留。"
                  : failed
                    ? "部分草稿处理失败，可重试失败项。"
                    : "处理完成，已保存的草稿待核对。"}
            </div>
          </>
        )}
        {action.kind === "actors" && (
          <div className="draft-batch-actors">
            {action.actors.map((actor) => (
              <Tag key={actor.id} tone="accent">
                {actor.name}
              </Tag>
            ))}
          </div>
        )}
        <ul aria-label={label.title + "明细"}>
          {rows.map((row) => {
            const result = results[row.id];
            const preview = dates[row.id];
            const active = current?.row.id === row.id;
            const error = !active && result?.state === "failed";
            return (
              <li key={row.id}>
                <div>
                  <strong>{row.fields.title}</strong>
                  <small>{row.relativePath}</small>
                  {action.kind === "chinese" && (
                    <span>
                      {chineseLabel(row.fields.supportsChinese)} →{" "}
                      {chineseLabel(action.value)}
                    </span>
                  )}
                  {action.kind === "covers" && result?.state !== "skipped" && (
                    <span>{coverPlan(row, action.overwrite)}</span>
                  )}
                  {action.kind === "identifier" && row.fields.identifier && (
                    <span>{row.fields.identifier}</span>
                  )}
                  {action.kind === "date" &&
                    (preview && "date" in preview ? (
                      <span>
                        {preview.date} ·{" "}
                        {preview.source === "folder"
                          ? "文件夹添加日期"
                          : "平台首次扫描日期"}
                      </span>
                    ) : (
                      row.fields.releaseDate ||
                      row.fields.releaseYear ||
                      (!result && <small>正在读取日期…</small>)
                    ))}
                  {action.kind === "actors" && (
                    <small>
                      原有演员 ·{" "}
                      {[
                        ...row.actors,
                        ...(row.fields.sourceNames?.actors ?? []),
                      ].join("、") || "未填写"}
                    </small>
                  )}
                  {error && <small>{result.detail}</small>}
                  {preview && "error" in preview && (
                    <small>{preview.error}</small>
                  )}
                </div>
                <Tag
                  variant="status"
                  dot
                  tone={
                    active
                      ? "accent"
                      : error
                        ? "danger"
                        : result?.state === "saved"
                          ? "success"
                          : "neutral"
                  }
                >
                  {active
                    ? current.text
                    : error
                      ? "失败"
                      : result?.state === "skipped"
                        ? "跳过 · " + result.detail
                        : (result?.detail ?? label.pending)}
                </Tag>
              </li>
            );
          })}
        </ul>
      </div>
    </FormDialog>
  );
}
