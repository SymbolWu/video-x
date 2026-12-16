import { useEffect, useState } from "react";
import { Button, Field, Input, Modal, SearchField, Sheet } from "@video-x/ui";
import { Art } from "../../shared/Art";
import { CollectionCover } from "./CollectionShelf";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap, type Schemas } from "@video-x/sdk-ts";
import { Icon } from "../../shared/Icon";

export function CollectionDialogs({
  panel,
  detail,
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
  busy: boolean;
  name: string;
  setName: (name: string) => void;
  setPanel: (value: string | null) => void;
  saveFolders: (changes: Schemas["MembershipChange"][], id: string) => void;
  newFolder: () => void;
  desktop: boolean;
}) {
  const options = useQuery({
    queryKey: [
      "collection-options",
      panel === "collection" ? detail?.id : undefined,
    ],
    enabled: panel === "collection" && !!detail,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/media/{id}/collections", {
          params: { path: { id: detail!.id } },
          signal,
        }),
      ),
  });
  const folders = options.data ?? [];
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
                已选 {folders.filter((f) => draft[f.id] ?? f.included).length}{" "}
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
                disabled={busy || options.isFetching || !options.isSuccess}
                onClick={() => {
                  const changes = folders.flatMap((f) => {
                    const included = draft[f.id];
                    return included === undefined || included === f.included
                      ? []
                      : [
                          {
                            collectionId: f.id,
                            included,
                            expectedRevision: f.revision,
                          },
                        ];
                  });
                  if (changes.length) saveFolders(changes, current.id);
                  else close();
                }}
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
          const tools = (
            <div className="vx-collector-tools">
              <SearchField
                label="搜索收藏夹"
                placeholder="搜索收藏夹"
                value={search}
                onValueChange={setSearch}
              />
              <Button
                className="vx-collector-new"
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
          );
          const list = (
            <div className="vx-collector-list">
              {options.error ? (
                <p className="vx-collection-empty" role="alert">
                  {options.error.message}{" "}
                  <Button
                    variant="ghost"
                    onClick={() => void options.refetch()}
                  >
                    重试
                  </Button>
                </p>
              ) : options.isPending ? (
                <p role="status" className="vx-collection-empty">
                  正在加载收藏夹…
                </p>
              ) : visible.length === 0 ? (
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
                    const checked = draft[f.id] ?? f.included;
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
                          <small>{f.workCount} 部影片</small>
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
              {tools}
              {list}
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
              {tools}
              {list}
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
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Button
                type="submit"
                variant="primary"
                className="vx-create-folder-submit"
                disabled={busy || !name.trim()}
              >
                创建
              </Button>
            </form>
          );
          return desktop ? (
            <Modal
              className="viewer-create-folder"
              title="新建收藏夹"
              close={close}
            >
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
