import { QueueContext, FormAction } from "../intake/QueueContext";
import { useContext, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Modal as LegacyModal, ErrorNotice as LegacyError } from "@video-x/ui";
import { StudioIcon } from "../../shared/StudioIcon";
import { DirectoryTree } from "./DirectoryTree";
import "./storage.css";

export { DirectoryTree };
type Row = Schemas["ImportRow"];
export const useStorage = () =>
  useQuery({
    queryKey: ["storage", "layout"],
    queryFn: () => unwrap(api.GET("/api/storage/browse", {})),
  });
export const moveActive = (r: Row) =>
  ["queued", "running", "cleanup"].includes(r.move?.state ?? "") &&
  !r.move?.error;
const states: Record<string, string> = {
  planned: "已设目标",
  queued: "等待移动",
  running: "移动校验中",
  cleanup: "清理源文件",
  done: "已移动",
  failed: "移动受阻",
};
export function moveStateLabel(m: NonNullable<Row["move"]>) {
  return states[m.state] ?? m.state;
}
export function moveDestination(m: NonNullable<Row["move"]>) {
  if (m.selection)
    return [
      m.target,
      m.selection.dir,
      m.selection.newFolder,
      m.directory.split("/").at(-1),
    ]
      .filter(Boolean)
      .join(" / ");
  return m.directory.startsWith(m.target + "/")
    ? m.directory
    : m.target + " / " + m.directory;
}
export function MoveStatus({ row, action }: { row: Row; action?: ReactNode }) {
  const m = row.move;
  if (!m) return null;
  return (
    <div className="move-status">
      <div className="move-status-heading">
        <strong>{moveStateLabel(m)}</strong>
        {action}
      </div>
      <span>{moveDestination(m)}</span>
      {m.error && <span className="ig-error">{m.error}</span>}
    </div>
  );
}
type PickerProps = {
  batchId?: string;
  onAdded?: (id: string) => void;
  bind?: Row;
  configure?: boolean;
  close: () => void;
  finished: (message: string, row?: Row) => void;
};
export function StoragePicker({
  batchId,
  onAdded,
  bind,
  configure = false,
  close,
  finished,
}: PickerProps) {
  const controls = useContext(QueueContext);
  const Modal = controls?.Modal ?? LegacyModal;
  const ErrorNotice = controls?.ErrorNotice ?? LegacyError;
  const Icon = controls?.Icon ?? StudioIcon;
  const config = useStorage(),
    cache = useQueryClient(),
    inbox = config.data?.inbox ?? null,
    volumes = config.data?.inboxVolumes ?? [],
    inboxVolumeId = config.data?.inboxVolumeId ?? undefined;
  const [initial] = useState(inbox),
    [initialVolume] = useState(inboxVolumeId ?? null),
    [chosenVolume, setChosenVolume] = useState(inboxVolumeId),
    [dir, setDir] = useState(configure ? (inbox ?? "") : ""),
    [selected, setSelected] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const area = configure ? "volume" : "inbox",
    volume = config.data?.volume ?? "",
    volumeId = configure ? chosenVolume : inboxVolumeId,
    selectedDisk = volumes.find((disk) => disk.id === chosenVolume),
    title = configure
      ? (selectedDisk?.name ?? volume)
      : (inbox?.split("/").at(-1) ?? "下载目录");
  function pick(file: string) {
    setSelected((old) =>
      old.includes(file)
        ? old.filter((f) => f !== file)
        : bind
          ? [file]
          : [...old, file],
    );
  }
  const [addedTo, setAddedTo] = useState<string>();
  const [existing, setExisting] = useState<string>();
  function dismiss() {
    if (busy) return;
    if (addedTo && onAdded) onAdded(addedTo);
    else close();
  }
  const ready = configure
    ? !!dir && (volumes.length === 0 || !!chosenVolume)
    : !!selected.length;
  async function apply() {
    if (!ready || busy) return;
    wait(true);
    fail("");
    try {
      if (configure) {
        const saved = await unwrap(
          api.PUT("/api/storage/inbox", {
            body: {
              dir,
              expected: initial,
              volumeId,
              expectedVolumeId: initialVolume,
            },
          }),
        );
        cache.setQueryData(["storage", "layout"], saved);
        await cache.invalidateQueries({ queryKey: ["storage", "tree"] });
        finished("下载目录已保存。");
        return;
      }
      if (bind) {
        const result = await unwrap(
          api.POST("/api/imports/{id}/file", {
            params: { path: { id: bind.id } },
            body: {
              expectedRevision: bind.revision,
              expectedInbox: inbox!,
              inboxVolumeId,
              relativePath: [inbox, selected[0]].join("/"),
            },
          }),
        );
        await cache.invalidateQueries({ queryKey: ["intake"] });
        finished("已绑定文件。", result);
        return;
      }
      let current = addedTo ?? batchId;
      setExisting(undefined);
      for (const file of selected) {
        const result = await unwrap(
          api.POST("/api/imports/manual", {
            body: {
              batchId: current,
              relativePath: [inbox, file].join("/"),
              expectedInbox: inbox!,
              inboxVolumeId,
            },
          }),
        );
        setSelected((old) => old.filter((x) => x !== file));
        if (result.existing && result.batchId !== current) {
          setExisting(result.id);
          throw new Error(file + " 已在其他批次，未重复加入。");
        }
        current = result.batchId;
        setAddedTo(current);
      }
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["intake"] }),
        cache.invalidateQueries({ queryKey: ["storage", "tree"] }),
      ]);
      if (current && onAdded) onAdded(current);
      else finished("所选文件已加入录入队列。");
    } catch (e) {
      fail((e as Error).message);
      void cache.invalidateQueries({ queryKey: ["storage"] });
      void cache.invalidateQueries({ queryKey: ["intake"] });
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      title={
        configure ? "选择下载目录" : bind ? "绑定下载文件" : "从下载目录导入"
      }
      close={dismiss}
    >
      <fieldset className="storage-picker" disabled={busy}>
        {!configure && (
          <div className="vx-device">
            <Icon size={16} name="folder" />
            <div>
              <strong>{volume || "媒体卷"}</strong>
              <small>{[volume, inbox].filter(Boolean).join(" / ")}</small>
            </div>
          </div>
        )}
        {configure && !!volumes.length && (
          <section className="storage-volume-selection" aria-label="选择媒体盘">
            {volumes.map((disk) => (
              <FormAction
                type="button"
                key={disk.id}
                aria-pressed={chosenVolume === disk.id}
                onClick={() => {
                  setChosenVolume(disk.id);
                  setDir(disk.id === initialVolume ? (initial ?? "") : "");
                  fail("");
                }}
              >
                <Icon name="folder" size={16} />
                <span>{disk.name}</span>
                <small>
                  {disk.status === "offline" ||
                  disk.status === "identity_mismatch"
                    ? "检查连接"
                    : "浏览目录"}
                </small>
              </FormAction>
            ))}
          </section>
        )}
        {configure && !chosenVolume && !!volumes.length && (
          <p className="vx-storage-hint">
            先选媒体盘，再选择该盘上的下载子目录。
          </p>
        )}
        {config.data && (configure ? !!chosenVolume || !!volume : !!inbox) && (
          <DirectoryTree
            key={[area, volumeId, initial].join("|")}
            location={{ area, volumeId, inbox }}
            title={title}
            dir={dir}
            onDir={setDir}
            disabled={busy}
            fileSelection={
              configure
                ? undefined
                : {
                    files: selected,
                    toggle: pick,
                    allowExisting: !!bind,
                    close,
                  }
            }
          />
        )}
        {area === "inbox" && selected.length > 0 && (
          <div className="vx-picked">
            {selected.map((f) => (
              <FormAction
                type="button"
                key={f}
                onClick={() => pick(f)}
                aria-label={"移除 " + f}
              >
                {f}
                <span>×</span>
              </FormAction>
            ))}
          </div>
        )}
        <ErrorNotice error={error || config.error} />
        {existing && (
          <a href={"#draft/" + existing} onClick={close}>
            查看已有草稿
          </a>
        )}
        {addedTo && error && (
          <p className="vx-storage-hint">
            已加入的文件已保存，可继续提交剩余文件。
          </p>
        )}
        <div className="vx-picker-actions">
          <span>
            {configure
              ? dir || "选择一个文件夹"
              : "已选 " + selected.length + " 个文件"}
          </span>
          <FormAction type="button" onClick={dismiss}>
            {addedTo ? "查看本次录入" : "取消"}
          </FormAction>
          <FormAction
            type="button"
            variant="primary"
            legacyClass="primary"
            disabled={!ready || busy}
            onClick={() => void apply()}
          >
            {busy
              ? "处理中…"
              : configure
                ? "保存下载目录"
                : bind
                  ? "绑定文件"
                  : "加入录入队列"}
          </FormAction>
        </div>
      </fieldset>
    </Modal>
  );
}
