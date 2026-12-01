import "./collections.css";
import type { Schemas } from "@video-x/sdk-ts";
import { Icon } from "../../shared/Icon";
import { Art } from "../../shared/Art";

export function CollectionShelf({
  folders,
  open,
  create,
  favorites,
  selected,
  setTab,
}: {
  folders: Schemas["Collection"][];
  open: (name: string, id: string) => void;
  create: () => void;
  favorites?: number;
  selected: "folders" | "likes";
  setTab: (tab: "folders" | "likes") => void;
}) {
  return (
    <div className="vx-collections">
      <h1 className="vx-collection-title">收藏</h1>
      <div className="vx-collection-bar">
        <div className="vx-collection-tabs" role="group" aria-label="收藏类型">
          <button
            aria-pressed={selected === "folders"}
            onClick={() => setTab("folders")}
          >
            收藏夹 · {folders.length}
          </button>
          <button
            aria-pressed={selected === "likes"}
            onClick={() => setTab("likes")}
          >
            喜欢的影片 · {favorites ?? 0}
          </button>
        </div>
        {selected === "folders" && (
          <button className="vx-collection-new" onClick={create}>
            <Icon name="plus" size={15} />
            新建收藏夹
          </button>
        )}
      </div>
      {selected === "folders" &&
        (folders.length === 0 ? (
          <p className="vx-collection-empty">
            还没有收藏夹。新建后，就能把影片归到一起。
          </p>
        ) : (
          <div className="collection-grid">
            {folders.map((folder) => (
              <button
                key={folder.id}
                className="vx-collection"
                onClick={() => open(folder.name, folder.id)}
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
                    {folder.mediaIds.length} 部
                    <Icon name="chevron" size={14} />
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
    </div>
  );
}

export function CollectionCover({ folder }: { folder: Schemas["Collection"] }) {
  const ids = (folder.coverIds?.slice(0, 3) ?? []).length
    ? folder.coverIds!.slice(0, 3)
    : folder.coverId
      ? [folder.coverId]
      : [];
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
