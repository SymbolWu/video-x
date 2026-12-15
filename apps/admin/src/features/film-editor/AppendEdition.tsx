import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Modal, Button, Checkbox, Field, Input } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import { useStorage } from "../storage/StoragePicker";
import { EditionDownloadPicker } from "./EditionDownloadPicker";
import { ReviewedEdition } from "./ReviewedEdition";

type Media = Schemas["MediaDetail"];
type Props = {
  media: Media;
  close: () => void;
  openIntake: () => void;
  done: (row: Schemas["ImportRow"]) => void;
};

export function AppendEdition(props: Props) {
  const [reviewed, showReviewed] = useState(false);
  const current = props.media.editions?.find((edition) => edition.isDefault);
  if (reviewed || !current?.filename || (current.partCount ?? 1) > 1)
    return <ReviewedEdition {...props} />;
  return <AppendDownload {...props} showReviewed={() => showReviewed(true)} />;
}

function AppendDownload({
  media,
  close,
  done,
  showReviewed,
}: Props & { showReviewed: () => void }) {
  const storage = useStorage();
  const inbox = storage.data?.inbox;
  const volumeId = storage.data?.inboxVolumeId;
  const [expectedRevision] = useState(media.revision);
  const [picking, pick] = useState(false);
  const [dir, navigate] = useState("");
  const [selected, select] = useState("");
  const [candidate, setCandidate] = useState<
    Schemas["AppendEditionFile"] & { volumeId: string; relativePath: string }
  >();
  const [name, rename] = useState("");
  const [makeDefault, setMakeDefault] = useState(false);
  const [busy, working] = useState(false);
  const [error, fail] = useState("");
  const sourceField = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!picking && restoreFocus.current) {
      sourceField.current?.querySelector("button")?.focus();
      restoreFocus.current = false;
    }
  }, [picking]);

  function back() {
    restoreFocus.current = true;
    pick(false);
    fail("");
  }

  async function inspect() {
    if (!inbox || !volumeId || !selected || busy) return;
    working(true);
    fail("");
    const relativePath = inbox + "/" + selected;
    try {
      const file = await unwrap(
        api.POST("/api/media/{id}/editions/inspect", {
          params: { path: { id: media.id } },
          body: { volumeId, relativePath, expectedRevision },
        }),
      );
      setCandidate({ ...file, volumeId, relativePath });
      back();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      working(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !candidate || !name.trim()) return;
    working(true);
    fail("");
    try {
      const { targetPath: _targetPath, ...file } = candidate;
      const row = await unwrap(
        api.POST("/api/media/{id}/editions", {
          params: { path: { id: media.id } },
          body: { ...file, expectedRevision, name: name.trim(), makeDefault },
        }),
      );
      done(row);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      working(false);
    }
  }

  return (
    <Modal
      open
      width={picking ? 860 : 640}
      title="追加播放版本"
      onClose={() => !busy && (picking ? back() : close())}
    >
      {picking && inbox && volumeId ? (
        <EditionDownloadPicker
          inbox={inbox}
          volumeId={volumeId}
          volume={storage.data?.volume}
          dir={dir}
          onDir={navigate}
          selected={selected}
          onFile={select}
          busy={busy}
          error={error}
          back={back}
          confirm={() => void inspect()}
        />
      ) : (
        <form
          className="relation-picker edition-append-form"
          onSubmit={(event) => void submit(event)}
        >
          <div className="edition-source-field" ref={sourceField}>
            <div>
              <strong id="append-source">下载文件</strong>
              <span>
                {candidate?.relativePath ??
                  (storage.isPending
                    ? "正在读取下载目录…"
                    : inbox
                      ? [storage.data?.volume, inbox]
                          .filter(Boolean)
                          .join(" / ")
                      : "尚未设置下载目录")}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy || !inbox || !volumeId}
              aria-describedby="append-source"
              onClick={() => {
                fail("");
                pick(true);
              }}
            >
              {candidate ? "重新选择" : "选择文件"}
            </Button>
          </div>
          <Field label="版本名称" htmlFor="append-edition-name">
            <Input
              id="append-edition-name"
              placeholder="例如 4K 修复版"
              maxLength={160}
              value={name}
              disabled={busy}
              onChange={(event) => rename(event.target.value)}
            />
          </Field>
          <Checkbox
            label="设为默认播放版本"
            checked={makeDefault}
            disabled={busy}
            onCheckedChange={setMakeDefault}
          />
          {candidate && (
            <div className="edition-target-path">
              <strong>入库位置</strong>
              <span>{candidate.targetPath}</span>
              <small>保留下载目录中的源文件。</small>
            </div>
          )}
          {!inbox && !storage.isPending && (
            <Button href="#settings">前往系统状态设置下载目录</Button>
          )}
          <EditorError error={storage.error || error} />
          <footer className="glass-actions">
            <Button variant="ghost" onClick={showReviewed} disabled={busy}>
              使用已核对文件
            </Button>
            <Button variant="ghost" onClick={close} disabled={busy}>
              取消
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={busy || !candidate || !name.trim()}
            >
              {busy ? "正在提交…" : "确认追加"}
            </Button>
          </footer>
        </form>
      )}
    </Modal>
  );
}
