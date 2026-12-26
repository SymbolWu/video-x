import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError, api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Modal, Button, Checkbox, Field, Input } from "@video-x/glass-ui";
import { EditorError } from "./EditorParts";
import { useStorage } from "../storage/StoragePicker";
import { EditionDownloadPicker } from "./EditionDownloadPicker";
import { directoryQuery } from "../storage/DirectoryTree";
import { TargetDirectoryTree } from "../storage/TargetDirectoryTree";

type Inspect = Schemas["InspectAppendEdition"];
type Destination = NonNullable<Inspect["destination"]>;
type Source = Pick<Inspect, "volumeId" | "relativePath">;
type Picker = "file" | "directory";

export function AppendEdition({
  media,
  close,
  done,
}: {
  media: Schemas["MediaDetail"];
  close: () => void;
  done: (row: Schemas["ImportRow"]) => void;
}) {
  const storage = useStorage();
  const { inbox, inboxVolumeId: volumeId, targets = [] } = storage.data ?? {};
  const [original] = useState(media);
  const current = original.editions?.find((edition) => edition.isDefault);
  const needsDirectory = !current?.filename || (current.partCount ?? 1) > 1;
  const [picking, pick] = useState<Picker>();
  const [dir, navigate] = useState("");
  const [selected, select] = useState("");
  const [folder, choose] = useState<Destination>();
  const [defaultFull, setDefaultFull] = useState(false);
  const canChoose = needsDirectory || defaultFull;
  const listing = useQuery({
    ...directoryQuery(
      { area: "target", target: folder?.target },
      folder?.dir ?? "",
    ),
    enabled: picking === "directory" && !!folder,
  });
  const view = listing.data;
  const full =
    view && view.limit > 0 && view.used + (view.pending ?? 0) >= view.limit;
  const [source, setSource] = useState<Source>();
  const [destination, setDestination] = useState<Destination>();
  const [candidate, setCandidate] = useState<Schemas["AppendEditionFile"]>();
  const [customName, rename] = useState<string>();
  const filename = source?.relativePath.split("/").at(-1) ?? "";
  const name = customName ?? filename.replace(/\.[^.]+$/, "").slice(0, 160);
  const [makeDefault, setMakeDefault] = useState(!current);
  const [busy, working] = useState(false);
  const [error, fail] = useState("");
  const restoreFocus = useRef<Picker | undefined>(undefined);
  useLayoutEffect(() => {
    if (!busy && !picking && restoreFocus.current) {
      document.getElementById("append-" + restoreFocus.current)?.focus();
      restoreFocus.current = undefined;
    }
  }, [picking, busy]);

  function back() {
    restoreFocus.current = picking;
    pick(undefined);
  }

  function directoryLabel(value?: Destination) {
    return [targets.find((t) => t.key === value?.target)?.label, value?.dir]
      .filter(Boolean)
      .join(" / ");
  }

  function showError(error: unknown) {
    if (error instanceof ApiError && error.code === "TARGET_FULL") {
      setCandidate(undefined);
      setDefaultFull(true);
    }
    fail((error as Error).message);
  }

  async function inspect(file: Source | undefined, target?: Destination) {
    if (busy) return;
    setSource(file);
    setDestination(target);
    setCandidate(undefined);
    fail("");
    back();
    if (!file || (needsDirectory && !target)) return;
    working(true);
    try {
      setCandidate(
        await unwrap(
          api.POST("/api/media/{id}/editions/inspect", {
            params: { path: { id: original.id } },
            body: {
              ...file,
              destination: target,
              expectedRevision: original.revision,
            },
          }),
        ),
      );
      if (!target) setDefaultFull(false);
    } catch (e) {
      showError(e);
    } finally {
      working(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !source || !candidate || !name.trim()) return;
    working(true);
    fail("");
    try {
      const row = await unwrap(
        api.POST("/api/media/{id}/editions", {
          params: { path: { id: original.id } },
          body: {
            ...source,
            destination,
            requestId: candidate.requestId,
            fileVersion: candidate.fileVersion,
            expectedRevision: original.revision,
            name: name.trim(),
            makeDefault,
          },
        }),
      );
      done(row);
    } catch (e) {
      showError(e);
    } finally {
      working(false);
    }
  }

  return (
    <Modal
      open
      width={picking === "file" ? 860 : 640}
      title="追加播放版本"
      onClose={() => !busy && (picking ? back() : close())}
    >
      {picking === "file" && inbox && volumeId ? (
        <EditionDownloadPicker
          inbox={inbox}
          volumeId={volumeId}
          volume={storage.data?.volume}
          dir={dir}
          onDir={navigate}
          selected={selected}
          onFile={select}
          busy={busy}
          error=""
          back={back}
          confirm={() =>
            void inspect(
              { volumeId, relativePath: inbox + "/" + selected },
              destination,
            )
          }
        />
      ) : picking === "directory" ? (
        <div className="relation-picker organize-target-directory">
          <strong>选择入库目录</strong>
          <TargetDirectoryTree
            targets={targets}
            target={folder?.target}
            dir={folder?.dir ?? ""}
            disabled={busy}
            allowCreate={false}
            choose={(target, dir) => choose({ target, dir })}
          />
          {folder && (
            <p className="organize-target-path">{directoryLabel(folder)}</p>
          )}
          {full && (
            <EditorError
              error={`该目录已达 ${view.limit} 个视频的上限（含待移入文件），请选择其他目录。`}
            />
          )}
          <footer className="glass-actions">
            <Button variant="ghost" onClick={back}>
              返回
            </Button>
            <Button
              variant="primary"
              disabled={!folder || full || listing.isPending || listing.isError}
              onClick={() => folder && void inspect(source, folder)}
            >
              选用目录
            </Button>
          </footer>
        </div>
      ) : (
        <form
          className="relation-picker edition-append-form"
          onSubmit={(event) => void submit(event)}
        >
          <div className="edition-source-field">
            <div>
              <strong id="append-source">下载文件</strong>
              <span>
                {source?.relativePath ??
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
              id="append-file"
              variant="secondary"
              size="sm"
              disabled={busy || !inbox || !volumeId}
              aria-describedby="append-source"
              onClick={() => {
                select(
                  inbox &&
                    source?.volumeId === volumeId &&
                    source?.relativePath.startsWith(inbox + "/")
                    ? source.relativePath.slice(inbox.length + 1)
                    : "",
                );
                pick("file");
              }}
            >
              {source ? "重新选择" : "选择文件"}
            </Button>
          </div>
          {(canChoose || candidate) && (
            <div className="edition-source-field">
              <div className="edition-target-path">
                <strong id="append-target">
                  {candidate ? "入库位置" : "入库目录"}
                </strong>
                <span>
                  {candidate?.targetPath ??
                    (destination
                      ? directoryLabel(destination)
                      : storage.data && !targets.length
                        ? "尚未配置入库目录"
                        : "请选择文件的存放目录")}
                </span>
                {candidate && <small>保留下载目录中的源文件。</small>}
              </div>
              {canChoose && (
                <Button
                  id="append-directory"
                  variant="secondary"
                  size="sm"
                  disabled={busy || !targets.length}
                  aria-describedby="append-target"
                  onClick={() => {
                    choose(destination);
                    pick("directory");
                  }}
                >
                  {destination || (!needsDirectory && defaultFull)
                    ? "更换目录"
                    : "选择目录"}
                </Button>
              )}
            </div>
          )}
          {!needsDirectory && destination && (
            <Button
              variant="link"
              disabled={busy}
              onClick={() => void inspect(source)}
            >
              重新检测默认目录
            </Button>
          )}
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
          {current ? (
            <Checkbox
              label="设为默认播放版本"
              checked={makeDefault}
              disabled={busy}
              onCheckedChange={setMakeDefault}
            />
          ) : (
            <small>首个版本将自动设为默认播放版本。</small>
          )}
          {!inbox && storage.data && (
            <Button href="#settings">前往系统状态设置下载目录</Button>
          )}
          <EditorError error={storage.error || error} />
          {storage.isError && (
            <Button onClick={() => void storage.refetch()}>重新读取</Button>
          )}
          <footer className="glass-actions">
            <Button variant="ghost" disabled={busy} onClick={close}>
              取消
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={busy || !candidate || !name.trim()}
            >
              {busy ? (candidate ? "正在提交…" : "正在检测…") : "确认追加"}
            </Button>
          </footer>
        </form>
      )}
    </Modal>
  );
}
