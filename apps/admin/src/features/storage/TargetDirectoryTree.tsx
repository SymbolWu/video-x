import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { useQueries } from "@tanstack/react-query";
import { Button, Icon, Tree, type TreeNode } from "@video-x/glass-ui";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { RequestError } from "../../shared/RequestError";
import { directoryQuery } from "./DirectoryTree";

type Targets = Schemas["DirectoryView"]["targets"];
type Branch = { target: string; dir: string };

// A relative directory can exist under several configured locations.
function nodeKey({ target, dir }: Branch) {
  return encodeURIComponent(target) + "/" + dir;
}

function initialBranches(target: string | undefined, dir: string) {
  if (!target) return [];
  const paths = [""];
  for (const name of dir.split("/").filter(Boolean))
    paths.push([paths.at(-1), name].filter(Boolean).join("/"));
  return paths.map((path) => ({ target, dir: path }));
}

export type TreeHandle = { reveal: (target: string, dir: string) => void };

export function TargetDirectoryTree({
  ref,
  allowCreate = true,
  targets,
  target,
  dir,
  disabled,
  choose,
}: {
  ref?: Ref<TreeHandle>;
  allowCreate?: boolean;
  targets: Targets;
  target?: string;
  dir: string;
  disabled: boolean;
  choose: (target: string, dir: string, create: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(() =>
    initialBranches(
      target ?? (targets.length === 1 ? targets[0]?.key : undefined),
      dir,
    ),
  );
  const restore = useRef(target ? nodeKey({ target, dir }) : undefined);
  useImperativeHandle(ref, () => ({
    reveal(target, dir) {
      restore.current = nodeKey({ target, dir });
      setExpanded((old) => {
        const keys = new Set(old.map(nodeKey));
        const ancestors = initialBranches(target, dir).slice(0, -1);
        return [
          ...old,
          ...ancestors.filter((item) => !keys.has(nodeKey(item))),
        ];
      });
    },
  }));
  const selected = target ? nodeKey({ target, dir }) : undefined;
  const branches = new Map(expanded.map((branch) => [nodeKey(branch), branch]));
  const paths = [...expanded];
  if (target && selected && !branches.has(selected))
    paths.push({ target, dir });
  const listings = useQueries({
    queries: paths.map(({ target, dir }) =>
      directoryQuery({ area: "target", target }, dir),
    ),
  });
  const byKey = new Map(paths.map((path, i) => [nodeKey(path), listings[i]]));
  const counts = useQueries({
    queries: (targets.length > 1 ? targets : []).map(({ key }) => ({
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
      retry: false,
    })),
  });
  const open = new Set(expanded.map(nodeKey));

  function node(
    branch: Branch,
    name: string,
    count: string,
    level: number,
    index: number,
    siblings: number,
  ): TreeNode {
    const key = nodeKey(branch);
    branches.set(key, branch);
    const query = byKey.get(key);
    const folders = query?.data?.entries.filter((entry) => entry.folder);
    const detail = query?.isError
      ? "读取失败"
      : query?.isPending
        ? "读取中…"
        : count;
    return {
      key,
      "aria-level": level,
      "aria-posinset": index + 1,
      "aria-setsize": siblings,
      "aria-selected": key === selected,
      title: (
        <span
          className="queue-tree-label"
          ref={(element) => {
            if (element && restore.current === key) {
              restore.current = undefined;
              element.scrollIntoView({ block: "nearest" });
            }
          }}
        >
          <Icon name="folder" size={16} />
          <span className="target-node-name">{name}</span>
          <small>{detail}</small>
          {allowCreate && (
            <Button
              size="sm"
              icon={<Icon name="plus" size={16} />}
              aria-label={"在「" + name + "」下新建子目录"}
              tooltip="新建子目录"
              disabled={disabled}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ")
                  event.stopPropagation();
              }}
              onClick={(event) => {
                event.stopPropagation();
                choose(branch.target, branch.dir, true);
              }}
            />
          )}
        </span>
      ),
      isLeaf: folders?.length === 0,
      children: open.has(key)
        ? folders?.map((entry, i) =>
            node(
              {
                target: branch.target,
                dir: [branch.dir, entry.name].filter(Boolean).join("/"),
              },
              entry.name,
              entry.videoCount == null
                ? "数量未读取"
                : entry.videoCount + " 个视频",
              level + 1,
              i,
              folders.length,
            ),
          )
        : undefined,
    };
  }

  const nodes = targets.map(({ key, label }, i) => {
    const count = counts[i];
    const total = count?.data?.totalVideoCount;
    return node(
      { target: key, dir: "" },
      label,
      total != null
        ? total + " 个视频（含子目录）"
        : count?.isFetching
          ? "统计中…"
          : count
            ? "数量未读取"
            : "",
      1,
      i,
      targets.length,
    );
  });
  const failed = listings.findIndex((query) => query.isError);
  const failure = listings[failed];
  const path = paths[failed];
  return (
    <div className="vx-directory vx-directory-compact">
      <div className="vx-tree-scroll">
        <Tree
          label="整理目标目录树"
          nodes={nodes}
          expandedKeys={[...open]}
          onExpandedChange={(keys) =>
            setExpanded(keys.map((key) => branches.get(key)!))
          }
          selectedKey={selected}
          onSelect={(key) => {
            const next = branches.get(key);
            if (next) choose(next.target, next.dir, false);
          }}
          disabled={disabled}
        />
      </div>
      {failure && path && (
        <div className="vx-directory-feedback">
          <span>
            {[targets.find((t) => t.key === path.target)?.label, path.dir]
              .filter(Boolean)
              .join(" / ")}
          </span>
          <RequestError error={failure.error} />
          <Button
            size="sm"
            loading={failure.isFetching}
            onClick={() => void failure.refetch()}
          >
            重新读取
          </Button>
        </div>
      )}
    </div>
  );
}
