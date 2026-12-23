import { FormDialog } from "../../shared/FormDialog";
import { RequestError } from "../../shared/RequestError";
import { useId, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Button, Divider, Field, Icon, Input, Select } from "@video-x/glass-ui";
import { formatBytes } from "../../shared/formatBytes";
import { moveDestination, useStorage } from "./StoragePicker";
import { DirectoryTree, directoryQuery } from "./DirectoryTree";

export function OrganizeTargetDialog({
  rows,
  close,
  finished,
}: {
  rows: Schemas["ImportRow"][];
  close: () => void;
  finished: (message: string) => void;
}) {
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locationId = useId();
  const folderId = useId();
  const targets = config.data?.targets ?? [];
  const target = targetKey || targets[0]?.key;
  const targetLabel = targets.find((item) => item.key === target)?.label;
  const location = { area: "target", target } as const;
  const directory = useQuery({
    ...directoryQuery(location, dir),
    enabled: !!target && !config.isError,
  });
  const chooseLocation = targets.length > 1;
  const counts = useQueries({
    queries: (chooseLocation ? targets : []).map(({ key }) => ({
      queryKey: ["storage", "category-count", key],
      queryFn: () =>
        unwrap(
          api.GET("/api/storage/browse", {
            params: {
              query: { area: "target", target: key, summaryOnly: true },
            },
          }),
        ),
      staleTime: 60_000,
    })),
  });
  const listing = directory.data;
  const folderName = newFolder?.trim() ?? "";
  let folderError = "";
  // oxlint-disable-next-line no-control-regex -- 目录名禁止包含控制字符。
  if (folderName.startsWith(".") || /[/\\:\u0000-\u001f]/u.test(folderName)) {
    folderError = "请输入有效的子目录名称。";
  } else if (listing?.entries.some((entry) => entry.name === folderName)) {
    folderError = "这个子目录已存在，请在列表中选择或换个名称。";
  }
  const readError = config.error ?? directory.error;
  const unchanged =
    initial?.target === target &&
    initial?.dir === dir &&
    (initial.newFolder ?? "") === folderName;
  const ready =
    !unchanged &&
    !reselect &&
    targetLabel &&
    rows.length > 0 &&
    listing &&
    !readError &&
    (newFolder === null || (folderName && !folderError));
  const destination = [targetLabel, dir, folderError ? "" : folderName]
    .filter(Boolean)
    .join(" / ");
  const filesInDestination = newFolder === null ? listing?.used : 0;

  function navigate(nextDir: string) {
    setReselect(false);
    setDir(nextDir);
    setNewFolder(null);
    setError("");
  }

  async function apply() {
    if (!ready || !target || busy) return;
    setBusy(true);
    setError("");
    try {
      await unwrap(
        api.POST("/api/imports/targets", {
          body: {
            target,
            dir,
            newFolder: folderName || undefined,
            members: rows.map(({ id, revision }) => ({ id, revision })),
          },
        }),
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["storage", "tree", "target"] }),
        cache.invalidateQueries({ queryKey: ["intake"] }),
      ]);
      finished("已设置整理目标，人工核对后可移动并发布。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败，请重试。");
      void cache.invalidateQueries({ queryKey: ["storage"] });
      void cache.invalidateQueries({ queryKey: ["intake"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      width={520}
      className="organize-target-dialog"
      title="设置整理目标"
      description="选择这批文件整理后存放的目录。"
      close={() => {
        if (!busy) close();
      }}
    >
      <fieldset className="organize-target" disabled={busy}>
        {reselect && previous && (
          <p role="status">
            原目标为 {moveDestination(previous)}。请重新选择目标目录。
          </p>
        )}
        {chooseLocation && (
          <Field htmlFor={locationId} label="整理位置">
            <Select
              id={locationId}
              label="整理位置"
              value={target}
              disabled={busy}
              options={targets.map(({ key, label }, index) => {
                const count = counts[index];
                const total = count?.data?.totalVideoCount;
                const summary =
                  total != null
                    ? `${total} 个视频（含子目录）`
                    : count?.isFetching
                      ? "统计中…"
                      : "数量未读取";
                return { value: key, label: `${label} · ${summary}` };
              })}
              onValueChange={(value) => {
                setTargetKey(value);
                navigate("");
              }}
            />
          </Field>
        )}
        <section className="organize-target-directory" aria-label="目标目录">
          <div className="organize-target-heading">
            <h3>目标目录</h3>
            {listing && !readError && (
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={newFolder !== null}
                icon={
                  newFolder === null ? (
                    <Icon size={16} name="plus" />
                  ) : undefined
                }
                onClick={() => {
                  setNewFolder(newFolder === null ? "" : null);
                  setError("");
                }}
              >
                {newFolder === null ? "新建子目录" : "取消新建"}
              </Button>
            )}
          </div>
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
          ) : target && targetLabel ? (
            <DirectoryTree
              key={target}
              location={location}
              title={targetLabel}
              dir={dir}
              onDir={navigate}
              disabled={busy}
            />
          ) : (
            <p className="organize-target-feedback">
              当前没有已配置的整理位置。
            </p>
          )}
          {newFolder !== null && (
            <Field
              htmlFor={folderId}
              label="子目录名称"
              hint="目录将在整理文件时创建。"
              error={folderError}
            >
              <Input
                id={folderId}
                autoFocus
                maxLength={120}
                value={newFolder}
                aria-invalid={!!folderError}
                onChange={(event) => {
                  setNewFolder(event.target.value);
                  setError("");
                }}
              />
            </Field>
          )}
          {destination && (
            <p className="organize-target-path">
              <span>将整理到</span>
              <strong>{destination}</strong>
            </p>
          )}
          {listing && !readError && (
            <p className="organize-target-meta">
              {newFolder === null || (folderName && !folderError) ? (
                <span>目标目录已有 {filesInDestination} 个视频</span>
              ) : null}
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
        <RequestError error={error} />
        <footer className="organize-target-actions">
          <p>保存只记录目标，文件将在发布时整理。</p>
          <div>
            <Button onClick={close}>取消</Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={!ready}
              onClick={() => void apply()}
            >
              保存整理目标
            </Button>
          </div>
        </footer>
      </fieldset>
    </FormDialog>
  );
}
