import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Field,
  FilePicker,
  Input,
  Modal,
  Tag,
} from "@video-x/glass-ui";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { EditorError } from "./EditorParts";

type Track = Schemas["SubtitleTrack"];
type Draft = Omit<Schemas["SubtitleWrite"], "expectedRevision">;
type Preview = Schemas["SubtitleContent"];

function time(ms: number) {
  return new Date(ms).toISOString().slice(11, 23);
}

function SubtitlePreview({ content }: { content: Preview }) {
  const [page, setPage] = useState(0);
  const size = 20;
  const start = page * size;
  return (
    <section className="editor-stack" aria-label="字幕预览">
      <div className="glass-actions">
        <strong>字幕预览</strong>
        <small>
          {content.encoding.toUpperCase()} · {start + 1}–
          {Math.min(start + size, content.cues.length)} / {content.cues.length}{" "}
          段
        </small>
        {content.cues.length > size && (
          <>
            <Button
              size="sm"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              上一页
            </Button>
            <Button
              size="sm"
              disabled={start + size >= content.cues.length}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </Button>
          </>
        )}
      </div>
      <ol key={page} className="subtitle-preview" tabIndex={0}>
        {content.cues.slice(start, start + size).map((cue, index) => (
          <li key={cue.startMs + "-" + index}>
            <small>
              {time(cue.startMs)} – {time(cue.endMs)}
            </small>
            <div>{cue.text}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function subtitleFile(file: File): Promise<Schemas["SubtitleFile"]> {
  const format = file.name.split(".").at(-1)?.toLowerCase();
  if (
    !file.name.includes(".") ||
    (format !== "srt" && format !== "vtt") ||
    !file.size ||
    file.size > 2097152
  )
    throw new Error("请选择 2 MB 以内的 SRT 或 VTT 文件。");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { format, base64: btoa(binary) };
}

export function EditionSubtitles({
  edition,
  disabled,
}: {
  edition: Schemas["EditionInfo"];
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={trigger}
        size="sm"
        variant="secondary"
        aria-label={edition.name + "外挂字幕"}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        外挂字幕
      </Button>
      {open && (
        <SubtitleDialog
          edition={edition}
          close={() => {
            setOpen(false);
            trigger.current?.focus();
          }}
        />
      )}
    </>
  );
}

function SubtitleDialog({
  edition,
  close,
}: {
  edition: Schemas["EditionInfo"];
  close: () => void;
}) {
  const [list, setList] = useState<Schemas["SubtitleList"]>();
  const [draft, setDraft] = useState<Draft>();
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [notice, setNotice] = useState("");
  const params = { path: { id: edition.id } };
  const id = edition.id;
  function back() {
    setDraft(undefined);
    setPreview(undefined);
    setError(undefined);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  function load() {
    void run(async () => {
      const result = await unwrap(
        api.GET("/api/editions/{id}/subtitles", { params }),
      );
      setList(result);
      back();
    });
  }
  useEffect(() => {
    load();
  }, [id]);
  function edit(track: Track) {
    void run(async () => {
      const result = await unwrap(
        api.GET("/api/editions/{id}/subtitles/{subtitleId}", {
          params: { path: { id, subtitleId: track.id } },
        }),
      );
      setPreview(result);
      setDraft({
        subtitleId: track.id,
        label: track.label,
        language: track.language,
        isDefault: track.isDefault,
      });
    });
  }
  function upload(file: File) {
    if (!draft) return;
    setPreview(undefined);
    setDraft({ ...draft, file: undefined });
    void run(async () => {
      const body = await subtitleFile(file);
      const result = await unwrap(api.POST("/api/subtitles/preview", { body }));
      setDraft({
        ...draft,
        file: body,
        label: draft.label || file.name.replace(/\.[^.]+$/, "").slice(0, 80),
      });
      setPreview(result);
    });
  }
  function save() {
    if (!draft || !list || !preview) return;
    const body = { ...draft, expectedRevision: list.revision };
    const send = () =>
      run(async () => {
        setList(
          await unwrap(
            api.POST("/api/editions/{id}/subtitles", { params, body }),
          ),
        );
        back();
        setNotice("字幕已保存。重新打开播放时生效。");
      });
    if (draft.subtitleId && draft.file)
      Modal.confirm({
        title: "替换这份字幕？",
        content: "此版本将使用新字幕，旧字幕保留在历史记录中。原视频不受影响。",
        okText: "确认替换",
        onOk: send,
      });
    else void send();
  }
  function remove(track: Track) {
    if (!list) return;
    Modal.confirm({
      title: "移除「" + track.label + "」？",
      content: "此版本将不再提供这份字幕。历史记录和原视频都会保留。",
      danger: true,
      okText: "确认移除",
      onOk: () =>
        run(async () => {
          setList(
            await unwrap(
              api.POST("/api/editions/{id}/subtitles/remove", {
                params,
                body: { expectedRevision: list.revision, subtitleId: track.id },
              }),
            ),
          );
          setNotice("字幕已移除。");
        }),
    });
  }
  return (
    <Modal
      open
      title={draft ? (draft.subtitleId ? "编辑字幕" : "添加字幕") : "外挂字幕"}
      width={600}
      onClose={() => {
        if (!busy) {
          if (draft) back();
          else close();
        }
      }}
      footer={
        <div className="glass-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={draft ? back : close}
          >
            {draft ? "取消" : "关闭"}
          </Button>
          {draft ? (
            <Button
              variant="primary"
              disabled={
                busy ||
                !preview ||
                !draft.label.trim() ||
                !draft.language.trim()
              }
              onClick={save}
            >
              保存字幕
            </Button>
          ) : (
            <Button
              variant="primary"
              disabled={busy || !list}
              onClick={() => {
                setNotice("");
                setDraft({ label: "", language: "简体中文", isDefault: false });
              }}
            >
              添加字幕
            </Button>
          )}
        </div>
      }
    >
      <div className="editor-stack">
        <small className="subtitle-file">
          {edition.name} · {edition.filename?.split("/").at(-1)}
        </small>
        {draft ? (
          <>
            <div className="glass-actions">
              <FilePicker
                label={draft.subtitleId ? "替换文件" : "选择字幕文件"}
                accept=".srt,.vtt"
                disabled={busy}
                buttonProps={{ size: "sm", variant: "secondary" }}
                onFiles={(files) => {
                  if (files[0]) upload(files[0]);
                }}
              />
              <small>SRT / VTT · 最大 2 MB</small>
            </div>
            <div className="subtitle-fields">
              <Field label="显示名称" htmlFor="subtitle-label">
                <Input
                  id="subtitle-label"
                  value={draft.label}
                  disabled={busy}
                  maxLength={80}
                  onChange={(e) =>
                    setDraft({ ...draft, label: e.target.value })
                  }
                />
              </Field>
              <Field label="语言" htmlFor="subtitle-language">
                <Input
                  id="subtitle-language"
                  disabled={busy}
                  value={draft.language}
                  maxLength={32}
                  onChange={(e) =>
                    setDraft({ ...draft, language: e.target.value })
                  }
                />
              </Field>
            </div>
            <Checkbox
              label="设为此版本的默认字幕"
              disabled={busy}
              checked={draft.isDefault}
              onCheckedChange={(isDefault) => setDraft({ ...draft, isDefault })}
            />
            {draft.isDefault &&
              list?.tracks.some(
                (t) => t.isDefault && t.id !== draft.subtitleId,
              ) && <small>保存后将取消其他字幕的默认设置。</small>}
            {preview && <SubtitlePreview content={preview} />}
          </>
        ) : (
          <>
            {list && !list.tracks.length && (
              <p>
                此版本还没有外挂字幕。可分别添加不同语言的 SRT 或 VTT 文件。
              </p>
            )}
            {list?.tracks.map((track) => (
              <div className="subtitle-row" key={track.id}>
                <div>
                  <strong>{track.label}</strong>{" "}
                  {track.isDefault && <Tag tone="accent">默认</Tag>}
                  <br />
                  <small>
                    {track.language} · {track.format.toUpperCase()} ·{" "}
                    {track.cueCount} 段
                  </small>
                </div>
                <div className="glass-actions">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => edit(track)}
                  >
                    预览与编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busy}
                    onClick={() => remove(track)}
                  >
                    移除
                  </Button>
                </div>
              </div>
            ))}
          </>
        )}
        {busy && <small role="status">处理中…</small>}
        {notice && <Alert tone="success">{notice}</Alert>}
        <EditorError error={error} />
        {!!error && (
          <Button size="sm" disabled={busy} onClick={load}>
            {draft ? "放弃修改并重新读取" : "重新读取"}
          </Button>
        )}
      </div>
    </Modal>
  );
}
