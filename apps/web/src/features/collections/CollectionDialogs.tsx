import { useEffect, useState } from "react";
import { Button, Field, Input, Modal, SearchField, Sheet } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { CollectionCover } from "./CollectionShelf";
import type { Schemas } from "@video-x/sdk-ts";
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
  desktop,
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
  desktop: boolean;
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
      {panel === "collection" &&
        detail &&
        (() => {
          const current = detail;
          const close = () => {
            if (!busy) setPanel(null);
          };
          const footer = (
            <>
              <span className="vx-collector-count">
                已选{" "}
                {
                  folders.filter(
                    (f) => draft[f.id] ?? f.mediaIds.includes(current.id),
                  ).length
                }{" "}
                个收藏夹
              </span>
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => setPanel(null)}
              >
                取消
              </Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => saveFolders(draft, current.id)}
              >
                保存
              </Button>
            </>
          );
          const filmHead = (
            <div className="vx-collector-head">
              <span className="vx-collector-thumb">
                <Art id={current.posterId ?? current.backdropId} alt="" />
              </span>
              <span className="vx-collector-heading">
                <p>
                  {current.title}
                  {current.releaseYear ? ` · ${current.releaseYear}` : ""}
                </p>
              </span>
            </div>
          );
          const body = (
            <>
              <div className="vx-collector-tools">
                <SearchField
                  label="搜索收藏夹"
                  placeholder="搜索收藏夹"
                  value={search}
                  onValueChange={setSearch}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Icon name="plus" size={14} />}
                  onClick={() => {
                    setName("");
                    setPanel("new-folder");
                  }}
                >
                  新建收藏夹
                </Button>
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
                      const checked =
                        draft[f.id] ?? f.mediaIds.includes(current.id);
                      return (
                        <button
                          key={f.id}
                          disabled={busy}
                          className="vx-collector-row"
                          aria-pressed={checked}
                          onClick={() =>
                            setDraft({ ...draft, [f.id]: !checked })
                          }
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
            </>
          );
          return desktop ? (
            <Modal
              className="viewer-overlay viewer-folder-picker"
              title="加入收藏夹"
              close={close}
              headerLeading={
                <span className="vx-collector-thumb">
                  <Art id={current.posterId ?? current.backdropId} alt="" />
                </span>
              }
              description={
                <>
                  {current.title}
                  {current.releaseYear ? ` · ${current.releaseYear}` : ""}
                </>
              }
            >
              <div className="viewer-overlay-body">{body}</div>
              <footer className="vx-collector-foot">{footer}</footer>
            </Modal>
          ) : (
            <Sheet
              open
              title="加入收藏夹"
              side="bottom"
              onClose={close}
              footer={footer}
            >
              {filmHead}
              {body}
            </Sheet>
          );
        })()}
      {panel === "new-folder" &&
        (() => {
          const close = () => {
            setName("");
            setPanel(detail ? "collection" : null);
          };
          const form = (
            <form
              className="vx-create-folder"
              onSubmit={(e) => {
                e.preventDefault();
                newFolder();
              }}
            >
              <Field label="名称" htmlFor="vx-new-folder-name">
                <Input
                  id="vx-new-folder-name"
                  required
                  maxLength={120}
                  value={name}
                  autoFocus
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <div className="vx-create-folder-actions">
                <Button variant="ghost" onClick={close} disabled={busy}>
                  取消
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={busy || !name.trim()}
                >
                  创建
                </Button>
              </div>
            </form>
          );
          return desktop ? (
            <Modal title="新建收藏夹" close={close}>
              {form}
            </Modal>
          ) : (
            <Sheet open title="新建收藏夹" side="bottom" onClose={close}>
              {form}
            </Sheet>
          );
        })()}
    </>
  );
}
