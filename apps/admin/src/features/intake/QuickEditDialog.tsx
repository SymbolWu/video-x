import { useId, useState } from "react";
import { api, ApiError, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Radio } from "@video-x/glass-ui";
import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useRelationLabels } from "../film-editor/relationChoices";
import { useDraftForm } from "../film-editor/useDraftForm";
import { useIssueFocus, type FieldIssue } from "../film-editor/FilmWorkspace";
import { batchBlocker, type Row } from "./queueModel";
import "./quick-edit.css";

export type QuickEdit = (row: Row, issue?: FieldIssue) => void;

export type QueueEdit = { row: Row; target?: FieldIssue };
export function QuickEditDialog({
  row,
  target,
  categories,
  close,
  update,
}: QueueEdit & {
  categories: Schemas["Category"][];
  close: () => void;
  update: (next: Row) => void;
}) {
  const [baseline, setBaseline] = useState(row);
  const field = target?.field;
  const relation =
    field === "franchiseIds" || field === "studioIds" ? field : null;
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, fail] = useState("");
  const [initialFocus, setInitialFocus] = useState<Pick<
    FieldIssue,
    "field"
  > | null>(target ?? { field: "title" });
  const { common, locked, validate, dirty, saveChanges, issue, reset, set } =
    useDraftForm({
      baseline,
      categories,
      busy,
      fail,
      onChange: () => setInitialFocus(null),
    });
  useIssueFocus(relation ? null : (issue ?? initialFocus));

  async function save() {
    if (locked || !dirty || conflict) return;
    if (!validate()) return;
    setBusy(true);
    try {
      update(await saveChanges());
      close();
    } catch (err) {
      if (err instanceof ApiError && err.code === "REVISION_CONFLICT") {
        setConflict(true);
      } else fail((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function reload() {
    setBusy(true);
    try {
      const latest = await unwrap(
        api.GET("/api/imports/{id}", {
          params: { path: { id: row.id } },
        }),
      );
      update(latest);
      if (relation || batchBlocker(latest)) return close();
      setBaseline(latest);
      reset(latest.fields);
      setConflict(false);
      fail("");
    } catch (err) {
      fail((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      title={
        relation
          ? relation === "studioIds"
            ? "选择片商"
            : "选择系列"
          : "快捷编辑 · 基本资料"
      }
      width={relation ? 480 : 680}
      className="quick-edit-dialog"
      close={() => !locked && close()}
      footer={
        <>
          <RequestError error={error} />
          <div className="quick-edit-footer">
            <small role="status">
              {conflict
                ? "草稿已在其他位置更新。重新读取会替换当前输入。"
                : baseline.reviewed
                  ? "保存后需要重新核对。"
                  : "保存后仍需人工核对。"}
            </small>
            <div className="glass-actions">
              <Button variant="ghost" disabled={locked} onClick={close}>
                取消
              </Button>
              <Button
                variant="primary"
                loading={busy}
                disabled={locked || (!conflict && !dirty)}
                onClick={conflict ? reload : save}
              >
                {conflict ? "重新读取" : "保存草稿"}
              </Button>
            </div>
          </div>
        </>
      }
    >
      <div className="quick-edit" inert={busy}>
        <div className="quick-edit-identity">
          <strong>{baseline.fields.title}</strong>
          <span>
            {[baseline.fields.identifier, baseline.relativePath || "未绑定文件"]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        {relation ? (
          <ResolveRelation row={baseline} field={relation} choose={set} />
        ) : (
          common.basic
        )}
      </div>
    </FormDialog>
  );
}

// Only the conflicting values are offered. Keep all other fields from this revision.
function ResolveRelation({
  row,
  field,
  choose,
}: {
  row: Row;
  field: "studioIds" | "franchiseIds";
  choose: (fields: Row["fields"]) => void;
}) {
  const name = useId();
  const [selected, select] = useState<string>();
  const { fields } = row;
  const ids = fields[field] ?? [];
  const kind = field === "studioIds" ? "studios" : "series";
  const labels = useRelationLabels(kind, ids);
  const source = fields.sourceNames;
  const options = ids.length
    ? ids.map((id, i) =>
        kind === "studios" ? labels.data?.[id] : row.series[i],
      )
    : (source?.[kind] ?? []);
  return (
    <div
      className="resolve-relation"
      role="radiogroup"
      aria-label="选择要保留的资料"
    >
      <strong>
        请选择要保留的{kind === "studios" ? "一家片商" : "一个系列"}
      </strong>
      {options.map((label, i) => {
        const value = ids[i] ?? label;
        return (
          <Radio
            key={value}
            name={name}
            checked={!!value && selected === value}
            disabled={!label}
            label={label || (labels.isFetching ? "读取中…" : "无法读取名称")}
            onCheckedChange={() => {
              select(value);
              choose({
                ...fields,
                [field]: ids.length ? [ids[i]] : [],
                ...(source && {
                  sourceNames: { ...source, [kind]: ids.length ? [] : [label] },
                }),
              });
            }}
          />
        );
      })}
      <RequestError error={labels.error} />
      {labels.isError && (
        <Button onClick={() => void labels.refetch()}>重新读取</Button>
      )}
    </div>
  );
}
