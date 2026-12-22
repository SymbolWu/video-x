import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useId, useState } from "react";
import { api, unwrap } from "@video-x/sdk-ts";
import { Button, Card, Field, Input, Select } from "@video-x/glass-ui";
import { poster, type Row, type Perform } from "./queueModel";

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
  const [groupName, setGroupName] = useState(
    first.group?.title ??
      first.fields.title
        .replace(
          /\s*[·._\s-]*(?:(?:part|ep)[\s._-]*\d+|[上下][篇部集])\s*$/i,
          "",
        )
        .trim(),
  );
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
      close={() => !busy && close()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void perform(async () => {
            const body = {
              title: groupName.trim(),
              sourceId,
              startNumber: start,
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
        </div>
        {source && (
          <Card solid ariaLabel="容器资料预览">
            <div className="episode-group-preview">
              <img src={poster(source)} alt="容器封面" />
              <div className="episode-group-preview-copy">
                <small>容器资料预览 · 按集播放</small>
                <h3>{groupName}</h3>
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
          <h3>分集顺序</h3>
          <ol aria-label="分集顺序" className="episode-group-list">
            {groupRows.map((r, i) => (
              <li key={r.id}>
                <span>第 {start + i} 集</span>
                <div className="episode-group-file">
                  <strong>{r.fields.title}</strong>
                  <small>{r.relativePath}</small>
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
              disabled={!groupName.trim() || busy}
            >
              {existingGroup
                ? "保存容器与集顺序"
                : "创建容器并关联 " + groupRows.length + " 集"}
            </Button>
          </div>
        </div>
      </form>
    </FormDialog>
  );
}
