import { useEffect, useState } from "react";
import { Art } from "../../shared/Art";
import { CollectionCover } from "./CollectionShelf";
import type { Schemas } from "@video-x/sdk-ts";
import { Overlay } from "../../shared/Overlay";
import { Icon } from "../../shared/Icon";
export function CollectionDialogs({
  panel,
  detail,
  folders,
  busy,
  name,
  setName,
  setPanel,
  saveFolders,
  newFolder,
}: {
  panel: string | null;
  detail: Schemas["Media"] | null;
  folders: Schemas["Collection"][];
  busy: boolean;
  name: string;
  setName: (name: string) => void;
  setPanel: (value: string | null) => void;
  saveFolders: (draft: Record<string, boolean>, id: string) => void;
  newFolder: () => void;
}) {
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (panel !== "collection" && panel !== "new-folder") {
      setSearch("");
      setDraft({});
    }
  }, [panel]);
  const visible = folders.filter((folder) =>
    [folder.name, folder.description].some((text) =>
      text?.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
    ),
  );
  return (
    <>
      {panel === "collection" && detail && (
        <Overlay
          title="加入收藏夹"
          kind="folder-picker"
          onClose={() => {
            if (!busy) setPanel(null);
          }}
        >
          <div className="vx-collector-head">
            <span className="vx-collector-thumb">
              <Art id={detail.posterId ?? detail.backdropId} alt="" />
            </span>
            <span className="vx-collector-heading">
              <h2>加入收藏夹</h2>
              <p>
                {detail.title}
                {detail.releaseYear ? ` · ${detail.releaseYear}` : ""}
              </p>
            </span>
            <button
              className="vx-collector-close"
              aria-label="关闭"
              disabled={busy}
              onClick={() => setPanel(null)}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <div className="vx-collector-tools">
            <label className="vx-collector-search">
              <Icon name="search" size={16} />
              <input
                aria-label="搜索收藏夹"
                placeholder="搜索收藏夹"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <button
              className="vx-collector-new"
              onClick={() => {
                setName("");
                setPanel("new-folder");
              }}
            >
              <Icon name="plus" size={14} /> 新建收藏夹
            </button>
          </div>
          <div className="vx-collector-list">
            {visible.length === 0 ? (
              <p className="vx-collection-empty">
                {folders.length ? "没有匹配的收藏夹" : "还没有收藏夹"}
              </p>
            ) : (
              <div
                className="vx-collector-grid"
                role="group"
                aria-label="收藏夹"
              >
                {visible.map((f) => {
                  const checked = draft[f.id] ?? f.mediaIds.includes(detail.id);
                  return (
                    <button
                      key={f.id}
                      disabled={busy}
                      className="vx-collector-row"
                      aria-pressed={checked}
                      onClick={() => setDraft({ ...draft, [f.id]: !checked })}
                    >
                      <span className="vx-collector-covers">
                        <CollectionCover folder={f} />
                      </span>
                      <span className="vx-collector-meta">
                        <strong>{f.name}</strong>
                        <small>{f.mediaIds.length} 部影片</small>
                      </span>
                      <span
                        className={
                          "vx-collector-check" + (checked ? " checked" : "")
                        }
                      >
                        {checked && <Icon name="check" size={12} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <footer className="vx-collector-foot">
            <span className="vx-collector-count">
              已选{" "}
              {
                folders.filter(
                  (f) => draft[f.id] ?? f.mediaIds.includes(detail.id),
                ).length
              }{" "}
              个收藏夹
            </span>
            <button disabled={busy} onClick={() => setPanel(null)}>
              取消
            </button>
            <button
              disabled={busy}
              className="vx-primary"
              onClick={() => saveFolders(draft, detail.id)}
            >
              保存
            </button>
          </footer>
        </Overlay>
      )}
      {panel === "new-folder" && (
        <Overlay
          title="新建收藏夹"
          onClose={() => {
            setName("");
            setPanel(detail ? "collection" : null);
          }}
        >
          <form
            className="vx-create-folder"
            onSubmit={(e) => {
              e.preventDefault();
              newFolder();
            }}
          >
            <label>
              名称
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button disabled={busy || !name.trim()} className="vx-primary">
              创建
            </button>
          </form>
        </Overlay>
      )}
    </>
  );
}
