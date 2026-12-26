import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { StoragePicker, useStorage } from "../storage/StoragePicker";
import { useId, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { UNSORTED_CATEGORY_ID } from "@video-x/contracts/category";
import {
  Alert,
  Button,
  Checkbox,
  Descriptions,
  Field,
  Input,
  Select,
  Table,
  Tag,
  Tooltip,
} from "@video-x/glass-ui";
type Row = Schemas["ImportRow"];
type Lookup = Schemas["SourceLookup"];
type Key = Schemas["ApplyLookup"]["fields"][number];
const labels: Record<Key, string> = {
  title: "片名",
  identifier: "编号",
  releaseDate: "发行日期",
  posterId: "封面",
  actors: "演员",
  directors: "导演",
  series: "系列",
  studios: "片商",
  tags: "标签",
  summary: "简介",
  supportsChinese: "中文支持",
};
const keys = Object.keys(labels) as Key[];
const present = (v: unknown) =>
  v !== null &&
  v !== undefined &&
  v !== "" &&
  (!Array.isArray(v) || v.length > 0);
export const fetching = (l?: Lookup | null) =>
  l?.state === "queued" || l?.state === "running";
const stateLabels = {
  queued: "等待抓取",
  running: "抓取中",
  failed: "抓取失败",
  choices: "待选影片",
  succeeded: "已返回候选",
};
function SourceFacts({
  lookup,
  onSearch,
  locked,
}: {
  lookup: Lookup;
  onSearch?: () => void;
  locked: boolean;
}) {
  const c = lookup.candidate;
  return (
    <div className="source-facts">
      <div className="source-heading">
        <strong>{lookupLabel(lookup)}</strong>
        {c && <Tag>来源剧照 {c.previews?.length ?? 0} 张</Tag>}
        <div className="glass-actions">
          {c?.url && (
            <Button
              href={c.url}
              target="_blank"
              rel="noreferrer"
              variant="link"
              size="sm"
            >
              查看来源详情 ↗
            </Button>
          )}
          {onSearch && (
            <Button
              size="sm"
              variant="ghost"
              disabled={locked || fetching(lookup)}
              onClick={onSearch}
            >
              {fetching(lookup) ? "正在抓取…" : "重新查询"}
            </Button>
          )}
        </div>
      </div>
      {c &&
        [true, false].map((available) => (
          <div className="source-summary" key={String(available)}>
            <span>{available ? "已取得" : "未取得"}</span>
            <span>
              {keys
                .filter((k) => present(c[k]) === available)
                .map((k) => labels[k])
                .join("、") || "无"}
            </span>
          </div>
        ))}
      {lookup.message && (
        <Alert tone={lookup.state === "failed" ? "danger" : "neutral"}>
          {lookup.message}
        </Alert>
      )}
    </div>
  );
}
const defaultQuery = (r: Row) =>
  r.javdbUrl ||
  (!r.localIdentifier && r.fields.identifier) ||
  r.fields.title.match(
    /(?:^|[^A-Za-z0-9])([A-Za-z]{2,12}[-_ ]\d{2,8})(?!\d)/,
  )?.[1] ||
  r.fields.title;
export function saveJavdbUrl(row: Row, value: string) {
  return unwrap(
    api.PUT("/api/imports/{id}/javdb-url", {
      params: { path: { id: row.id } },
      body: { url: value.trim() || null, expectedRevision: row.revision },
    }),
  );
}
function useProviders() {
  return useQuery({
    queryKey: ["metadata-providers"],
    queryFn: () => unwrap(api.GET("/api/sources")),
  });
}
export function LookupForm({
  dialog = false,
  rows,
  finish,
}: {
  dialog?: boolean;
  rows: Row[];
  finish: () => void;
}) {
  const source = useProviders(),
    cache = useQueryClient();
  const [code, choose] = useState(""),
    [queries, set] = useState<Record<string, string>>(() =>
      Object.fromEntries(rows.map((r) => [r.id, defaultQuery(r)])),
    ),
    [done, mark] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const provider = code || source.data?.[0]?.code || "";
  const formId = useId();
  const providerId = formId + "-provider";
  const single = rows.length === 1 ? rows[0] : undefined;
  const link = single ? (queries[single.id]?.trim() ?? "") : "";
  async function saveOnly(row: Row) {
    wait(true);
    fail("");
    try {
      const updated = await saveJavdbUrl(row, link);
      cache.setQueryData(["intake", "draft", row.id], updated);
      set({ [row.id]: defaultQuery(updated) });
      await cache.invalidateQueries({ queryKey: ["intake"] });
      finish();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function submit() {
    wait(true);
    fail("");
    try {
      for (const row of rows.filter((r) => !done.includes(r.id))) {
        await unwrap(
          api.POST("/api/imports/{id}/lookup", {
            params: { path: { id: row.id } },
            body: {
              provider,
              query: queries[row.id]!.trim(),
              expectedRevision: row.revision,
            },
          }),
        );
        mark((old) => [...old, row.id]);
      }
      await cache.invalidateQueries({ queryKey: ["intake"] });
      finish();
    } catch (e) {
      fail((e as Error).message);
      void cache.invalidateQueries({ queryKey: ["intake"] });
    } finally {
      wait(false);
    }
  }
  const actions = (
    <>
      <RequestError error={error || source.error} />
      <div className={dialog ? "glass-actions" : "intake-action-footer"}>
        {dialog && (
          <Button variant="ghost" disabled={busy} onClick={finish}>
            取消
          </Button>
        )}
        {single &&
          provider === "javdb" &&
          link !== (single.javdbUrl ?? "") &&
          (/^https?:/i.test(link) || (!link && single.javdbUrl)) && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => void saveOnly(single)}
            >
              {link ? "只保存链接" : "清除已存链接"}
            </Button>
          )}
        <Button
          type="submit"
          form={formId}
          variant="primary"
          loading={busy}
          disabled={!provider || rows.some((r) => !queries[r.id]?.trim())}
        >
          开始抓取{rows.length > 1 ? " · " + rows.length + " 条" : ""}
        </Button>
      </div>
    </>
  );
  const form = (
    <form
      id={formId}
      className="lookup-form"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Field label="资料来源" htmlFor={providerId}>
        <Select
          id={providerId}
          label="资料来源"
          value={provider}
          disabled={busy}
          options={(source.data ?? []).map((p) => ({
            value: p.code,
            label: p.name,
          }))}
          onValueChange={choose}
        />
      </Field>
      {rows.map((r) => (
        <Field
          key={r.id}
          label={rows.length === 1 ? "编号、片名或详情页 URL" : r.fields.title}
          htmlFor={formId + "-" + r.id}
          required
        >
          <Input
            id={formId + "-" + r.id}
            required
            maxLength={420}
            disabled={busy || done.includes(r.id)}
            value={queries[r.id] ?? ""}
            onChange={(e) => set({ ...queries, [r.id]: e.target.value })}
          />
        </Field>
      ))}
      <small>
        抓取成功后，剧照会自动去重并追加到草稿，已有剧照和顺序保留。其他字段需手动采用。
      </small>
      {!dialog && actions}
    </form>
  );
  return dialog ? (
    <FormDialog
      width={520}
      className="intake-action-dialog"
      title={"抓取所选 " + rows.length + " 条草稿"}
      close={() => !busy && finish()}
      footer={actions}
    >
      {form}
    </FormDialog>
  ) : (
    form
  );
}
export function draftNames(row: Row, key: "actors" | "directors" | "series") {
  return [...(row[key] ?? []), ...(row.fields.sourceNames?.[key] ?? [])];
}

function current(
  r: Row,
  k: Key,
): string | string[] | boolean | null | undefined {
  const f = r.fields,
    n = f.sourceNames;
  switch (k) {
    case "actors":
    case "directors":
    case "series":
      return draftNames(r, k);
    case "studios":
    case "tags": {
      const ids = k === "tags" ? f.tagIds : f.studioIds;
      return [
        ...(ids?.length ? ["已关联 " + ids.length + " 项"] : []),
        ...(n?.[k] ?? []),
      ];
    }
    case "releaseDate":
      return f.releaseDate || f.releaseYear?.toString();
    default:
      return f[k];
  }
}
export function DraftCoverage({
  row,
  compact,
}: {
  row: Row;
  compact?: boolean;
}) {
  const candidate = row.lookup?.candidate;
  const saved: string[] = [],
    proposed: string[] = [],
    missing: string[] = [];
  for (const k of keys) {
    const draft = current(row, k),
      offer = candidate?.[k];
    if (present(draft)) saved.push(labels[k]);
    if (
      present(offer) &&
      !row.lookup?.appliedFields.includes(k) &&
      JSON.stringify(offer) !== JSON.stringify(draft)
    )
      proposed.push(labels[k]);
    if (!present(draft) && !present(offer)) missing.push(labels[k]);
  }
  (row.fields.categoryId === UNSORTED_CATEGORY_ID ? missing : saved).push(
    "分类",
  );
  const groups = (
    [
      {
        key: "saved",
        name: "已有",
        values: saved,
        tone: "success",
        show: true,
      },
      {
        key: "proposed",
        name: "待采用",
        values: proposed,
        tone: "accent",
        show: !!candidate,
      },
      {
        key: "missing",
        name: candidate ? "仍缺" : "待补",
        values: missing,
        tone: "warning",
        show: !!missing.length,
      },
    ] as const
  ).filter((group) => group.show);
  if (!compact)
    return (
      <Descriptions
        items={groups.map(({ key, name, values, tone }) => ({
          key,
          label: (
            <Tag variant="status" tone={tone}>
              {name}
            </Tag>
          ),
          value: values.join("、") || "—",
        }))}
      />
    );
  return (
    <div className="field-coverage">
      {groups.map(({ key, name, values }) =>
        key === "missing" && candidate ? (
          <span key={key} className="queue-missing-fields">
            <b>{name}</b>
            <span>
              {values.map((label, index) => (
                <span key={label}>
                  {label}
                  {index < values.length - 1 && "、"}
                </span>
              ))}
            </span>
          </span>
        ) : (
          <Tooltip key={key} label={name + " · " + (values.join("、") || "无")}>
            <span tabIndex={0} className="queue-field-list" data-kind={key}>
              {name} <b>{values.length}</b>
            </span>
          </Tooltip>
        ),
      )}
      {!missing.length && (
        <span className="queue-sub queue-complete">资料齐全</span>
      )}
    </div>
  );
}
export function FieldPreview({ row }: { row: Row }) {
  return (
    <div className="field-preview">
      {keys.map((k) => (
        <div key={k}>
          <small>{labels[k]}</small>
          <div>
            <Display field={k} value={current(row, k)} />
          </div>
          {present(row.lookup?.candidate?.[k]) && (
            <small>
              候选　
              <Display field={k} value={row.lookup?.candidate?.[k]} />
            </small>
          )}
        </div>
      ))}
    </div>
  );
}
export function lookupSource(lookup?: Lookup | null) {
  return lookup?.provider === "javdb"
    ? "JavDB"
    : lookup?.provider || "本地资料";
}
export function lookupState(lookup: Lookup) {
  return stateLabels[lookup.state];
}
export function lookupLabel(lookup?: Lookup | null) {
  return lookup
    ? lookupSource(lookup) + " · " + lookupState(lookup)
    : "本地资料";
}
function Display({
  value,
  field,
}: {
  value: ReturnType<typeof current>;
  field: Key;
}) {
  if (!present(value)) return <>—</>;
  if (field === "posterId")
    return (
      <img alt="封面" className="lookup-poster" src={"/api/art/" + value} />
    );
  return (
    <>
      {Array.isArray(value)
        ? value.join("、")
        : typeof value === "boolean"
          ? value
            ? "支持"
            : "不支持"
          : value}
    </>
  );
}
function Proposal({
  row,
  changed,
  locked,
}: {
  row: Row;
  changed: (r: Row) => void;
  locked: boolean;
}) {
  const groupId = useId();
  const manual = (key: Key) =>
    (key === "series" && !!row.fields.franchiseIds?.length) ||
    (key === "studios" && !!row.fields.studioIds?.length);
  const l = row.lookup!,
    c = l.candidate!,
    cache = useQueryClient();
  const [chosen, choose] = useState<Key[]>(() =>
      keys.filter(
        (k) =>
          !manual(k) &&
          present(c[k]) &&
          !present(current(row, k)) &&
          !l.appliedFields.includes(k),
      ),
    ),
    [busy, wait] = useState(false),
    [err, fail] = useState(""),
    [message, say] = useState("");
  async function apply() {
    wait(true);
    fail("");
    try {
      const r = await unwrap(
        api.POST("/api/imports/{id}/lookup/apply", {
          params: { path: { id: row.id } },
          body: {
            lookupId: l.id,
            expectedRevision: row.revision,
            fields: chosen,
          },
        }),
      );
      changed(r);
      choose([]);
      say("所选字段已写入草稿，等待人工核对。");
      await cache.invalidateQueries({ queryKey: ["intake"] });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      {((c.previews?.length ?? 0) > 0 || (c.references?.length ?? 0) > 0) && (
        <details className="source-refs">
          <summary>来源链接与剧照</summary>
          <div>
            {c.references?.map((x, i) => (
              <Button
                variant="link"
                size="sm"
                key={i}
                href={x.url}
                target="_blank"
                rel="noreferrer"
              >
                {labels[x.kind]} · {x.name}
              </Button>
            ))}
          </div>
          <div>
            {c.previews?.map((url, i) => (
              <Button
                variant="link"
                size="sm"
                key={url}
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                剧照 {i + 1}
              </Button>
            ))}
          </div>
        </details>
      )}
      <div className="lookup-comparison">
        <div className="source-heading">
          <strong>选择采用的字段</strong>
          <Tag>已选 {chosen.length} 项</Tag>
        </div>
        <p className="ig-dialog-note">
          只更新勾选字段。演员、导演和标签会追加到草稿。系列和片商各限一项，多个候选请在「归类与关联」中选择。
          {(manual("series") || manual("studios")) &&
            "要改用来源值，请先移除对应的手选项并保存。"}
        </p>
        <Table
          label="来源字段对比"
          rows={keys.map((key) => ({ key }))}
          rowKey={({ key }) => key}
          isRowSelected={({ key }) => chosen.includes(key)}
          columns={[
            {
              key: "field",
              title: "采用字段",
              width: 102,
              render: ({ key }) => (
                <Checkbox
                  id={groupId + key}
                  aria-label={"采用" + labels[key]}
                  label={labels[key]}
                  disabled={locked || busy || !present(c[key]) || manual(key)}
                  checked={chosen.includes(key)}
                  onCheckedChange={(checked) =>
                    choose(
                      checked
                        ? [...chosen, key]
                        : chosen.filter((x) => x !== key),
                    )
                  }
                />
              ),
            },
            {
              key: "saved",
              title: "当前草稿",
              render: ({ key }) => (
                <label htmlFor={groupId + key}>
                  <Display field={key} value={current(row, key)} />
                </label>
              ),
            },
            {
              key: "candidate",
              title: "来源候选",
              render: ({ key }) => (
                <label htmlFor={groupId + key}>
                  <Display field={key} value={c[key]} />
                </label>
              ),
            },
          ]}
        />
      </div>
      <RequestError error={err} />
      {message && <Alert tone="success">{message}</Alert>}
      <Button
        type="button"
        disabled={locked || busy || !chosen.length}
        variant="primary"
        size="sm"
        onClick={() => void apply()}
      >
        采用所选到草稿
      </Button>
    </>
  );
}
export function SourceReview({
  row,
  changed,
  locked = false,
}: {
  row: Row;
  changed: (r: Row) => void;
  locked?: boolean;
}) {
  const l = row.lookup,
    cache = useQueryClient();
  const [search, show] = useState(false),
    [busy, wait] = useState(false),
    [err, fail] = useState("");
  async function pick(url: string) {
    wait(true);
    fail("");
    try {
      await unwrap(
        api.POST("/api/imports/{id}/lookup", {
          params: { path: { id: row.id } },
          body: {
            provider: l!.provider,
            query: url,
            expectedRevision: row.revision,
          },
        }),
      );
      await cache.invalidateQueries({ queryKey: ["intake"] });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="lookup-panel">
      {l && (
        <SourceFacts
          lookup={l}
          onSearch={search ? undefined : () => show(true)}
          locked={locked}
        />
      )}
      {locked && <Alert>请先保存当前编辑，再查询或采用来源资料。</Alert>}
      <RequestError error={err} />
      {l?.state === "choices" && (
        <section>
          <h3>选择匹配影片</h3>
          {l.choices.map((x) => (
            <Button
              className="lookup-choice"
              key={x.url}
              disabled={locked || busy}
              onClick={() => void pick(x.url)}
            >
              {x.identifier} · {x.title}
            </Button>
          ))}
        </section>
      )}
      {(search || !l) && !locked && (
        <LookupForm
          key={l?.id || "new"}
          rows={[row]}
          finish={() => show(false)}
        />
      )}
      {l?.candidate && (
        <Proposal
          key={[
            l.id,
            !!row.fields.franchiseIds?.length,
            !!row.fields.studioIds?.length,
          ].join(":")}
          row={row}
          changed={changed}
          locked={locked}
        />
      )}
    </div>
  );
}
export function QueueSource({
  id,
  close,
  changed,
}: {
  id: string;
  close: () => void;
  changed?: (row: Row) => void;
}) {
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ["intake", "draft", id],
    queryFn: () =>
      unwrap(api.GET("/api/imports/{id}", { params: { path: { id } } })),
    refetchInterval: (q) => (fetching(q.state.data?.lookup) ? 900 : false),
  });
  return (
    <FormDialog
      title={
        (q.data?.lookup?.candidate ? "核对字段 · " : "在线抓取 · ") +
        (q.data?.fields.title ?? "读取中")
      }
      close={close}
    >
      <div className="intake-form">
        <RequestError error={q.error} />
        {q.data && (
          <SourceReview
            row={q.data}
            changed={(r) => {
              cache.setQueryData(["intake", "draft", id], r);
              changed?.(r);
            }}
          />
        )}
      </div>
    </FormDialog>
  );
}
export function BindForm({
  row,
  changed,
  locked = false,
}: {
  row: Row;
  changed: (r: Row) => void;
  locked?: boolean;
}) {
  const cache = useQueryClient();
  const pathId = useId();
  const [path, set] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const storage = useStorage(),
    [pick, choose] = useState(false);
  async function bind() {
    wait(true);
    fail("");
    try {
      const r = await unwrap(
        api.POST("/api/imports/{id}/file", {
          params: { path: { id: row.id } },
          body: { relativePath: path.trim(), expectedRevision: row.revision },
        }),
      );
      changed(r);
      await cache.invalidateQueries({ queryKey: ["intake"] });
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (pick)
    return (
      <StoragePicker
        bind={row}
        close={() => choose(false)}
        finished={(_, r) => {
          choose(false);
          if (r) changed(r);
        }}
      />
    );
  return (
    <form
      className="source-form"
      onSubmit={(e) => {
        e.preventDefault();
        void bind();
      }}
    >
      {storage.data?.inbox && (
        <Button
          variant="ghost"
          type="button"
          disabled={busy || locked}
          onClick={() => choose(true)}
        >
          从 {storage.data.inbox} 选择
        </Button>
      )}
      <Field label="媒体目录中的文件" htmlFor={pathId} required>
        <Input
          id={pathId}
          value={path}
          onChange={(e) => set(e.target.value)}
          placeholder="例如：旅行/上集.mp4"
          maxLength={2048}
          required
        />
      </Field>
      <p className="ig-dialog-note">
        {locked
          ? "请先保存当前编辑。"
          : "支持 MP4、MKV。若扫描已为此文件生成未经编辑的草稿，会合并到当前草稿。"}
      </p>
      <RequestError error={error} />
      <Button
        type="submit"
        variant="primary"
        size="sm"
        disabled={busy || locked || !path.trim()}
      >
        绑定并读取文件
      </Button>
    </form>
  );
}
