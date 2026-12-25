import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useId, useState } from "react";
import { api, unwrap } from "@video-x/sdk-ts";
import {
  Button,
  Card,
  Field,
  Input,
  Select,
  Segmented,
} from "@video-x/glass-ui";
import { episodeLabel, poster, type Row, type Perform } from "./queueModel";

export function EpisodeGroupDialog({
  initial,
  busy,
  error,
  perform,
  close,
  saved,
}: {
  initial: Row[];
  busy: boolean;
  error: string;
  perform: Perform;
  close: () => void;
  saved: () => void;
}) {
  const first = initial[0]!,
    existingGroup = first.group?.id;
  const [groupRows, setGroupRows] = useState(initial);
  const [groupName, setGroupName] = useState(first.group?.title ?? "");
  const [format, setFormat] = useState<NonNullable<Row["group"]>["format"]>(
    first.group?.format ?? "number",
  );
  const numbered = format === "number";
  const [sourceId, setSourceId] = useState(first.group?.sourceId ?? first.id);
  const [start, setStart] = useState(first.group?.position ?? 1);
  const fieldsId = useId();
  const nameId = fieldsId + "-name";
  const sourceFieldId = fieldsId + "-source";
  const startId = fieldsId + "-start";
  const source = groupRows.find((r) => r.id === sourceId);
  return (
    <FormDialog
      className="episode-group-dialog"
      title={existingGroup ? "调整分集容器" : "创建分集容器"}
      footer={
        <>
          <RequestError error={error} />
          <div className="episode-group-footer">
            <small>各集保留自己的文件</small>
            <div className="episode-group-actions">
              <Button disabled={busy} onClick={close}>
                取消
              </Button>
              <Button
                variant="primary"
                type="submit"
                form={fieldsId}
                disabled={!groupName.trim() || busy}
              >
                {existingGroup
                  ? "保存容器与集顺序"
                  : "创建容器并关联 " + groupRows.length + " 集"}
              </Button>
            </div>
          </div>
        </>
      }
      close={() => !busy && close()}
    >
      <form
        id={fieldsId}
        onSubmit={(e) => {
          e.preventDefault();
          void perform(async () => {
            const body = {
              title: groupName.trim(),
              sourceId,
              startNumber: numbered ? start : 1,
              ...(numbered ? {} : { format }),
              members: groupRows.map((r) => ({
                id: r.id,
                revision: r.revision,
              })),
            };
            if (existingGroup)
              await unwrap(
                api.PUT("/api/imports/groups/{id}", {
                  params: { path: { id: existingGroup } },
                  body,
                }),
              );
            else await unwrap(api.POST("/api/imports/groups", { body }));
            saved();
            close();
          }, "已保存分集容器，请核对后发布。");
        }}
      >
        <div className="episode-group-fields">
          <Field label="容器名称" htmlFor={nameId} required>
            <Input
              id={nameId}
              autoFocus
              value={groupName}
              required
              maxLength={300}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </Field>
          <Field label="容器资料取自" htmlFor={sourceFieldId}>
            <Select
              id={sourceFieldId}
              label="容器资料取自"
              value={sourceId}
              onValueChange={setSourceId}
              options={groupRows.map((r) => ({
                value: r.id,
                label: r.fields.title,
              }))}
            />
          </Field>
          {numbered && (
            <Field label="起始集号" htmlFor={startId} required>
              <Input
                id={startId}
                type="number"
                min={1}
                max={9000}
                required
                value={start}
                onChange={(e) => setStart(Number(e.target.value))}
              />
            </Field>
          )}
        </div>
        {source && (
          <Card ariaLabel="容器资料预览">
            <div className="episode-group-preview">
              <img src={poster(source)} alt="容器封面" />
              <div className="episode-group-preview-copy">
                <small>
                  {first.special
                    ? "特辑 · " + first.special.title
                    : "容器资料预览"}{" "}
                  · 按集播放
                </small>
                <h3>{groupName || "请填写容器名称"}</h3>
                <p>
                  {source.categoryName} ·{" "}
                  {source.actors.join("、") || "未填演员"}
                </p>
                <p className="episode-group-summary">
                  {source.fields.summary || "未填简介"}
                </p>
              </div>
            </div>
          </Card>
        )}
        <div className="episode-group-order">
          <div className="episode-group-style">
            <h3>分集顺序</h3>
            {groupRows.length <= 3 && (
              <Segmented
                label="集次显示方式"
                value={format ?? "number"}
                onValueChange={setFormat}
                options={[
                  { value: "number" as const, label: "第 N 集" },
                  groupRows.length === 2
                    ? { value: "halves" as const, label: "上下部" }
                    : { value: "thirds" as const, label: "上中下部" },
                ]}
              />
            )}
          </div>
          <small>用上移、下移安排顺序。请确认每集对应的文件。</small>
          <ol aria-label="分集顺序" className="episode-group-list">
            {groupRows.map((r, i) => (
              <li key={r.id}>
                <span>
                  {episodeLabel({
                    position: (numbered ? start : 1) + i,
                    format,
                  })}
                </span>
                <div className="episode-group-file">
                  <strong>{r.fields.title}</strong>
                  <small>
                    {[r.fields.identifier, r.relativePath]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </div>
                <div className="episode-group-move">
                  {[-1, 1].map((d) => (
                    <Button
                      key={d}
                      size="sm"
                      disabled={i + d < 0 || i + d >= groupRows.length}
                      onClick={() =>
                        setGroupRows((rows) => {
                          const next = [...rows];
                          [next[i], next[i + d]] = [next[i + d]!, next[i]!];
                          return next;
                        })
                      }
                    >
                      {d < 0 ? "上移" : "下移"}
                    </Button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </form>
    </FormDialog>
  );
}
