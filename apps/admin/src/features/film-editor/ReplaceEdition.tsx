import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Modal, Button, Field, Input } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import { useStorage } from "../storage/StoragePicker";
import { EditionDownloadPicker } from "./EditionDownloadPicker";
import { EditionComparison } from "./EditionComparison";

export function ReplaceEdition({
  mediaId,
  previous,
  close,
  done,
}: {
  mediaId: string;
  previous: Schemas["EditionInfo"];
  close: () => void;
  done: (row: Schemas["ImportRow"]) => void;
}) {
  const storage = useStorage();
  const inbox = storage.data?.inbox;
  const volumeId = storage.data?.inboxVolumeId;
  const [picking, pick] = useState(false);
  const [dir, navigate] = useState("");
  const [selected, select] = useState("");
  const [candidate, setCandidate] = useState<Schemas["ReplacementFileInfo"]>();
  const [stem, rename] = useState("");
  const [settled, setSettled] = useState("");
  const [checkingFile, setCheckingFile] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, fail] = useState("");
  const params = { path: { id: mediaId, editionId: previous.id } };
  const expectedRevision = previous.revision!;
  const busy = checkingFile || publishing;
  const source =
    candidate && volumeId
      ? { volumeId, relativePath: candidate.relativePath }
      : undefined;
  const previewUrl =
    candidate && source
      ? "/api/storage/replacement-preview?" +
        new URLSearchParams({
          ...source,
          fileVersion: candidate.fileVersion,
          format: candidate.format,
        }).toString()
      : "";
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(stem), 250);
    return () => window.clearTimeout(timer);
  }, [stem]);

  const name = useQuery({
    queryKey: [
      "replacement-name",
      mediaId,
      previous.id,
      volumeId,
      candidate?.relativePath,
      candidate?.fileVersion,
      settled,
    ],
    enabled: !!candidate && !!source && !picking && settled === stem && !!stem,
    retry: false,
    staleTime: 0,
    queryFn: () =>
      unwrap(
        api.POST("/api/media/{id}/editions/{editionId}/replacement/name", {
          params,
          body: {
            ...source!,
            expectedRevision,
            fileVersion: candidate!.fileVersion,
            stem: settled,
          },
        }),
      ),
  });

  async function inspect() {
    if (!inbox || !volumeId || !selected || busy) return;
    setCheckingFile(true);
    fail("");
    try {
      const file = await unwrap(
        api.POST("/api/media/{id}/editions/{editionId}/replacement/inspect", {
          params,
          body: {
            expectedRevision,
            volumeId,
            relativePath: inbox + "/" + selected,
          },
        }),
      );
      setCandidate(file);
      rename(file.suggestedStem);
      setSettled(file.suggestedStem);
      pick(false);
    } catch (error) {
      fail((error as Error).message);
    } finally {
      setCheckingFile(false);
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!source || !candidate || !canPublish) return;
    setPublishing(true);
    fail("");
    try {
      const row = await unwrap(
        api.POST("/api/media/{id}/editions/{editionId}/replacement", {
          params,
          body: {
            ...source,
            expectedRevision,
            fileVersion: candidate.fileVersion,
            stem,
            requestId: candidate.requestId,
          },
        }),
      );
      done(row);
    } catch (error) {
      fail((error as Error).message);
      void name.refetch();
    } finally {
      setPublishing(false);
    }
  }

  const canPublish =
    !busy &&
    !picking &&
    !!stem &&
    settled === stem &&
    !name.isFetching &&
    !!name.data?.path;
  const nameError =
    stem && settled === stem
      ? name.data?.error || (name.error as Error | null)?.message
      : "";
  return (
    <Modal
      open
      width={picking ? 860 : 640}
      title="替换播放文件"
      onClose={() => !busy && close()}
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
          back={() => {
            pick(false);
            fail("");
          }}
          confirm={() => void inspect()}
        />
      ) : (
        <form
          className="relation-picker edition-replacement-form"
          onSubmit={(event) => void submit(event)}
        >
          <div className="edition-source-field">
            <div>
              <strong id="replacement-source">来源文件</strong>
              <span>
                {candidate?.relativePath ??
                  (inbox
                    ? `${storage.data?.volume} / ${inbox}`
                    : "尚未设置下载目录")}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy || !inbox || !volumeId}
              aria-describedby="replacement-source"
              onClick={() => {
                pick(true);
                fail("");
              }}
            >
              {candidate ? "重新选择" : "选择文件"}
            </Button>
          </div>
          {!inbox && !storage.isPending && (
            <Button href="#settings">前往系统状态设置下载目录</Button>
          )}
          <EditorError error={storage.error || error} />
          {candidate && (
            <>
              <Field label="入库文件名" htmlFor="replacement-name">
                <span className="edition-filename">
                  <Input
                    id="replacement-name"
                    value={stem}
                    maxLength={300}
                    disabled={busy}
                    aria-invalid={!!nameError}
                    aria-describedby="replacement-name-result"
                    onChange={(event) => {
                      rename(event.target.value);
                      fail("");
                    }}
                  />
                  <span>{candidate.extension}</span>
                </span>
              </Field>
              <div
                id="replacement-name-result"
                className="edition-target-path"
                aria-live="polite"
              >
                <strong>入库位置</strong>
                <span>{candidate.targetDirectory}</span>
                {nameError ? (
                  <small data-tone="attention">{nameError}</small>
                ) : name.data?.path && settled === stem ? (
                  <small>入库为 {name.data.path.split("/").at(-1)}</small>
                ) : (
                  <small>{stem ? "正在检查文件名…" : "请输入文件名。"}</small>
                )}
              </div>
              <EditionComparison
                previous={previous}
                candidate={candidate}
                previewUrl={previewUrl}
              />
            </>
          )}
          <footer className="glass-actions">
            <Button variant="ghost" onClick={close} disabled={busy}>
              取消
            </Button>
            <Button type="submit" variant="primary" disabled={!canPublish}>
              {publishing ? "正在提交…" : "确认替换"}
            </Button>
          </footer>
        </form>
      )}
    </Modal>
  );
}
