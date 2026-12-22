import { RequestError } from "../../shared/RequestError";
import { useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { api, unwrap } from "@video-x/sdk-ts";
import { Button, Icon, Input, Tree, type TreeNode } from "@video-x/glass-ui";

type Location = {
  area: "volume" | "inbox" | "target";
  target?: string;
  volumeId?: string;
  inbox?: string | null;
};

export function directoryQuery(
  { area, target, volumeId, inbox }: Location,
  dir: string,
) {
  return {
    queryKey: ["storage", "tree", area, target, volumeId, inbox, dir],
    queryFn: () =>
      unwrap(
        api.GET("/api/storage/browse", {
          params: { query: { area, dir, target, volumeId } },
        }),
      ),
    staleTime: 5000,
    retry: false,
  };
}

type Props = {
  location: Location;
  title: string;
  dir: string;
  onDir: (dir: string) => void;
  disabled?: boolean;
  fileSelection?: {
    files: string[];
    toggle: (path: string) => void;
    allowExisting: boolean;
    close: () => void;
  };
};

export function DirectoryTree({
  location,
  title,
  dir,
  onDir,
  disabled,
  fileSelection,
}: Props) {
  const isTarget = location.area === "target";
  const [expanded, setExpanded] = useState<string[]>(() => {
    const parents = ["/"];
    for (const part of dir.split("/").filter(Boolean)) {
      const parent = parents.at(-1);
      parents.push(parent === "/" ? part : parent + "/" + part);
    }
    return parents;
  });
  const [filter, setFilter] = useState("");
  const open = new Set(expanded);
  const paths = [
    ...new Set(["", ...expanded.filter((key) => key !== "/"), dir]),
  ];
  const queries = useQueries({
    queries: paths.map((path) => directoryQuery(location, path)),
  });
  const byPath = new Map(paths.map((path, index) => [path, queries[index]]));
  const current = byPath.get(dir);
  const files = new Map<string, boolean>();
  const term = filter.trim().toLocaleLowerCase();

  function children(parent: string, level = 2): TreeNode[] {
    return (byPath.get(parent)?.data?.entries ?? [])
      .flatMap((entry) => {
        const key = parent ? parent + "/" + entry.name : entry.name;
        const descendants =
          entry.folder && open.has(key) ? children(key, level + 1) : undefined;
        if (
          term &&
          !entry.name.toLocaleLowerCase().includes(term) &&
          !descendants?.length
        )
          return [];

        const fileDisabled = !!entry.draftId && !fileSelection?.allowExisting;
        if (!entry.folder) files.set(key, fileDisabled);
        const contents = byPath.get(key)?.data;
        const existingDraft = entry.draftId;
        let detail;
        if (isTarget) {
          detail =
            entry.videoCount == null
              ? "数量未读取"
              : `${entry.videoCount} 个视频`;
        } else if (existingDraft && fileDisabled) {
          detail = (
            <a
              className="vx-existing-file"
              href={"#draft/" + existingDraft}
              onClick={(event) => {
                event.stopPropagation();
                fileSelection?.close();
              }}
            >
              查看已有草稿 ↗
            </a>
          );
        }
        return [
          {
            key,
            title: (
              <span className="queue-tree-label">
                <Icon size={16} name={entry.folder ? "folder" : "film"} />
                <span>{entry.name}</span>
                {detail != null && <small>{detail}</small>}
              </span>
            ),
            isLeaf: !entry.folder || contents?.entries.length === 0,
            disableCheckbox: entry.folder || fileDisabled,
            children: descendants,
          },
        ];
      })
      .map((node, index, siblings) => ({
        ...node,
        "aria-level": level,
        "aria-posinset": index + 1,
        "aria-setsize": siblings.length,
        "aria-selected": dir === node.key,
        "aria-checked":
          fileSelection && !node.disableCheckbox
            ? fileSelection.files.includes(node.key)
            : undefined,
      }));
  }

  function toggleFile(key: string) {
    if (files.get(key) === false) fileSelection?.toggle(key);
  }

  function choose(key: string) {
    if (files.has(key)) {
      toggleFile(key);
      return;
    }
    onDir(key === "/" ? "" : key);
    if (!isTarget)
      setExpanded((old) => (old.includes(key) ? old : [...old, key]));
  }

  const rootChildren = children("");
  const failed = current?.isError
    ? current
    : queries.find((query) => query.isError);
  const loading = queries.some((query) => query.isFetching);
  return (
    <div
      className={
        isTarget ? "vx-directory vx-directory-compact" : "vx-directory"
      }
    >
      {!isTarget && (
        <div className="vx-tree-search">
          <Icon size={16} name="search" />
          <Input
            aria-label="筛选已展开的目录和文件"
            placeholder={
              fileSelection ? "筛选文件或已展开的目录" : "筛选已展开的目录"
            }
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          {filter && (
            <Button
              size="sm"
              variant="ghost"
              type="button"
              aria-label="清空筛选"
              onClick={() => setFilter("")}
            >
              ×
            </Button>
          )}
        </div>
      )}
      <div className="vx-tree-scroll">
        <Tree
          label={
            fileSelection
              ? "下载文件树"
              : isTarget
                ? "整理目标目录树"
                : "目录树"
          }
          nodes={[
            {
              key: "/",
              title: (
                <span className="queue-tree-label">
                  <Icon size={16} name="folder" />
                  <span>{title}</span>
                </span>
              ),
              "aria-level": 1,
              "aria-posinset": 1,
              "aria-setsize": 1,
              "aria-selected": !dir,
              disableCheckbox: true,
              isLeaf: byPath.get("")?.data?.entries.length === 0,
              children: rootChildren,
            },
          ]}
          expandedKeys={expanded}
          onExpandedChange={setExpanded}
          selectedKey={dir || "/"}
          onSelect={choose}
          checkedKeys={fileSelection?.files}
          onCheckedChange={
            fileSelection ? (_, key) => toggleFile(key) : undefined
          }
          disabled={disabled}
        />
      </div>
      {failed ? (
        <div className="vx-directory-feedback">
          <RequestError error={failed.error} />
          <Button
            size="sm"
            loading={failed.isFetching}
            onClick={() => void failed.refetch()}
          >
            重新读取
          </Button>
        </div>
      ) : loading ? (
        <p className="vx-directory-feedback" role="status">
          读取目录中…
        </p>
      ) : !isTarget && !!current?.data && !rootChildren.length ? (
        <p className="vx-directory-feedback">
          {filter ? "已展开的目录中没有匹配项" : "当前目录没有可选项目"}
        </p>
      ) : null}
      {!isTarget && (
        <div className="vx-tree-foot">
          {[title, dir].filter(Boolean).join(" / ")}
        </div>
      )}
    </div>
  );
}
