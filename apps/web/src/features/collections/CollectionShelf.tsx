import "./collections.css";
import { useState } from "react";
import type { Schemas } from "@video-x/sdk-ts";
import {
  Alert,
  Button,
  Empty,
  Icon,
  PageHeader,
  Segmented,
} from "@video-x/glass-ui";
import { LibraryPagination } from "../library/LibraryResults";
import { artUrl, type CoverView } from "../../shared/Art";

export function CollectionShelf({
  result,
  count,
  setPage,
  retry,
  error,
  open,
  create,
  favorites,
  selected,
  setTab,
}: {
  result?: Schemas["ManagementCollectionPage"];
  count?: number;
  setPage: (page: number) => void;
  retry: () => void;
  error: Error | null;
  open: (name: string, id: string, trigger: HTMLButtonElement) => void;
  create: () => void;
  favorites?: number;
  selected: "folders" | "likes";
  setTab: (tab: "folders" | "likes") => void;
}) {
  const folders = result?.items ?? [];
  return (
    <div className="vx-collections">
      <PageHeader title="收藏" />
      <div className="vx-collection-bar">
        <Segmented
          label="收藏类型"
          variant="pills"
          borderless
          wrap
          value={selected}
          onValueChange={setTab}
          options={[
            {
              value: "folders",
              label: `收藏夹 · ${result?.total ?? count ?? 0}`,
            },
            { value: "likes", label: `喜欢的影片 · ${favorites ?? 0}` },
          ]}
        />
        {selected === "folders" && (
          <Button icon={<Icon name="plus" size={16} />} onClick={create}>
            新建收藏夹
          </Button>
        )}
      </div>
      {selected === "folders" &&
        (error ? (
          <Alert tone="danger" action={<Button onClick={retry}>重试</Button>}>
            {error.message}
          </Alert>
        ) : !result ? (
          <p role="status" className="vx-collection-empty">
            正在加载收藏夹…
          </p>
        ) : folders.length === 0 ? (
          <Empty
            title="还没有收藏夹"
            description="新建后，就能把影片归到一起。"
          />
        ) : (
          <div className="collection-grid">
            {folders.map((folder) => (
              <button
                type="button"
                key={folder.id}
                className="vx-plain-button vx-collection"
                title={folder.name}
                data-library-origin={`collection:${folder.id}`}
                onClick={(event) =>
                  open(folder.name, folder.id, event.currentTarget)
                }
              >
                <CollectionCover folder={folder} />
                <span className="vx-collection-copy">
                  <strong>{folder.name}</strong>
                  <small>{folder.workCount} 部</small>
                </span>
                {folder.description && (
                  <span className="vx-collection-desc">
                    {folder.description}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))}
      {selected === "folders" && result && (
        <LibraryPagination
          pageSize={result.pageSize}
          total={result.total}
          page={result.page}
          setPage={setPage}
        />
      )}
    </div>
  );
}

export function CollectionCover({
  folder,
  view = "backdrop",
}: {
  folder: Schemas["ManagementCollection"];
  view?: CoverView;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const ids = [...new Set(folder.coverIds)]
    .filter((id) => !failed.includes(id))
    .slice(0, view === "poster" ? 1 : 3);
  return (
    <span className="vx-folder-art" aria-hidden="true">
      {ids.length ? (
        ids.map((id) => (
          <img
            key={id}
            src={artUrl(id)}
            alt=""
            loading="lazy"
            onError={() => setFailed((previous) => [...previous, id])}
          />
        ))
      ) : (
        <Icon name="folderRounded" size={28} />
      )}
    </span>
  );
}
