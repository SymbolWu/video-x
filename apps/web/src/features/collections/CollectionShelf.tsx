import "./collections.css";
import type { Schemas } from "@video-x/sdk-ts";
import { Button, ChoiceChipGroup, PageHeader } from "@video-x/ui";
import { Icon } from "../../shared/Icon";
import { Pagination } from "../library/LibraryResults";
import { Art } from "../../shared/Art";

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
      <PageHeader className="vx-collection-heading" title="收藏" />
      <div className="vx-collection-bar">
        <ChoiceChipGroup
          className="vx-collection-scopes"
          label="收藏类型"
          value={selected}
          onValueChange={(value) => setTab(value as "folders" | "likes")}
          items={[
            {
              value: "folders",
              label: `收藏夹 · ${result?.total ?? count ?? 0}`,
            },
            { value: "likes", label: `喜欢的影片 · ${favorites ?? 0}` },
          ]}
        />
        {selected === "folders" && (
          <Button
            className="vx-collection-new"
            size="sm"
            icon={<Icon name="plus" size={15} />}
            onClick={create}
          >
            新建收藏夹
          </Button>
        )}
      </div>
      {selected === "folders" &&
        (error ? (
          <p className="vx-collection-empty" role="alert">
            {error.message}{" "}
            <Button variant="ghost" onClick={retry}>
              重试
            </Button>
          </p>
        ) : !result ? (
          <p role="status" className="vx-collection-empty">
            正在加载收藏夹…
          </p>
        ) : folders.length === 0 ? (
          <p className="vx-collection-empty">
            还没有收藏夹。新建后，就能把影片归到一起。
          </p>
        ) : (
          <div className="collection-grid">
            {folders.map((folder) => (
              <button
                key={folder.id}
                className="vx-collection"
                data-library-origin={`collection:${folder.id}`}
                onClick={(event) =>
                  open(folder.name, folder.id, event.currentTarget)
                }
              >
                <CollectionCover folder={folder} />
                <span className="vx-collection-copy">
                  <b>{folder.name}</b>
                  {folder.description ? (
                    <span className="vx-collection-desc">
                      {folder.description}
                    </span>
                  ) : null}
                  <span className="vx-collection-foot">
                    {folder.workCount} 部
                    <Icon name="chevron" size={14} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
      {selected === "folders" && result && result.total > result.pageSize && (
        <Pagination
          entity="collection"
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
}: {
  folder: Schemas["ManagementCollection"];
}) {
  const ids = folder.coverIds.slice(0, 3);
  return (
    <div
      className="vx-folder-art"
      data-count={ids.length || 1}
      aria-hidden="true"
    >
      {ids.length ? (
        ids.map((id) => <Art key={id} id={id} alt="" />)
      ) : (
        <Art alt="" />
      )}
    </div>
  );
}
