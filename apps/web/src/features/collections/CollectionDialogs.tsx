import { useEffect, useState } from "react";
import { Art } from "../../shared/Art";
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
          <div className="vx-folder-picker-film">
            <Art id={detail.posterId ?? detail.backdropId} alt="" />
            <span>
              <strong>{detail.title}</strong>
              {detail.releaseYear && <small>{detail.releaseYear}</small>}
            </span>
          </div>
          <div className="vx-folder-picker-tools">
            <label>
              <Icon name="search" size={16} />
              <input
                aria-label="搜索收藏夹"
                placeholder="搜索收藏夹"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <button
              onClick={() => {
                setName("");
                setPanel("new-folder");
              }}
            >
              <Icon name="plus" size={15} /> 新建收藏夹
            </button>
          </div>
          <div className="vx-filter-content">
            {visible.length === 0 && (
              <p className="vx-collection-empty">
                {folders.length ? "没有匹配的收藏夹" : "还没有收藏夹"}
              </p>
            )}
            {visible.map((f) => {
              const checked = draft[f.id] ?? f.mediaIds.includes(detail.id);
              return (
                <button
                  key={f.id}
                  disabled={busy}
                  className="vx-folder-choice"
                  aria-pressed={checked}
                  onClick={() => setDraft({ ...draft, [f.id]: !checked })}
                >
                  <Art
                    id={f.coverId ?? f.coverIds?.[0]}
                    className="vx-folder-thumb"
                    alt=""
                  />
                  <span>
                    {f.name}
                    <small>{f.mediaIds.length} 部影片</small>
                  </span>
                  <span
                    className={"vx-checkbox " + (checked ? "selected" : "")}
                  >
                    {checked && <Icon name="check" />}
                  </span>
                </button>
              );
            })}
          </div>
          <footer className="vx-panel-footer">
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
