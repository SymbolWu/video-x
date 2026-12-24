import { useId, useState } from "react";
import { Button, Field, Icon, Popover, Textarea } from "@video-x/glass-ui";
import { api, ApiError, unwrap } from "@video-x/sdk-ts";
import { batchBlocker, type Row } from "./queueModel";

type Props = {
  row: Row;
  busy: boolean;
  update: (next: Row) => void;
};

export function DraftTitle({
  row,
  busy,
  update,
  edit,
}: Props & { edit: () => void }) {
  return (
    <div className="ig-title">
      <Button
        variant="link"
        size="sm"
        onClick={edit}
        tooltip={
          (row.publishedMediaId ? "打开作品 · " : "编辑草稿 · ") +
          row.fields.title
        }
      >
        <strong>{row.fields.title}</strong>
      </Button>
      {!batchBlocker(row) && (
        <Popover
          label="修改标题"
          trigger={
            <Button
              className="ig-title-edit"
              aria-label={"修改标题 · " + row.fields.title}
              tooltip="修改标题"
              icon={<Icon name="edit" size={14} />}
              size="xs"
              disabled={busy}
            />
          }
        >
          {(close) => (
            <TitleEditor row={row} busy={busy} update={update} close={close} />
          )}
        </Popover>
      )}
    </div>
  );
}

function TitleEditor({
  row,
  busy,
  update,
  close,
}: Props & { close: () => void }) {
  const id = useId();
  // Keep the revision and the original title together even if the queue polls.
  const [initial] = useState(row);
  const [base, setBase] = useState(initial);
  const [value, setValue] = useState(base.fields.title);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState("");
  const title = value.trim();
  const filename = base.relativePath
    .split("/")
    .at(-1)
    ?.replace(/\.[^.]+$/, "");
  const params = { path: { id: base.id } };
  const invalid = !title
    ? "请填写作品标题。"
    : title.length > 1000
      ? "标题最多 1000 个字符。"
      : "";
  const hint =
    base.revision !== initial.revision
      ? "最新标题为「" + base.fields.title + "」。请核对后再保存。"
      : base.reviewed
        ? "修改后需重新核对。"
        : undefined;
  async function save() {
    if (saving || busy || conflict || invalid) return;
    if (title === base.fields.title) return close();
    setSaving(true);
    setError("");
    try {
      const next = await unwrap(
        api.POST("/api/imports/{id}/fill-metadata", {
          params,
          body: { expectedRevision: base.revision, title },
        }),
      );
      update(next);
      close();
    } catch (err) {
      if (err instanceof ApiError && err.code === "REVISION_CONFLICT") {
        setConflict(true);
        setError("草稿已变化，请重新读取后核对标题。");
      } else setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function reload() {
    setSaving(true);
    try {
      const latest = await unwrap(api.GET("/api/imports/{id}", { params }));
      update(latest);
      const reason = batchBlocker(latest);
      if (reason) return setError("草稿" + reason + "，暂时无法修改。");
      setBase(latest);
      setConflict(false);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="ig-title-editor">
      <Field
        label="修改标题"
        htmlFor={id}
        error={conflict ? error : invalid || error}
        hint={hint}
      >
        <Textarea
          id={id}
          data-autofocus
          rows={3}
          maxLength={1000}
          readOnly={saving}
          value={value}
          aria-invalid={!!invalid}
          aria-describedby={
            hint || invalid || error ? id + "-description" : undefined
          }
          onFocus={(event) => {
            const input = event.currentTarget;
            input.setSelectionRange(input.value.length, input.value.length);
          }}
          onChange={(event) => {
            setValue(event.target.value.replace(/[\r\n]+/g, " "));
            if (!conflict) setError("");
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) {
              event.stopPropagation();
              return;
            }
            if (event.key === "Enter") {
              event.preventDefault();
              if (!event.repeat) void save();
            }
            if (event.key === "Escape" && saving) event.stopPropagation();
          }}
        />
      </Field>
      <div className="ig-title-actions">
        {filename && (
          <Button
            variant="link"
            size="sm"
            disabled={saving}
            onClick={() => {
              setValue(filename);
              if (!conflict) setError("");
              document.getElementById(id)?.focus();
            }}
          >
            使用文件名
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={saving} onClick={close}>
          取消
        </Button>
        <Button
          size="sm"
          variant="primary"
          loading={saving}
          disabled={busy || (!conflict && !!invalid)}
          onClick={conflict ? reload : save}
        >
          {conflict ? "重新读取" : "保存"}
        </Button>
      </div>
    </div>
  );
}
