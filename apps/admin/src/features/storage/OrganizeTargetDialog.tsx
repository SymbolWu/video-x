import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useId, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Divider, Field, Input } from "@video-x/glass-ui";
import { formatBytes } from "../../shared/formatBytes";
import { moveDestination, useStorage } from "./StoragePicker";
import { TargetDirectoryTree, type TreeHandle } from "./TargetDirectoryTree";
import { directoryQuery } from "./DirectoryTree";

export function OrganizeTargetDialog({
  rows,
  close,
  finished,
  resumeAppend,
}: {
  rows: Schemas["ImportRow"][];
  close: () => void;
} & (
  | { finished: (message: string) => void; resumeAppend?: never }
  | {
      finished?: never;
      resumeAppend: (
        destination?: Schemas["PublishEdition"]["destination"],
      ) => Promise<void>;
    }
)) {
  const config = useStorage();
  const cache = useQueryClient();
  const previous = rows.length === 1 ? rows[0]?.move : undefined;
  const initial = previous?.selection;
  const [targetKey, setTargetKey] = useState(initial?.target ?? "");
  const [dir, setDir] = useState(initial?.dir ?? "");
  const [newFolder, setNewFolder] = useState<string | null>(
    initial?.newFolder ?? null,
  );
  const [reselect, setReselect] = useState(!!previous && !initial);
  const tree = useRef<TreeHandle>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = creating || saving;
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const folderId = useId();
  const targets = config.data?.targets ?? [];
  const target =
    targetKey || (targets.length === 1 ? targets[0]?.key : undefined);
  const targetLabel = targets.find((item) => item.key === target)?.label;
  const location = { area: "target", target } as const;
  const directory = useQuery({
    ...directoryQuery(location, dir),
    enabled: !!targetLabel && !config.isError,
  });
  const listing = directory.data;
  const folderName = newFolder?.trim() ?? "";
  let folderError = "";
  // oxlint-disable-next-line no-control-regex -- 目录名禁止包含控制字符。
  if (folderName.startsWith(".") || /[/\\:\u0000-\u001f]/u.test(folderName)) {
    folderError = "请输入有效的子目录名称。";
  } else if (new TextEncoder().encode(folderName).length > 255) {
    folderError = "子目录名称过长。";
  }
  const readError = config.error ?? directory.error;
  const unchanged =
    initial?.target === target && initial?.dir === dir && !initial.newFolder;
  const full =
    resumeAppend &&
    listing &&
    listing.limit > 0 &&
    (listing.used >= listing.limit ||
      listing.used + (listing.pending ?? 0) + (unchanged ? 0 : 1) >
        listing.limit);
  const ready =
    (!unchanged || !!resumeAppend) &&
    !full &&
    !reselect &&
    targetLabel &&
    rows.length > 0 &&
    listing &&
    !readError &&
    newFolder === null;
  const destination = [targetLabel, ...dir.split("/")]
    .filter(Boolean)
    .join(" / ");
  const canCreate =
    target && listing && !readError && folderName && !folderError;
  const existing = listing?.entries.some(
    (entry) => entry.folder && entry.name === folderName,
  );

  function navigate(nextTarget: string, nextDir: string, create: boolean) {
    if (busy) return;
    setNotice("");
    setTargetKey(nextTarget);
    setReselect(false);
    setDir(nextDir);
    const sameParent = target === nextTarget && dir === nextDir;
    setNewFolder(create ? (sameParent ? (newFolder ?? "") : "") : null);
    setError("");
  }

  async function createFolder() {
    if (!canCreate || !target || busy) return;
    setCreating(true);
    setError("");
    try {
      const result = existing
        ? { dir: [dir, folderName].filter(Boolean).join("/"), created: false }
        : await unwrap(
            api.POST("/api/storage/target-directories", {
              body: { target, dir, name: folderName },
            }),
          );
      await cache.invalidateQueries({
        queryKey: directoryQuery(location, dir).queryKey,
      });
      await cache.fetchQuery({
        ...directoryQuery(location, result.dir),
        staleTime: 0,
      });
      tree.current?.reveal(target, result.dir);
      setDir(result.dir);
      setReselect(false);
      setNewFolder(null);
      setNotice(
        result.created
          ? "已创建并选中目录。取消整理也会保留该目录。"
          : "目录已存在，已选中该目录。",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "无法创建或读取目录，请重试。");
      void cache.invalidateQueries({
        queryKey: directoryQuery(location, dir).queryKey,
      });
    } finally {
      setCreating(false);
    }
  }

  async function apply() {
    if (!ready || !target || busy) return;
    setSaving(true);
    setError("");
    try {
      if (resumeAppend) {
        await resumeAppend(unchanged ? undefined : { target, dir });
        return;
      }
      await unwrap(
        api.POST("/api/imports/targets", {
          body: {
            target,
            dir,
            members: rows.map(({ id, revision }) => ({ id, revision })),
          },
        }),
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["storage", "tree", "target"] }),
        cache.invalidateQueries({ queryKey: ["intake"] }),
        rows.some((row) => row.editionTarget) &&
          cache.invalidateQueries({ queryKey: ["editor"] }),
      ]);
      finished("已设置整理目标，人工核对后可移动并发布。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败，请重试。");
      void cache.invalidateQueries({ queryKey: ["storage"] });
      void cache.invalidateQueries({ queryKey: ["intake"] });
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormDialog
      width={620}
      className="organize-target-dialog"
      title={resumeAppend ? "重新选择入库目录" : "设置整理目标"}
      description="点目录名选中目标，点右侧的「＋」新建子目录。"
      footer={
        <footer className="organize-target-actions">
          <p>
            {resumeAppend
              ? "确认后将整理并追加版本，保留下载源文件。"
              : "保存只记录目标，文件将在发布时整理。"}
          </p>
          <div>
            <Button disabled={busy} onClick={close}>
              取消
            </Button>
            <Button
              variant="primary"
              loading={saving}
              disabled={busy || !ready}
              onClick={() => void apply()}
            >
              {resumeAppend
                ? unchanged
                  ? "重试整理"
                  : "更换目录并追加"
                : "保存整理目标"}
            </Button>
          </div>
        </footer>
      }
      close={() => {
        if (!busy) close();
      }}
    >
      <fieldset className="organize-target" disabled={busy}>
        {(reselect || (targetKey && !targetLabel && config.data)) &&
          previous && (
            <p role="status">
              原目标为 {moveDestination(previous)}。请重新选择目标目录。
            </p>
          )}
        <section className="organize-target-directory" aria-label="目标目录">
          {config.isError ? (
            <div className="organize-target-feedback">
              <RequestError error={config.error} />
              <Button
                size="sm"
                loading={config.isFetching}
                onClick={() => void config.refetch()}
              >
                重新读取
              </Button>
            </div>
          ) : config.isPending ? (
            <p className="organize-target-feedback" role="status">
              读取整理位置中…
            </p>
          ) : targets.length ? (
            <TargetDirectoryTree
              ref={tree}
              targets={targets}
              target={targetLabel ? target : undefined}
              dir={dir}
              choose={navigate}
              disabled={busy}
            />
          ) : (
            <p className="organize-target-feedback">
              当前没有已配置的整理位置。
            </p>
          )}
          {newFolder !== null && targetLabel && (
            <Field
              key={JSON.stringify([target, dir])}
              htmlFor={folderId}
              label="子目录名称"
              hint={
                existing
                  ? "同名目录已存在，可直接选中。"
                  : "立即在磁盘上创建。取消整理也会保留该目录。"
              }
              error={folderError}
            >
              <div className="organize-folder-input">
                <Input
                  id={folderId}
                  autoFocus
                  maxLength={255}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      void createFolder();
                    }
                  }}
                  value={newFolder}
                  aria-invalid={!!folderError}
                  onChange={(event) => {
                    setNewFolder(event.target.value);
                    setError("");
                  }}
                />
                <Button
                  size="sm"
                  variant="primary"
                  loading={creating}
                  disabled={!canCreate}
                  onClick={() => void createFolder()}
                >
                  {existing ? "选中已有目录" : "创建目录"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setNewFolder(null);
                    setError("");
                  }}
                >
                  取消新建
                </Button>
              </div>
            </Field>
          )}
          {notice && <p role="status">{notice}</p>}
          {targetLabel && (
            <p className="organize-target-path">
              <span>{newFolder === null ? "将整理到" : "父目录"}</span>
              <strong>{destination}</strong>
            </p>
          )}
          {listing && !readError && (
            <p className="organize-target-meta">
              <span>
                {newFolder === null ? "目标目录" : "父目录"}已有 {listing.used}{" "}
                个视频
              </span>
              {listing.limit > 0 && <span>目录上限 {listing.limit} 个</span>}
              {listing.availableBytes != null && (
                <span>
                  磁盘可用 {formatBytes(Number(listing.availableBytes))}
                </span>
              )}
            </p>
          )}
        </section>
        <Divider decorative />
        <details className="organize-target-files">
          <summary>本次整理 {rows.length} 个文件</summary>
          <ul>
            {rows.map((row) => (
              <li key={row.id}>
                <span>{row.relativePath.split("/").at(-1)}</span>
                <small>{formatBytes(Number(row.sizeBytes))}</small>
              </li>
            ))}
          </ul>
        </details>
        <RequestError
          error={
            error || (full ? "目录已满（含待移入文件），请选择其他目录。" : "")
          }
        />
      </fieldset>
    </FormDialog>
  );
}
